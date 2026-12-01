import { createPublicClient, defineChain, http } from "viem";

const chain = defineChain({
  id: 196,
  name: "X Layer",
  nativeCurrency: { name: "OKB", symbol: "OKB", decimals: 18 },
  rpcUrls: { default: { http: ["https://rpc.xlayer.tech"] } },
});
const client = createPublicClient({ chain, transport: http() });
const factory = "0x1f09DAeFA827f02CBb40967cc91b259763760761";

const factoryAbi = [
  { type: "function", name: "cpuCount", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "cpuAt", stateMutability: "view", inputs: [{ type: "uint256" }], outputs: [{ type: "address" }] },
];
const circuitAbi = [
  { type: "function", name: "nextId", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "circuitInfo", stateMutability: "view", inputs: [{ type: "uint256" }], outputs: [
    { type: "uint32" }, { type: "uint32" }, { type: "uint32" }, { type: "uint32" },
  ] },
  { type: "function", name: "netlist", stateMutability: "view", inputs: [{ type: "uint256" }], outputs: [{ type: "bytes" }] },
];

async function mapLimit(items, limit, fn) {
  const result = new Array(items.length);
  let next = 0;
  async function worker() {
    while (true) {
      const index = next;
      next += 1;
      if (index >= items.length) return;
      result[index] = await fn(items[index], index);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()));
  return result;
}

function decodeFlatRecords(hex) {
  const raw = hex.slice(2);
  const records = [];
  let o = 0;
  while (o < raw.length) {
    const opcode = Number.parseInt(raw.slice(o, o + 2), 16);
    if (opcode === 0 && o + 14 <= raw.length) {
      records.push({ op: "NAND", a: Number.parseInt(raw.slice(o + 2, o + 8), 16), b: Number.parseInt(raw.slice(o + 8, o + 14), 16) });
      o += 14;
    } else if (opcode === 1 && o + 8 <= raw.length) {
      records.push({ op: "LATCH", d: Number.parseInt(raw.slice(o + 2, o + 8), 16) });
      o += 8;
    } else if (opcode === 2) {
      records.push({ op: "REF", byteOffset: o / 2 });
      break;
    } else {
      records.push({ op: `UNKNOWN_${opcode}`, byteOffset: o / 2 });
      break;
    }
  }
  return records;
}

async function main() {
  const block = await client.getBlockNumber();
  const count = await client.readContract({ address: factory, abi: factoryAbi, functionName: "cpuCount", blockNumber: block });
  const indexes = Array.from({ length: Number(count) }, (_, i) => BigInt(i));
  const processorAddresses = await mapLimit(indexes, 40, async (index) => {
    try {
      return await client.readContract({ address: factory, abi: factoryAbi, functionName: "cpuAt", args: [index], blockNumber: block });
    } catch {
      return null;
    }
  });
  const processors = processorAddresses.filter(Boolean);
  const nextIds = await mapLimit(processors, 40, async (address) => {
    try {
      return await client.readContract({ address, abi: circuitAbi, functionName: "nextId", blockNumber: block });
    } catch {
      return 0n;
    }
  });
  const circuitRefs = [];
  for (let p = 0; p < processors.length; p += 1) {
    for (let id = 1n; id < nextIds[p]; id += 1n) circuitRefs.push({ processor: processors[p], id });
  }
  const infos = await mapLimit(circuitRefs, 40, async (ref) => {
    try {
      const info = await client.readContract({ address: ref.processor, abi: circuitAbi, functionName: "circuitInfo", args: [ref.id], blockNumber: block });
      return { ...ref, info: info.map(Number) };
    } catch {
      return null;
    }
  });
  const usable = infos.filter(Boolean);
  const fourInput = usable.filter(({ info }) => info[0] === 4 && info[1] === 1 && info[2] === 0);
  const stateful = usable.filter(({ info }) => info[2] > 0);
  const details = await mapLimit([...fourInput, ...stateful.slice(0, 20)], 20, async (ref) => {
    try {
      const netlist = await client.readContract({ address: ref.processor, abi: circuitAbi, functionName: "netlist", args: [ref.id], blockNumber: block });
      return { processor: ref.processor, id: ref.id.toString(), info: ref.info, netlist, records: decodeFlatRecords(netlist) };
    } catch (error) {
      return { processor: ref.processor, id: ref.id.toString(), info: ref.info, error: error?.shortMessage ?? error?.message ?? String(error) };
    }
  });
  console.log(JSON.stringify({
    block: block.toString(),
    chainId: await client.getChainId(),
    factory,
    processorCount: processors.length,
    circuitCount: usable.length,
    fourInputCombinational: details.filter((x) => x.info?.[0] === 4 && x.info?.[1] === 1 && x.info?.[2] === 0),
    statefulSample: details.filter((x) => x.info?.[2] > 0),
  }, null, 2));
}

main().catch((error) => {
  console.error(error?.shortMessage ?? error?.message ?? error);
  process.exitCode = 1;
});
