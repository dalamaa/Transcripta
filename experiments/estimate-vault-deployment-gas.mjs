import { readFile } from "node:fs/promises";
import { createPublicClient, defineChain, encodeDeployData, formatEther, http } from "viem";

// Read-only live gas estimate for contract creation. It does not sign or send.
const RPC_URL = process.env.XLAYER_RPC_URL ?? "https://xlayerrpc.okx.com";
const artifact = JSON.parse(await readFile(new URL("../out/CredentialVault.sol/CredentialVault.json", import.meta.url), "utf8"));
const chain = defineChain({ id: 196, name: "X Layer", nativeCurrency: { name: "OKB", symbol: "OKB", decimals: 18 }, rpcUrls: { default: { http: [RPC_URL] } } });
const client = createPublicClient({ chain, transport: http(RPC_URL) });
const estimateFrom = "0x000000000000000000000000000000000000dEaD";
const processor = process.env.TAPEOUT_PROCESSOR ?? "0x69F663931209096037474d7C20402232E5C762cA";
const data = encodeDeployData({
  abi: artifact.abi,
  bytecode: artifact.bytecode.object,
  args: [processor, BigInt(process.env.TAPEOUT_CIRCUIT_ID ?? "0"), "0x0000000000000000000000000000000000001001", "0x0000000000000000000000000000000000001002", "0x0000000000000000000000000000000000001003", BigInt(process.env.DELIVERY_FEE_WEI ?? "0")],
});
const [block, gas, gasPrice] = await Promise.all([client.getBlockNumber(), client.estimateGas({ account: estimateFrom, data }), client.getGasPrice()]);
console.log(JSON.stringify({
  evidence: "live-read-only-credential-vault-deployment-estimate",
  chainId: await client.getChainId(),
  block: block.toString(),
  gas: gas.toString(),
  gasPriceWei: gasPrice.toString(),
  estimatedCreationCostWei: (gas * gasPrice).toString(),
  estimatedCreationCostOKB: formatEther(gas * gasPrice),
  assumptions: "dummy nonzero role addresses and read-only constructor calldata; final gas depends on the exact deployed bytecode and parameters",
  note: "No creation transaction was signed, submitted, or mined.",
}, null, 2));
