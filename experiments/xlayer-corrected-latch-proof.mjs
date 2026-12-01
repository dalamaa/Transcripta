import { createPublicClient, defineChain, http } from "viem";

// Live proof for the selected, newly taped-out circuit only. It intentionally
// requires an explicit circuit ID and never scans the processor catalog.
const RPC_URL = process.env.XLAYER_RPC_URL ?? "https://xlayerrpc.okx.com";
const PROCESSOR = process.env.TAPEOUT_PROCESSOR ?? "0x69F663931209096037474d7C20402232E5C762cA";
const circuitIdText = process.env.TAPEOUT_CIRCUIT_ID;
if (!circuitIdText || !/^\d+$/.test(circuitIdText)) throw new Error("TAPEOUT_CIRCUIT_ID is required after the corrected circuit is taped out");
const circuitId = BigInt(circuitIdText);
const chain = defineChain({ id: 196, name: "X Layer", nativeCurrency: { name: "OKB", symbol: "OKB", decimals: 18 }, rpcUrls: { default: { http: [RPC_URL] } } });
const client = createPublicClient({ chain, transport: http(RPC_URL) });
const abi = [
  { type: "function", name: "circuitInfo", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ type: "uint32" }, { type: "uint32" }, { type: "uint32" }, { type: "uint32" }] },
  { type: "function", name: "netlist", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ type: "bytes" }] },
  { type: "function", name: "step", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }, { name: "state", type: "bytes" }, { name: "inputs", type: "bytes" }], outputs: [{ name: "newState", type: "bytes" }, { name: "outputs", type: "bytes" }] },
];
const byte = (value) => `0x${value.toString(16).padStart(2, "0")}`;
const expectedTransition = (state, input) => {
  const h = state & 1;
  const d = (state >> 1) & 1;
  const r = (state >> 2) & 1;
  const nextH = h | (input & 1);
  const nextD = d | (((input >> 1) & 1) & h);
  const nextR = r | (((input >> 2) & 1) & d & h);
  const nextState = nextH | (nextD << 1) | (nextR << 2);
  return { nextState, output: nextState === 7 ? 1 : 0 };
};

async function main() {
  const block = await client.getBlockNumber();
  const info = await client.readContract({ address: PROCESSOR, abi, functionName: "circuitInfo", args: [circuitId], blockNumber: block });
  const netlist = await client.readContract({ address: PROCESSOR, abi, functionName: "netlist", args: [circuitId], blockNumber: block });
  const rows = [];
  for (let state = 0; state < 8; state += 1) {
    for (let input = 0; input < 8; input += 1) {
      const actual = await client.readContract({ address: PROCESSOR, abi, functionName: "step", args: [circuitId, byte(state), byte(input)], blockNumber: block });
      const expected = expectedTransition(state, input);
      const actualState = Number.parseInt(actual[0].slice(2), 16);
      const actualOutput = Number.parseInt(actual[1].slice(2), 16);
      rows.push({ state: byte(state), input: byte(input), expectedState: byte(expected.nextState), actualState: actual[0], expectedOutput: byte(expected.output), actualOutput: actual[1], matches: actualState === expected.nextState && actualOutput === expected.output });
    }
  }
  const mismatches = rows.filter((row) => !row.matches);
  console.log(JSON.stringify({ evidence: "live-read-only-corrected-latch-truth-table", rpc: RPC_URL, chainId: await client.getChainId(), block: block.toString(), processor: PROCESSOR, circuitId: circuitId.toString(), circuitInfo: info.map(String), netlistBytes: (netlist.length - 2) / 2, calls: rows.length, mismatches, pass: mismatches.length === 0, rows }, null, 2));
  if (mismatches.length) process.exitCode = 1;
}

main().catch((error) => { console.error(error?.shortMessage ?? error?.message ?? error); process.exitCode = 1; });
