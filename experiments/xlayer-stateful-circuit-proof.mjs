import { createPublicClient, defineChain, http } from "viem";

const RPC_URL = process.env.XLAYER_RPC_URL ?? "https://xlayerrpc.okx.com";
const PROCESSOR = "0x839bdD6fa7A66416A609A735e11DE5411B98574e";
const CIRCUIT_ID = 4n;
const abi = [
  { type: "function", name: "circuitInfo", stateMutability: "view", inputs: [{ type: "uint256" }], outputs: [{ type: "uint32" }, { type: "uint32" }, { type: "uint32" }, { type: "uint32" }] },
  { type: "function", name: "netlist", stateMutability: "view", inputs: [{ type: "uint256" }], outputs: [{ type: "bytes" }] },
  { type: "function", name: "step", stateMutability: "view", inputs: [{ type: "uint256" }, { type: "bytes" }, { type: "bytes" }], outputs: [{ type: "bytes" }, { type: "bytes" }] },
];
const chain = defineChain({ id: 196, name: "X Layer", nativeCurrency: { name: "OKB", symbol: "OKB", decimals: 18 }, rpcUrls: { default: { http: [RPC_URL] } } });
const client = createPublicClient({ chain, transport: http(RPC_URL) });

const stateRows = [];
const main = async () => {
  const block = await client.getBlockNumber();
  const info = await client.readContract({ address: PROCESSOR, abi, functionName: "circuitInfo", args: [CIRCUIT_ID], blockNumber: block });
  const netlist = await client.readContract({ address: PROCESSOR, abi, functionName: "netlist", args: [CIRCUIT_ID], blockNumber: block });
  for (let state = 0; state < 4; state += 1) {
    const [newState, output] = await client.readContract({ address: PROCESSOR, abi, functionName: "step", args: [CIRCUIT_ID, `0x0${state.toString(16)}`, "0x"], blockNumber: block });
    stateRows.push({ state: `0x0${state.toString(16)}`, newState, output });
  }
  const hex = netlist.slice(2);
  const referencedProcessor = `0x${hex.slice(2, 42)}`;
  const referencedCircuit = BigInt(`0x${hex.slice(42, 58)}`);
  const referencedInfo = await client.readContract({ address: referencedProcessor, abi, functionName: "circuitInfo", args: [referencedCircuit], blockNumber: block });
  const referencedNetlist = await client.readContract({ address: referencedProcessor, abi, functionName: "netlist", args: [referencedCircuit], blockNumber: block });
  console.log(JSON.stringify({
    evidence: "targeted-live-stateful-circuit-proof",
    rpc: RPC_URL,
    chainId: await client.getChainId(),
    block: block.toString(),
    processor: PROCESSOR,
    circuitId: CIRCUIT_ID.toString(),
    circuitInfo: info.map(String),
    netlist,
    stateRows,
    referencedCircuit: { processor: referencedProcessor, circuitId: referencedCircuit.toString(), circuitInfo: referencedInfo.map(String), netlist: referencedNetlist },
    conclusion: "The selected public stateful circuit has zero inputs and is a REF wrapper; it is not a reusable HOD/Dean/Registrar approval policy without a new circuit or a proven semantic match.",
  }, null, 2));
};
main().catch((error) => { console.error(error?.shortMessage ?? error?.message ?? error); process.exitCode = 1; });
