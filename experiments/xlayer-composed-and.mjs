import { createPublicClient, defineChain, http } from "viem";

// This is the real X Layer processor selected by the completed catalog scan.
// Circuit 47 computes F(A,B,C,D) = (A AND B) OR (C AND D).
const PROCESSOR = "0x69F663931209096037474d7C20402232E5C762cA";
const CIRCUIT_ID = 47n;
const RPC_URL = process.env.XLAYER_RPC_URL ?? "https://xlayerrpc.okx.com";

const chain = defineChain({
  id: 196,
  name: "X Layer",
  nativeCurrency: { name: "OKB", symbol: "OKB", decimals: 18 },
  rpcUrls: { default: { http: [RPC_URL] } },
});
const client = createPublicClient({ chain, transport: http(RPC_URL) });
const abi = [{
  type: "function",
  name: "eval",
  stateMutability: "view",
  inputs: [
    { name: "id", type: "uint256" },
    { name: "inputs", type: "bytes" },
  ],
  outputs: [{ name: "outputs", type: "bytes" }],
}];

const byte = (n) => `0x${n.toString(16).padStart(2, "0")}`;
const bit = (value) => value === "0x01";

async function evaluate(blockNumber, packedInputs) {
  return client.readContract({
    address: PROCESSOR,
    abi,
    functionName: "eval",
    args: [CIRCUIT_ID, byte(packedInputs)],
    blockNumber,
  });
}

async function main() {
  const blockNumber = await client.getBlockNumber();
  const chainId = await client.getChainId();
  const rows = [];

  for (let mask = 0; mask < 16; mask += 1) {
    const a = (mask >> 0) & 1;
    const b = (mask >> 1) & 1;
    const c = (mask >> 2) & 1;
    const d = (mask >> 3) & 1;

    // X = F(A,B,0,0), Y = F(C,D,0,0), Z = F(X,Y,0,0).
    const xInputs = a | (b << 1);
    const yInputs = c | (d << 1);
    const x = await evaluate(blockNumber, xInputs);
    const y = await evaluate(blockNumber, yInputs);
    const zInputs = (bit(x) ? 1 : 0) | (bit(y) ? 2 : 0);
    const z = await evaluate(blockNumber, zInputs);
    const expected = a & b & c & d ? "0x01" : "0x00";

    rows.push({
      mask,
      bitsLSBFirst: [a, b, c, d],
      x: { inputs: byte(xInputs), actual: x },
      y: { inputs: byte(yInputs), actual: y },
      z: { inputs: byte(zInputs), actual: z },
      expected,
      matches: z === expected,
    });
  }

  console.log(JSON.stringify({
    evidence: "live-read-only-rpc",
    rpc: RPC_URL,
    chainId,
    blockNumber: blockNumber.toString(),
    processor: PROCESSOR,
    circuitId: CIRCUIT_ID.toString(),
    composition: "Z = F(F(A,B,0,0), F(C,D,0,0), 0, 0)",
    calls: rows.length * 3,
    allMatch: rows.every((row) => row.matches),
    rows,
  }, null, 2));
}

main().catch((error) => {
  console.error(error?.shortMessage ?? error?.message ?? error);
  process.exitCode = 1;
});
