import {
  createPublicClient,
  defineChain,
  encodeFunctionData,
  http,
} from "viem";

const chain = defineChain({
  id: 196,
  name: "X Layer",
  nativeCurrency: { name: "OKB", symbol: "OKB", decimals: 18 },
  rpcUrls: { default: { http: ["https://xlayerrpc.okx.com"] } },
});
const client = createPublicClient({ chain, transport: http() });

// First stateful circuit discovered in the complete live catalog scan.
const PROCESSOR = "0x839bdD6fa7A66416A609A735e11DE5411B98574e";
const CIRCUIT_ID = 4n;
const DUMMY_CPU = "0x0000000000000000000000000000000000000001";
const CIRCUIT_BEACON = "0xf70d1ed4f62CF3780157B0b421b7E2F45bD0991C";
const CIRCUIT_IMPLEMENTATION = "0x977f217887E085D298Cb3819cDAD5A0ee35F29B2";

const abi = [
  { type: "function", name: "circuitInfo", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [
    { name: "nIn", type: "uint32" }, { name: "nOut", type: "uint32" }, { name: "nState", type: "uint32" }, { name: "gateCount", type: "uint32" },
  ] },
  { type: "function", name: "netlist", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ type: "bytes" }] },
  { type: "function", name: "eval", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }, { name: "inputs", type: "bytes" }], outputs: [{ type: "bytes" }] },
  { type: "function", name: "step", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }, { name: "state", type: "bytes" }, { name: "inputs", type: "bytes" }], outputs: [
    { name: "newState", type: "bytes" }, { name: "outputs", type: "bytes" },
  ] },
  { type: "function", name: "beat", stateMutability: "nonpayable", inputs: [
    { name: "cpu", type: "address" }, { name: "id", type: "uint256" }, { name: "inputs", type: "bytes" },
  ], outputs: [{ name: "outputs", type: "bytes" }] },
];

async function main() {
  const block = await client.getBlockNumber();
  const info = await client.readContract({ address: PROCESSOR, abi, functionName: "circuitInfo", args: [CIRCUIT_ID], blockNumber: block });
  const netlist = await client.readContract({ address: PROCESSOR, abi, functionName: "netlist", args: [CIRCUIT_ID], blockNumber: block });
  const rows = [];
  for (const state of ["0x00", "0x01", "0x02", "0x03", "0xff"]) {
    try {
      const result = await client.readContract({ address: PROCESSOR, abi, functionName: "step", args: [CIRCUIT_ID, state, "0x"], blockNumber: block });
      rows.push({ state, newState: result[0], outputs: result[1] });
    } catch (error) {
      rows.push({ state, error: error?.shortMessage ?? error?.message ?? String(error) });
    }
  }
  let evalResult;
  try {
    evalResult = await client.readContract({ address: PROCESSOR, abi, functionName: "eval", args: [CIRCUIT_ID, "0x"], blockNumber: block });
  } catch (error) {
    evalResult = { error: error?.shortMessage ?? error?.message ?? String(error) };
  }

  // eth_call simulates the state-changing beat without broadcasting or
  // persisting state. It is included to discover the live ABI behavior only.
  let beatSimulation;
  try {
    const data = encodeFunctionData({ abi, functionName: "beat", args: [DUMMY_CPU, CIRCUIT_ID, "0x"] });
    beatSimulation = await client.call({ to: PROCESSOR, data, blockNumber: block });
  } catch (error) {
    beatSimulation = { error: error?.shortMessage ?? error?.message ?? String(error) };
  }

  let verifiedImplementationAbi;
  try {
    const response = await fetch(`https://web3.okx.com/api/v5/xlayer/contract/verify-contract-info?chainShortName=XLAYER&contractAddress=${CIRCUIT_IMPLEMENTATION}`);
    const body = await response.json();
    const row = body.data?.[0];
    const verifiedAbi = row ? JSON.parse(row.contractAbi) : [];
    verifiedImplementationAbi = {
      httpStatus: response.status,
      contractName: row?.contractName ?? null,
      beatPresent: verifiedAbi.some((entry) => entry.type === "function" && entry.name === "beat"),
      functionNames: verifiedAbi.filter((entry) => entry.type === "function").map((entry) => entry.name),
    };
  } catch (error) {
    verifiedImplementationAbi = { error: error?.message ?? String(error) };
  }

  console.log(JSON.stringify({
    block: block.toString(),
    chainId: await client.getChainId(),
    processor: PROCESSOR,
    circuitBeacon: CIRCUIT_BEACON,
    circuitImplementation: CIRCUIT_IMPLEMENTATION,
    circuitId: CIRCUIT_ID.toString(),
    circuitInfo: info.map(String),
    netlist,
    evalResult,
    stepRows: rows,
    beatEthCallSimulation: beatSimulation,
    verifiedImplementationAbi,
    note: "beat was simulated with eth_call only; no state-changing transaction was broadcast, so retention is not proven by this run.",
  }, null, 2));
}

main().catch((error) => {
  console.error(error?.stack ?? error);
  process.exitCode = 1;
});
