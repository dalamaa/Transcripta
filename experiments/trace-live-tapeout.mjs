import { readFile } from "node:fs/promises";
import { createPublicClient, createWalletClient, defineChain, http } from "viem";
import { mnemonicToAccount } from "viem/accounts";

const rpcUrl = process.env.LOCAL_RPC_URL ?? "http://127.0.0.1:8545";
const processor = "0x69F663931209096037474d7C20402232E5C762cA";
const circuitId = 47n;
const chain = defineChain({ id: 31337, name: "Local X Layer fork", nativeCurrency: { name: "Fork OKB", symbol: "OKB", decimals: 18 }, rpcUrls: { default: { http: [rpcUrl] } } });
const localMnemonic = process.env.LOCAL_DEMO_MNEMONIC;
if (!localMnemonic) throw new Error("LOCAL_DEMO_MNEMONIC must be set outside the repository for local accounts.");
const account = mnemonicToAccount(localMnemonic, { addressIndex: 0 });
const publicClient = createPublicClient({ chain, transport: http(rpcUrl) });
const walletClient = createWalletClient({ account, chain, transport: http(rpcUrl) });
const artifact = JSON.parse(await readFile(new URL("../out/VerifiGateTapeOutAdapter.sol/VerifiGateTapeOutAdapter.json", import.meta.url), "utf8"));

const deploymentHash = await walletClient.deployContract({ abi: artifact.abi, bytecode: artifact.bytecode.object, args: [processor, circuitId, account.address] });
const deploymentReceipt = await publicClient.waitForTransactionReceipt({ hash: deploymentHash });
const adapter = deploymentReceipt.contractAddress;
if (!adapter) throw new Error("Adapter deployment did not return a contract address.");
const enforceHash = await walletClient.writeContract({ address: adapter, abi: artifact.abi, functionName: "enforce", args: ["0x03"] });
const enforceReceipt = await publicClient.waitForTransactionReceipt({ hash: enforceHash });

console.log(JSON.stringify({
  chainId: await publicClient.getChainId(),
  processor,
  circuitId: circuitId.toString(),
  adapter,
  deploymentHash,
  enforceInput: "0x03",
  policyDecision: "true",
  enforceHash,
  enforceBlock: enforceReceipt.blockNumber.toString(),
  traceCommand: `cast rpc debug_traceTransaction ${enforceHash} '{"tracer":"callTracer"}' --rpc-url ${rpcUrl}`,
  note: "This is a local Anvil transaction. The adapter performs a native processor eval call; no X Layer transaction was broadcast.",
}, null, 2));
