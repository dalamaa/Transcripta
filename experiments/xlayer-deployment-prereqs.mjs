import { createPublicClient, defineChain, encodeFunctionData, formatEther, http } from "viem";

// Read-only deployment preparation. No wallet, private key, transaction, or
// state-changing call is used. The printed transaction sequence is a plan only.
const RPC_URL = process.env.XLAYER_RPC_URL ?? "https://xlayerrpc.okx.com";
const FACTORY = "0x1f09DAeFA827f02CBb40967cc91b259763760761";
const SAMPLE_PROCESSOR = "0x69F663931209096037474d7C20402232E5C762cA";
const ZERO = "0x0000000000000000000000000000000000000000";
const EIP1967_IMPLEMENTATION_SLOT = "0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc";

const chain = defineChain({
  id: 196,
  name: "X Layer",
  nativeCurrency: { name: "OKB", symbol: "OKB", decimals: 18 },
  rpcUrls: { default: { http: [RPC_URL] } },
});
const client = createPublicClient({ chain, transport: http(RPC_URL) });

const factoryAbi = [
  { type: "function", name: "cpuCount", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "cpuAt", stateMutability: "view", inputs: [{ type: "uint256" }], outputs: [{ type: "address" }] },
  { type: "function", name: "cpus", stateMutability: "view", inputs: [{ type: "uint256" }], outputs: [{ type: "address" }] },
  { type: "function", name: "isCPU", stateMutability: "view", inputs: [{ type: "address" }], outputs: [{ type: "bool" }] },
  { type: "function", name: "owner", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
  { type: "function", name: "protocolWallet", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
  { type: "function", name: "isSealed", stateMutability: "view", inputs: [], outputs: [{ type: "bool" }] },
  { type: "function", name: "deployFee", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "protocolFee", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "transistorBeacon", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
  { type: "function", name: "circuitBeacon", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
  { type: "function", name: "createCPU", stateMutability: "payable", inputs: [
    { name: "name", type: "string" }, { name: "symbol", type: "string" }, { name: "story", type: "string" },
    { name: "transistorSupply", type: "uint256" }, { name: "mintPrice", type: "uint256" },
  ], outputs: [{ name: "transistors", type: "address" }, { name: "circuits", type: "address" }] },
];
const processorAbi = [
  { type: "function", name: "TAPEOUT_FEE", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "transistors", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
  { type: "function", name: "transistorsContract", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
  { type: "function", name: "factory", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
];
const transistorAbi = [
  { type: "function", name: "NAND", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "LATCH", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "mintPrice", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "protocolFee", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "supplyCap", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "minted", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "creator", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
  { type: "function", name: "circuits", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
  { type: "function", name: "protocolWallet", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
  { type: "function", name: "balanceOf", stateMutability: "view", inputs: [{ type: "address" }, { type: "uint256" }], outputs: [{ type: "uint256" }] },
  { type: "function", name: "burnFrom", stateMutability: "nonpayable", inputs: [{ type: "address" }, { type: "uint256" }, { type: "uint256" }], outputs: [] },
];
const circuitsAbi = [
  { type: "function", name: "TAPEOUT_FEE", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "transistors", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
  { type: "function", name: "factory", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
  { type: "function", name: "eval", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }, { name: "inputs", type: "bytes" }], outputs: [{ type: "bytes" }] },
  { type: "function", name: "tapeout", stateMutability: "payable", inputs: [
    { name: "netlist", type: "bytes" }, { name: "nIn", type: "uint32" }, { name: "nOut", type: "uint32" },
  ], outputs: [{ name: "id", type: "uint256" }] },
  { type: "function", name: "ownerOf", stateMutability: "view", inputs: [{ name: "tokenId", type: "uint256" }], outputs: [{ type: "address" }] },
];
const beaconAbi = [
  { type: "function", name: "implementation", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
  { type: "function", name: "owner", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
];
const monotonicApprovalNetlist = "0x0100000a0100000d0100001200000005000005000000020000020000000800000900000006000006000000030000050000000b00000c000000040000060000000e00000e0000000f00000500000007000007000000110000100000000a00000d000000130000130000001400001200000015000015";

const resultOf = async (label, operation) => {
  try {
    const value = await operation();
    return { label, status: "ok", value: typeof value === "bigint" ? value.toString() : value };
  } catch (error) {
    return { label, status: "error", error: error?.shortMessage ?? error?.message ?? String(error) };
  }
};

async function main() {
  const block = await client.getBlockNumber();
  const sender = process.env.TAPEOUT_SENDER ?? ZERO;
  const processorReads = await Promise.all([
    resultOf("processor.TAPEOUT_FEE", () => client.readContract({ address: SAMPLE_PROCESSOR, abi: processorAbi, functionName: "TAPEOUT_FEE", blockNumber: block })),
    resultOf("processor.transistors", () => client.readContract({ address: SAMPLE_PROCESSOR, abi: processorAbi, functionName: "transistors", blockNumber: block })),
    resultOf("processor.transistorsContract", () => client.readContract({ address: SAMPLE_PROCESSOR, abi: processorAbi, functionName: "transistorsContract", blockNumber: block })),
    resultOf("processor.factory", () => client.readContract({ address: SAMPLE_PROCESSOR, abi: processorAbi, functionName: "factory", blockNumber: block })),
  ]);
  const tokenAddress = processorReads.find((entry) => entry.label === "processor.transistors")?.value;
  const transistorReads = tokenAddress && typeof tokenAddress === "string" ? await Promise.all([
    resultOf("transistor.NAND", () => client.readContract({ address: tokenAddress, abi: transistorAbi, functionName: "NAND", blockNumber: block })),
    resultOf("transistor.LATCH", () => client.readContract({ address: tokenAddress, abi: transistorAbi, functionName: "LATCH", blockNumber: block })),
    resultOf("transistor.mintPrice", () => client.readContract({ address: tokenAddress, abi: transistorAbi, functionName: "mintPrice", blockNumber: block })),
    resultOf("transistor.protocolFee", () => client.readContract({ address: tokenAddress, abi: transistorAbi, functionName: "protocolFee", blockNumber: block })),
    resultOf("transistor.supplyCap", () => client.readContract({ address: tokenAddress, abi: transistorAbi, functionName: "supplyCap", blockNumber: block })),
    resultOf("transistor.minted", () => client.readContract({ address: tokenAddress, abi: transistorAbi, functionName: "minted", blockNumber: block })),
    resultOf("transistor.creator", () => client.readContract({ address: tokenAddress, abi: transistorAbi, functionName: "creator", blockNumber: block })),
    resultOf("transistor.circuits", () => client.readContract({ address: tokenAddress, abi: transistorAbi, functionName: "circuits", blockNumber: block })),
    resultOf("transistor.protocolWallet", () => client.readContract({ address: tokenAddress, abi: transistorAbi, functionName: "protocolWallet", blockNumber: block })),
    resultOf("transistor.balanceOf(sender,NAND)", () => client.readContract({ address: tokenAddress, abi: transistorAbi, functionName: "balanceOf", args: [sender, 0n], blockNumber: block })),
    resultOf("transistor.balanceOf(sender,LATCH)", () => client.readContract({ address: tokenAddress, abi: transistorAbi, functionName: "balanceOf", args: [sender, 1n], blockNumber: block })),
  ]) : [];
  const circuitsAddress = transistorReads.find((entry) => entry.label === "transistor.circuits")?.value;
  const circuitReads = circuitsAddress && typeof circuitsAddress === "string" ? await Promise.all([
    resultOf("circuits.TAPEOUT_FEE", () => client.readContract({ address: circuitsAddress, abi: circuitsAbi, functionName: "TAPEOUT_FEE", blockNumber: block })),
    resultOf("circuits.transistors", () => client.readContract({ address: circuitsAddress, abi: circuitsAbi, functionName: "transistors", blockNumber: block })),
    resultOf("circuits.factory", () => client.readContract({ address: circuitsAddress, abi: circuitsAbi, functionName: "factory", blockNumber: block })),
    resultOf("circuits.ownerOf(47)", () => client.readContract({ address: circuitsAddress, abi: circuitsAbi, functionName: "ownerOf", args: [47n], blockNumber: block })),
  ]) : [];

  const creator = transistorReads.find((entry) => entry.label === "transistor.creator")?.value;
  const creatorBalances = tokenAddress && typeof tokenAddress === "string" && typeof creator === "string" ? await Promise.all([
    resultOf("transistor.balanceOf(creator,NAND)", () => client.readContract({ address: tokenAddress, abi: transistorAbi, functionName: "balanceOf", args: [creator, 0n], blockNumber: block })),
    resultOf("transistor.balanceOf(creator,LATCH)", () => client.readContract({ address: tokenAddress, abi: transistorAbi, functionName: "balanceOf", args: [creator, 1n], blockNumber: block })),
  ]) : [];
  const burnProbe = tokenAddress && typeof tokenAddress === "string" && typeof creator === "string" && typeof circuitsAddress === "string"
    ? await resultOf("eth_call transistor.burnFrom(creator,NAND,1) from circuits", () => client.call({
      account: circuitsAddress,
      to: tokenAddress,
      data: encodeFunctionData({ abi: transistorAbi, functionName: "burnFrom", args: [creator, 0n, 1n] }),
      blockNumber: block,
    }))
    : { label: "eth_call transistor.burnFrom(creator,NAND,1) from circuits", status: "not-run" };

  const tapeoutFee = circuitReads.find((entry) => entry.label === "circuits.TAPEOUT_FEE")?.value;
  let simulatedTapeout = { status: "not-run" };
  if (typeof circuitsAddress === "string" && typeof tapeoutFee === "string") {
    simulatedTapeout = await resultOf("eth_call circuits.tapeout from zero without tokens", () => client.call({
      account: ZERO,
      to: circuitsAddress,
      data: encodeFunctionData({ abi: circuitsAbi, functionName: "tapeout", args: [monotonicApprovalNetlist, 3, 1] }),
      value: BigInt(tapeoutFee),
      blockNumber: block,
    }));
  }
  const rawEvalGas = await Promise.all([0x00, 0x03, 0x0f].map((input) => resultOf(
    `estimateGas processor.eval(47,0x${input.toString(16).padStart(2, "0")})`,
    () => client.estimateGas({
      account: ZERO,
      to: SAMPLE_PROCESSOR,
      data: encodeFunctionData({ abi: circuitsAbi, functionName: "eval", args: [47n, `0x${input.toString(16).padStart(2, "0")}`] }),
      blockNumber: block,
    }),
  )));

  const [factoryCode, tokenCode, implementationSlot, factoryReads] = await Promise.all([
    client.getBytecode({ address: FACTORY, blockNumber: block }),
    tokenAddress && typeof tokenAddress === "string" ? client.getBytecode({ address: tokenAddress, blockNumber: block }) : Promise.resolve("0x"),
    client.getStorageAt({ address: FACTORY, slot: EIP1967_IMPLEMENTATION_SLOT, blockNumber: block }),
    Promise.all([
      resultOf("factory.cpuCount", () => client.readContract({ address: FACTORY, abi: factoryAbi, functionName: "cpuCount", blockNumber: block })),
      resultOf("factory.owner", () => client.readContract({ address: FACTORY, abi: factoryAbi, functionName: "owner", blockNumber: block })),
      resultOf("factory.protocolWallet", () => client.readContract({ address: FACTORY, abi: factoryAbi, functionName: "protocolWallet", blockNumber: block })),
      resultOf("factory.isSealed", () => client.readContract({ address: FACTORY, abi: factoryAbi, functionName: "isSealed", blockNumber: block })),
      resultOf("factory.deployFee", () => client.readContract({ address: FACTORY, abi: factoryAbi, functionName: "deployFee", blockNumber: block })),
      resultOf("factory.protocolFee", () => client.readContract({ address: FACTORY, abi: factoryAbi, functionName: "protocolFee", blockNumber: block })),
      resultOf("factory.transistorBeacon", () => client.readContract({ address: FACTORY, abi: factoryAbi, functionName: "transistorBeacon", blockNumber: block })),
      resultOf("factory.circuitBeacon", () => client.readContract({ address: FACTORY, abi: factoryAbi, functionName: "circuitBeacon", blockNumber: block })),
    ]),
  ]);
  const transistorBeacon = factoryReads.find((entry) => entry.label === "factory.transistorBeacon")?.value;
  const circuitBeacon = factoryReads.find((entry) => entry.label === "factory.circuitBeacon")?.value;
  const beaconReads = await Promise.all([
    typeof transistorBeacon === "string" ? resultOf("transistorBeacon.implementation", () => client.readContract({ address: transistorBeacon, abi: beaconAbi, functionName: "implementation", blockNumber: block })) : { label: "transistorBeacon.implementation", status: "not-run" },
    typeof transistorBeacon === "string" ? resultOf("transistorBeacon.owner", () => client.readContract({ address: transistorBeacon, abi: beaconAbi, functionName: "owner", blockNumber: block })) : { label: "transistorBeacon.owner", status: "not-run" },
    typeof circuitBeacon === "string" ? resultOf("circuitBeacon.implementation", () => client.readContract({ address: circuitBeacon, abi: beaconAbi, functionName: "implementation", blockNumber: block })) : { label: "circuitBeacon.implementation", status: "not-run" },
    typeof circuitBeacon === "string" ? resultOf("circuitBeacon.owner", () => client.readContract({ address: circuitBeacon, abi: beaconAbi, functionName: "owner", blockNumber: block })) : { label: "circuitBeacon.owner", status: "not-run" },
  ]);

  const normalize = (entry) => {
    if (entry.status !== "ok") return entry;
    if (typeof entry.value === "string" && entry.label.toLowerCase().includes("fee")) {
      return { ...entry, valueWei: entry.value, valueOKB: formatEther(BigInt(entry.value)) };
    }
    return entry;
  };
  console.log(JSON.stringify({
    evidence: "live-read-only-rpc",
    rpc: RPC_URL,
    chainId: await client.getChainId(),
    block: block.toString(),
    factory: FACTORY,
    factoryBytecodeBytes: factoryCode ? (factoryCode.length - 2) / 2 : 0,
    factoryImplementationSlot: implementationSlot,
    senderUsedForBalanceProbe: sender,
    processorReads: processorReads.map(normalize),
    factoryReads: factoryReads.map(normalize),
    beaconReads,
    transistorAddress: tokenAddress ?? null,
    transistorBytecodeBytes: tokenCode ? (tokenCode.length - 2) / 2 : 0,
    transistorReads: transistorReads.map(normalize),
    creatorBalances: creatorBalances.map(normalize),
    transistorMechanismProbe: burnProbe,
    circuitsAddress: circuitsAddress ?? null,
    circuitReads: circuitReads.map(normalize),
    customNetlist: { nIn: 3, nOut: 1, nState: 3, bytes: monotonicApprovalNetlist, bytesLength: (monotonicApprovalNetlist.length - 2) / 2 },
    liveTapeoutSimulation: simulatedTapeout,
    gasComparison: {
      liveRawEvalEstimates: rawEvalGas.map(normalize),
      composedAdapter: "not deployed; wrapper gas cannot be measured without deploying VerifiGateTapeOutAdapter",
      proposedCustomSixNand: "not deployed; no live gas estimate exists. Logical gate count is 6 NAND versus 3 calls x 3 NAND = 9 underlying NAND evaluations for the composition.",
    },
    preparedCalldata: {
      factoryCreateCPU: encodeFunctionData({ abi: factoryAbi, functionName: "createCPU", args: ["VerifiGate Approval", "VGA", "VerifiGate sequential approval processor", 16n, 660000000000000n] }),
      transistorMintNand15: "requires the newly returned transistors address; calldata is mint(0,15)",
      transistorMintLatch3: "requires the newly returned transistors address; calldata is mint(1,3)",
      circuitTapeout: encodeFunctionData({ abi: circuitsAbi, functionName: "tapeout", args: [monotonicApprovalNetlist, 3, 1] }),
    },
    preparedSequence: [
      "1. Factory.createCPU(name,symbol,story,supply,mintPrice), value = live factory.deployFee() (paid; approval required).",
      "2. Transistors.mint(0, 15), value = 15 * mintPrice + live transistor.protocolFee() (paid; approval required).",
      "3. Transistors.mint(1, LATCH_amount), value = LATCH_amount * mintPrice + live transistor.protocolFee() (paid; approval required).",
      "4. Circuits.tapeout(monotonicNetlist, 3, 1), value = live circuits.TAPEOUT_FEE() exactly (paid; approval required).",
      "5. Read circuitInfo/netlist/step and run the state-transition proof before wiring the processor address into CredentialVault.",
    ],
    customApprovalCircuit: { nIn: 3, nOut: 1, nState: 3, nandGates: 15, latches: 3, totalElements: 18, requiredTokens: { NAND: 15, LATCH: 3 } },
    gasEstimateStatus: "not estimated for a successful tapeout: no funded sender or transistor balance was supplied; the zero-balance eth_call probe above is the only simulation",
  }, null, 2));
}

main().catch((error) => {
  console.error(error?.shortMessage ?? error?.message ?? error);
  process.exitCode = 1;
});
