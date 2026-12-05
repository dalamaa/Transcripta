import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { transpileModule, ModuleKind } from "typescript";
import { createPublicClient, decodeEventLog, defineChain, http, parseAbi } from "viem";

const source = await readFile(new URL("../lib/mainnet-audit.ts", import.meta.url), "utf8");
const javascript = transpileModule(source, { compilerOptions: { module: ModuleKind.CommonJS } }).outputText;
const moduleObject = { exports: {} };
const require = createRequire(import.meta.url);
new Function("module", "exports", "require", javascript)(moduleObject, moduleObject.exports, require);
const { mainnetAudit, MAINNET_VAULT, EXPLORER_TX_BASE } = moduleObject.exports;

const abi = parseAbi([
  "event CredentialCreated(bytes32 indexed credentialId,address indexed recipient,bytes32 transcriptHash,uint64 version)",
  "event ApprovalRecorded(bytes32 indexed credentialId,uint8 indexed role,address indexed wallet,bytes state,uint64 version)",
  "event CredentialCorrected(bytes32 indexed credentialId,bytes32 transcriptHash,uint64 version)",
  "event RecipientKeyRegistered(bytes32 indexed credentialId,address indexed recipient,bytes32 indexed keyId,uint64 credentialVersion)",
  "event DeliveryPolicyEvaluated(bytes32 indexed credentialId,bytes1 inputs,bool allowed,uint64 expectedVersion,uint64 currentVersion)",
  "event DeliveryAuthorized(bytes32 indexed credentialId,address indexed recipient,bytes32 indexed destination,bytes32 authorizationId,bytes32 transcriptHash,uint64 credentialVersion,uint64 deliveryNonce)",
  "event InstitutionalWalletsUpdated(address hodWallet,address deanWallet,address registrarWallet)",
  "event DeliveryPolicyConfigured(address indexed policy)",
]);

const client = createPublicClient({
  chain: defineChain({ id: 196, name: "X Layer", nativeCurrency: { name: "OKB", symbol: "OKB", decimals: 18 }, rpcUrls: { default: { http: ["https://xlayerrpc.okx.com"] } } }),
  transport: http("https://xlayerrpc.okx.com", { timeout: 10_000 }),
});

assert.equal(mainnetAudit.length, 13);
assert.equal(await client.getChainId(), 196);
for (const item of mainnetAudit) {
  const [receipt, transaction] = await Promise.all([
    client.getTransactionReceipt({ hash: item.tx }),
    client.getTransaction({ hash: item.tx }),
  ]);
  assert.equal(receipt.status, "success", item.title);
  assert.equal(receipt.transactionHash.toLowerCase(), item.tx.toLowerCase(), item.title);
  assert.equal(new URL(`${EXPLORER_TX_BASE}${item.tx}`).pathname, `/x-layer/evm/tx/${item.tx}`);
  assert.equal(transaction.from.toLowerCase(), item.actor.toLowerCase(), item.title);
  const block = await client.getBlock({ blockNumber: receipt.blockNumber });
  assert.equal(new Date(Number(block.timestamp) * 1000).toISOString(), new Date(item.at).toISOString(), item.title);
  if (item.tx === "0x16b66265aa784860091274e96f1e287207707f331fe09e9ad91d38b2493b1064") {
    assert.equal(receipt.blockNumber, 77346604n);
    assert.equal(receipt.blockHash, "0xaccd17fc8652aa8f85e6ed6f492e69198f8f22ebca651dccd9a181f06a285e15");
  }
  const found = receipt.logs.filter((log) => log.address.toLowerCase() === MAINNET_VAULT.toLowerCase()).some((log) => {
    try {
      const decoded = decodeEventLog({ abi, data: log.data, topics: log.topics });
      if (decoded.eventName !== item.event) return false;
      return Object.entries(item.params).every(([key, value]) => String(decoded.args[key]).toLowerCase() === value.toLowerCase());
    } catch { return false; }
  });
  assert.equal(found, true, `${item.title}: event and parameters`);
}
console.log(`Validated ${mainnetAudit.length} mainnet audit entries against receipts, transaction actors, block timestamps and decoded parameters.`);
