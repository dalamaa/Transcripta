import { createPublicClient, defineChain, encodeFunctionData, formatEther, http } from "viem";

// Unsigned transaction preparation only. This script prints calldata and live
// fee/resource reads; it has no wallet client and cannot broadcast.
const RPC_URL = process.env.XLAYER_RPC_URL ?? "https://xlayerrpc.okx.com";
const PROCESSOR = process.env.TAPEOUT_PROCESSOR ?? "0x69F663931209096037474d7C20402232E5C762cA";
const APPLICANT = process.env.TAPEOUT_APPLICANT;
if (!APPLICANT) throw new Error("TAPEOUT_APPLICANT is required; set it to the wallet that will receive the transistor transfer");

const NETLIST = "0x0100000a0100000d0100001200000005000005000000020000020000000800000900000006000006000000030000050000000b00000c000000040000060000000e00000e0000000f00000500000007000007000000110000100000000a00000d000000130000130000001400001200000015000015";
const xlayer = defineChain({ id: 196, name: "X Layer", nativeCurrency: { name: "OKB", symbol: "OKB", decimals: 18 }, rpcUrls: { default: { http: [RPC_URL] } } });
const client = createPublicClient({ chain: xlayer, transport: http(RPC_URL) });
const processorAbi = [{ type: "function", name: "transistors", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] }, { type: "function", name: "TAPEOUT_FEE", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] }];
const tokenAbi = [
  { type: "function", name: "safeTransferFrom", stateMutability: "nonpayable", inputs: [{ name: "from", type: "address" }, { name: "to", type: "address" }, { name: "id", type: "uint256" }, { name: "amount", type: "uint256" }, { name: "data", type: "bytes" }], outputs: [] },
];
const circuitAbi = [{ type: "function", name: "tapeout", stateMutability: "payable", inputs: [{ name: "netlist", type: "bytes" }, { name: "nIn", type: "uint32" }, { name: "nOut", type: "uint32" }], outputs: [{ name: "id", type: "uint256" }] }];

async function main() {
  const block = await client.getBlockNumber();
  const token = await client.readContract({ address: PROCESSOR, abi: processorAbi, functionName: "transistors", blockNumber: block });
  const fee = await client.readContract({ address: PROCESSOR, abi: processorAbi, functionName: "TAPEOUT_FEE", blockNumber: block });
  const transfer = (id, amount) => encodeFunctionData({ abi: tokenAbi, functionName: "safeTransferFrom", args: [process.env.TAPEOUT_HOLDER ?? "0x0000000000000000000000000000000000000000", APPLICANT, id, amount, "0x"] });
  const tapeout = encodeFunctionData({ abi: circuitAbi, functionName: "tapeout", args: [NETLIST, 3, 1] });
  console.log(JSON.stringify({
    evidence: "unsigned-deployment-preparation",
    chainId: await client.getChainId(),
    block: block.toString(),
    processor: PROCESSOR,
    transistorContract: token,
    correctedRequirements: { NAND: 15, LATCH: 3, netlistBytes: (NETLIST.length - 2) / 2 },
    unsignedTransactions: [
      { purpose: "holder transfer NAND", to: token, data: transfer(0n, 15n), valueWei: "0", signer: "TAPEOUT_HOLDER" },
      { purpose: "holder transfer LATCH", to: token, data: transfer(1n, 3n), valueWei: "0", signer: "TAPEOUT_HOLDER" },
      { purpose: "tape out corrected circuit", to: process.env.TAPEOUT_CIRCUITS ?? token, data: tapeout, valueWei: fee.toString(), valueOKB: formatEther(fee), signer: "TAPEOUT_APPLICANT" },
    ],
    note: "No transaction was signed, submitted, mined, or paid by this script.",
  }, null, 2));
}

main().catch((error) => { console.error(error?.shortMessage ?? error?.message ?? error); process.exitCode = 1; });
