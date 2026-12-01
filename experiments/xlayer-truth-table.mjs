import { createPublicClient, defineChain, http } from "viem";

// Real circuit selected from the complete live catalog scan. Its live netlist
// is NAND( NAND(A,B), NAND(C,D) ) = (A AND B) OR (C AND D), so it is a useful
// negative control for the requested four-input AND policy.
const PROCESSOR = "0x69F663931209096037474d7C20402232E5C762cA";
const CIRCUIT_ID = 47n;
const chain = defineChain({
  id: 196,
  name: "X Layer",
  nativeCurrency: { name: "OKB", symbol: "OKB", decimals: 18 },
  rpcUrls: { default: { http: ["https://xlayerrpc.okx.com"] } },
});
const client = createPublicClient({ chain, transport: http() });
const abi = [
  { type: "function", name: "circuitInfo", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [
    { name: "nIn", type: "uint32" }, { name: "nOut", type: "uint32" }, { name: "nState", type: "uint32" }, { name: "gateCount", type: "uint32" },
  ] },
  { type: "function", name: "netlist", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ type: "bytes" }] },
  { type: "function", name: "eval", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }, { name: "inputs", type: "bytes" }], outputs: [{ type: "bytes" }] },
];

const byte = (n) => `0x${n.toString(16).padStart(2, "0")}`;

async function main() {
  const block = await client.getBlockNumber();
  const info = await client.readContract({ address: PROCESSOR, abi, functionName: "circuitInfo", args: [CIRCUIT_ID], blockNumber: block });
  const netlist = await client.readContract({ address: PROCESSOR, abi, functionName: "netlist", args: [CIRCUIT_ID], blockNumber: block });
  const rows = [];
  for (let mask = 0; mask < 16; mask += 1) {
    const inputs = byte(mask);
    const actual = await client.readContract({ address: PROCESSOR, abi, functionName: "eval", args: [CIRCUIT_ID, inputs], blockNumber: block });
    rows.push({
      mask,
      bitsLSBFirst: Array.from({ length: 4 }, (_, bit) => (mask >> bit) & 1),
      inputs,
      expectedFourInputAnd: mask === 15 ? "0x01" : "0x00",
      actual,
      matchesRequestedAnd: actual === (mask === 15 ? "0x01" : "0x00"),
    });
  }
  console.log(JSON.stringify({
    rpc: "https://xlayerrpc.okx.com",
    block: block.toString(),
    chainId: await client.getChainId(),
    processor: PROCESSOR,
    circuitId: CIRCUIT_ID.toString(),
    circuitInfo: info.map(String),
    netlist,
    rows,
  }, null, 2));
}

main().catch((error) => {
  console.error(error?.shortMessage ?? error?.message ?? error);
  process.exitCode = 1;
});
