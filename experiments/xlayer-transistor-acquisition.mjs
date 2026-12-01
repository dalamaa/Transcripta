import { createPublicClient, defineChain, encodeFunctionData, formatEther, http } from "viem";

// Targeted read-only acquisition proof for the already selected processor.
// It does not scan processors, mint, transfer, approve, burn, or tape out.
// The transfer probes are eth_call simulations from the current token holder.

const RPC_URL = process.env.XLAYER_RPC_URL ?? "https://xlayerrpc.okx.com";
const PROCESSOR = "0x69F663931209096037474d7C20402232E5C762cA";
const PROBE_RECIPIENT = "0x000000000000000000000000000000000000dEaD";
const CORRECTED_NETLIST = "0x0100000a0100000d0100001200000005000005000000020000020000000800000900000006000006000000030000050000000b00000c000000040000060000000e00000e0000000f00000500000007000007000000110000100000000a00000d000000130000130000001400001200000015000015";

const xlayer = defineChain({
  id: 196,
  name: "X Layer",
  nativeCurrency: { name: "OKB", symbol: "OKB", decimals: 18 },
  rpcUrls: { default: { http: [RPC_URL] } },
});
const client = createPublicClient({ chain: xlayer, transport: http(RPC_URL) });

const processorAbi = [
  { type: "function", name: "transistors", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
  { type: "function", name: "TAPEOUT_FEE", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
];
const transistorAbi = [
  { type: "function", name: "NAND", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "LATCH", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "supplyCap", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "minted", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "mintPrice", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "creator", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
  { type: "function", name: "balanceOf", stateMutability: "view", inputs: [{ type: "address" }, { type: "uint256" }], outputs: [{ type: "uint256" }] },
  { type: "function", name: "safeTransferFrom", stateMutability: "nonpayable", inputs: [
    { name: "from", type: "address" }, { name: "to", type: "address" },
    { name: "id", type: "uint256" }, { name: "amount", type: "uint256" }, { name: "data", type: "bytes" },
  ], outputs: [] },
];

const read = (address, functionName, args, blockNumber) => client.readContract({
  address, abi: address === PROCESSOR ? processorAbi : transistorAbi, functionName, args, blockNumber,
});

const probeTransfer = async (token, creator, id, amount, blockNumber) => {
  try {
    await client.call({
      account: creator,
      to: token,
      data: encodeFunctionData({ abi: transistorAbi, functionName: "safeTransferFrom", args: [creator, PROBE_RECIPIENT, id, amount, "0x"] }),
      blockNumber,
    });
    return { status: "ok", simulated: true, from: creator, to: PROBE_RECIPIENT, id: id.toString(), amount: amount.toString() };
  } catch (error) {
    return { status: "error", simulated: true, error: error?.shortMessage ?? error?.message ?? String(error), id: id.toString(), amount: amount.toString() };
  }
};

async function main() {
  const blockNumber = await client.getBlockNumber();
  const token = await read(PROCESSOR, "transistors", undefined, blockNumber);
  const [tapeoutFee, nand, latch, supplyCap, minted, mintPrice, creator] = await Promise.all([
    read(PROCESSOR, "TAPEOUT_FEE", undefined, blockNumber),
    read(token, "NAND", undefined, blockNumber),
    read(token, "LATCH", undefined, blockNumber),
    read(token, "supplyCap", undefined, blockNumber),
    read(token, "minted", undefined, blockNumber),
    read(token, "mintPrice", undefined, blockNumber),
    read(token, "creator", undefined, blockNumber),
  ]);
  const [creatorNand, creatorLatch] = await Promise.all([
    read(token, "balanceOf", [creator, 0n], blockNumber),
    read(token, "balanceOf", [creator, 1n], blockNumber),
  ]);
  const [nandTransferProbe, latchTransferProbe] = await Promise.all([
    probeTransfer(token, creator, 0n, 15n, blockNumber),
    probeTransfer(token, creator, 1n, 3n, blockNumber),
  ]);
  const result = {
    evidence: "targeted-live-read-only-transistor-acquisition",
    rpc: RPC_URL,
    chainId: await client.getChainId(),
    block: blockNumber.toString(),
    processor: PROCESSOR,
    transistorContract: token,
    correctedRequirements: { nand: 15, latch: 3, total: 18, netlistBytes: (CORRECTED_NETLIST.length - 2) / 2 },
    supply: {
      cap: supplyCap.toString(),
      minted: minted.toString(),
      capReached: minted >= supplyCap,
      mintPriceWei: mintPrice.toString(),
      mintPriceOKB: formatEther(mintPrice),
      mintingPath: minted >= supplyCap ? "blocked by observed full supply cap" : "not blocked by observed cap",
    },
    holder: {
      creator,
      nandBalance: creatorNand.toString(),
      latchBalance: creatorLatch.toString(),
      enoughForCorrectedCircuit: creatorNand >= 15n && creatorLatch >= 3n,
    },
    transferMechanism: {
      method: "ERC-1155 safeTransferFrom(holder, applicant, tokenId, amount, data)",
      nandProbe: nandTransferProbe,
      latchProbe: latchTransferProbe,
      note: "eth_call does not persist a transfer; the creator must sign the real transfers after agreeing to provide or sell the tokens.",
    },
    tapeout: {
      feeWei: tapeoutFee.toString(),
      feeOKB: formatEther(tapeoutFee),
      correctedNetlist: CORRECTED_NETLIST,
      transaction: "circuits.tapeout(correctedNetlist, 3, 1), value = TAPEOUT_FEE",
    },
    verifiedSequence: [
      "1. Creator signs safeTransferFrom(creator, applicant, 0, 15, 0x).",
      "2. Creator signs safeTransferFrom(creator, applicant, 1, 3, 0x).",
      "3. Applicant calls circuits.tapeout(correctedNetlist, 3, 1) with the live tape-out fee.",
      "4. Applicant reads netlist/circuitInfo and proves all 64 state/input pairs before configuring CredentialVault.",
    ],
    funding: {
      minimumProtocolPaymentWei: tapeoutFee.toString(),
      minimumProtocolPaymentOKB: formatEther(tapeoutFee),
      tokenPurchasePrice: "not published on-chain; counterparty terms are unresolved",
      gas: "not estimated here because the required holder-signed transfers and tape-out sender are not funded or approved",
    },
  };
  console.log(JSON.stringify(result, null, 2));
}

main().catch((error) => {
  console.error(error?.shortMessage ?? error?.message ?? error);
  process.exitCode = 1;
});
