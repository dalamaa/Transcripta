import { createPublicClient, defineChain, http, parseAbiItem } from "viem";

// Read-only empirical gas evidence for the currently registered processor.
// This never sends a transaction and does not estimate a reverted deployment
// as if it were successful.
const RPC = process.env.XLAYER_RPC_URL ?? "https://xlayerrpc.okx.com";
const FACTORY = "0x1f09DAeFA827f02CBb40967cc91b259763760761";
const chain = defineChain({
  id: 196,
  name: "X Layer",
  nativeCurrency: { name: "OKB", symbol: "OKB", decimals: 18 },
  rpcUrls: { default: { http: [RPC] } },
});
const client = createPublicClient({ chain, transport: http(RPC) });
const event = parseAbiItem("event CPUCreated(address indexed circuits,address indexed transistors,address indexed creator,string name,uint256 supply,uint256 mintPrice)");

async function main() {
  const block = await client.getBlockNumber();
  const cpuCount = await client.readContract({
    address: FACTORY,
    abi: [{ type: "function", name: "cpuCount", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] }],
    functionName: "cpuCount",
    blockNumber: block,
  });
  const lastIndex = cpuCount - 1n;
  const lastCpu = await client.readContract({
    address: FACTORY,
    abi: [{ type: "function", name: "cpuAt", stateMutability: "view", inputs: [{ type: "uint256" }], outputs: [{ type: "address" }] }],
    functionName: "cpuAt",
    args: [lastIndex],
    blockNumber: block,
  });
  let logs = [];
  let logError = null;
  try {
    const searchFrom = block > 100n ? block - 100n : 0n;
    logs = await client.getLogs({ address: FACTORY, event, fromBlock: searchFrom, toBlock: block });
  } catch (error) {
    logError = error?.shortMessage ?? error?.details ?? error?.message ?? String(error);
  }
  console.log(JSON.stringify({
    evidence: "live-read-only-factory-gas-evidence",
    rpc: RPC,
    chainId: await client.getChainId(),
    block: block.toString(),
    factory: FACTORY,
    cpuCount: cpuCount.toString(),
    lastProcessorIndex: lastIndex.toString(),
    lastProcessor: lastCpu,
    creationLogs: logs.map((log) => ({ blockNumber: log.blockNumber?.toString(), transactionHash: log.transactionHash, gasPrice: log.transactionHash ? undefined : null, args: log.args })),
    logError,
    conclusion: logs.length ? "A real creation receipt can be fetched from the transaction hash; this is empirical gas evidence, not a successful new creation by VerifiGate." : "The public RPC did not return a matching creation event; no successful deployment gas estimate is asserted.",
  }, (_, value) => typeof value === "bigint" ? value.toString() : value, 2));
}

main().catch((error) => {
  console.error(error?.stack ?? error);
  process.exitCode = 1;
});
