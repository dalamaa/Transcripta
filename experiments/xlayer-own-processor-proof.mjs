import {
  createPublicClient,
  decodeFunctionResult,
  defineChain,
  encodeFunctionData,
  formatEther,
  http,
  toHex,
} from "viem";

// Read-only proof of the public factory's own-processor path.
// This script never creates a processor, mints, tapes out, or broadcasts.

const RPC = process.env.XLAYER_RPC_URL ?? "https://xlayerrpc.okx.com";
const FACTORY = "0x1f09daefa827f02cbb40967cc91b259763760761";
const APPLICANT = process.env.XLAYER_FACTORY_CALLER ?? "0x1000000000000000000000000000000000000001";
const IMPLEMENTATION_SLOT = "0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc";

const chain = defineChain({
  id: 196,
  name: "X Layer",
  nativeCurrency: { name: "OKB", symbol: "OKB", decimals: 18 },
  rpcUrls: { default: { http: [RPC] } },
});
const client = createPublicClient({ chain, transport: http(RPC) });

const factoryAbi = [
  { type: "function", name: "cpuCount", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "owner", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
  { type: "function", name: "isSealed", stateMutability: "view", inputs: [], outputs: [{ type: "bool" }] },
  { type: "function", name: "deployFee", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "protocolFee", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "createCPU", stateMutability: "payable", inputs: [
    { name: "name", type: "string" }, { name: "symbol", type: "string" }, { name: "story", type: "string" },
    { name: "transistorSupply", type: "uint256" }, { name: "mintPrice", type: "uint256" },
  ], outputs: [{ name: "transistors", type: "address" }, { name: "circuits", type: "address" }] },
];

function errorText(error) {
  return {
    shortMessage: error?.shortMessage ?? null,
    details: error?.details ?? null,
    message: error?.message ?? String(error),
    revertData: error?.data ?? error?.cause?.data ?? error?.cause?.cause?.data ?? null,
  };
}

async function safe(label, operation) {
  try {
    const value = await operation();
    return { label, status: "ok", value: typeof value === "bigint" ? value.toString() : value };
  } catch (error) {
    return { label, status: "error", error: errorText(error) };
  }
}

async function main() {
  const block = await client.getBlockNumber();
  const [deployFee, protocolFee, owner, isSealed, cpuCount, factoryCode, implementation] = await Promise.all([
    client.readContract({ address: FACTORY, abi: factoryAbi, functionName: "deployFee", blockNumber: block }),
    client.readContract({ address: FACTORY, abi: factoryAbi, functionName: "protocolFee", blockNumber: block }),
    client.readContract({ address: FACTORY, abi: factoryAbi, functionName: "owner", blockNumber: block }),
    client.readContract({ address: FACTORY, abi: factoryAbi, functionName: "isSealed", blockNumber: block }),
    client.readContract({ address: FACTORY, abi: factoryAbi, functionName: "cpuCount", blockNumber: block }),
    client.getBytecode({ address: FACTORY, blockNumber: block }),
    client.getStorageAt({ address: FACTORY, slot: IMPLEMENTATION_SLOT, blockNumber: block }),
  ]);

  const args = ["VerifiGateOwned", "VGO", "VerifiGate processor proof", 18n, 0n];
  const data = encodeFunctionData({ abi: factoryAbi, functionName: "createCPU", args });
  const callValue = process.env.XLAYER_FACTORY_VALUE_WEI ? BigInt(process.env.XLAYER_FACTORY_VALUE_WEI) : deployFee;
  const call = { from: APPLICANT, to: FACTORY, data, value: toHex(callValue) };
  const stateOverride = { [APPLICANT]: { balance: toHex(callValue) } };

  const directCall = await safe("createCPU.eth_call.fromApplicant", () => client.call({
    account: APPLICANT,
    to: FACTORY,
    data,
    value: callValue,
    blockNumber: block,
  }));

  const overriddenCall = await safe("createCPU.eth_call.withApplicantBalanceOverride", async () => {
    const raw = await client.request({ method: "eth_call", params: [call, toHex(block), stateOverride] });
    return decodeFunctionResult({ abi: factoryAbi, functionName: "createCPU", data: raw });
  });

  const gasEstimate = await safe("createCPU.eth_estimateGas.withApplicantBalanceOverride", async () => {
    const raw = await client.request({ method: "eth_estimateGas", params: [call, toHex(block), stateOverride] });
    return BigInt(raw);
  });

  const candidateArgs = [
    ["supply18-mint0", ["VerifiGate18Zero", "VG0", "VerifiGate processor proof", 18n, 0n]],
    ["supply18-mint1", ["VerifiGate18One", "VG1", "VerifiGate processor proof", 18n, 1n]],
    ["supply10000-mint0", ["VerifiGate10kZero", "VGZ", "VerifiGate processor proof", 10_000n, 0n]],
    ["supply10000-mint1", ["VerifiGate10kOne", "VGK", "VerifiGate processor proof", 10_000n, 1n]],
    ["supply1000000-mint660000000000000", ["VerifiGateMillion", "VGM", "VerifiGate processor proof", 1_000_000n, 660_000_000_000_000n]],
  ];
  const candidateCalls = await Promise.all(candidateArgs.map(async ([label, probeArgs]) => {
    const probeData = encodeFunctionData({ abi: factoryAbi, functionName: "createCPU", args: probeArgs });
    return { label, args: { transistorSupply: probeArgs[3].toString(), mintPriceWei: probeArgs[4].toString() }, valueWei: callValue.toString(), result: await safe(`${label}.eth_call`, () => client.call({ account: APPLICANT, to: FACTORY, data: probeData, value: callValue, blockNumber: block })) };
  }));

  const result = {
    evidence: "live-read-only-own-processor-factory-proof",
    rpc: RPC,
    chainId: await client.getChainId(),
    block: block.toString(),
    factory: FACTORY,
    factoryBytecodeBytes: factoryCode ? Math.max(0, (factoryCode.length - 2) / 2) : 0,
    factoryImplementationSlot: implementation,
    factoryViews: {
      owner,
      isSealed,
      cpuCount: cpuCount.toString(),
      deployFeeWei: deployFee.toString(),
      deployFeeOKB: formatEther(deployFee),
      factoryProtocolFeeWei: protocolFee.toString(),
      factoryProtocolFeeOKB: formatEther(protocolFee),
    },
    proposedOwnProcessor: {
      caller: APPLICANT,
      args: { name: args[0], symbol: args[1], story: args[2], transistorSupply: args[3].toString(), mintPriceWei: args[4].toString() },
      calldata: data,
    },
    readOnlyCreateAttempt: { directCall, overriddenCall, gasEstimate, candidateCalls },
    interpretation: {
      resourceScope: "createCPU returns a new processor-specific transistor contract and a circuits contract; existing processor token balances are not used by this factory path",
      noStateChange: "eth_call and eth_estimateGas do not persist the newly created contracts; returned addresses are proof of execution path only",
      minimumProtocolValueBeforeGas: "deployFee + 2 * per-mint protocolFee + TAPEOUT_FEE, with mintPrice=0, assuming the live mint formula is amount*mintPrice + protocolFee per mint call",
    },
  };
  if (process.env.OWN_PROCESSOR_SUMMARY_ONLY === "1") {
    console.log(JSON.stringify({
      block: result.block,
      factoryViews: result.factoryViews,
      caller: result.proposedOwnProcessor.caller,
      directCall: result.readOnlyCreateAttempt.directCall,
      overriddenCall: result.readOnlyCreateAttempt.overriddenCall,
      gasEstimate: result.readOnlyCreateAttempt.gasEstimate,
      candidateCalls: result.readOnlyCreateAttempt.candidateCalls,
    }, (_, value) => typeof value === "bigint" ? value.toString() : value, 2));
    return;
  }
  console.log(JSON.stringify(result, (_, value) => typeof value === "bigint" ? value.toString() : value, 2));
}

main().catch((error) => {
  console.error(error?.stack ?? error);
  process.exitCode = 1;
});
