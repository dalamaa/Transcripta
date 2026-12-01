import {
  decodeFunctionResult,
  encodeFunctionData,
} from "viem";

// The official secondary X Layer endpoint accepts JSON-RPC batches; the
// primary endpoint returned HTTP 403 for batch payloads during this run.
const RPC = "https://xlayerrpc.okx.com";
const FACTORY = "0x1f09DAeFA827f02CBb40967cc91b259763760761";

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

let requestId = 1;

async function rpcBatch(calls) {
  const body = calls.map(({ to, data }) => ({
    jsonrpc: "2.0",
    id: requestId++,
    method: "eth_call",
    params: [{ to, data }, "latest"],
  }));
  let response;
  for (let attempt = 0; attempt < 6; attempt += 1) {
    response = await fetch(RPC, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    if (response.status !== 429) break;
    await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)));
  }
  if (!response.ok) throw new Error(`RPC HTTP ${response.status}`);
  const parsed = await response.json();
  const result = Array.isArray(parsed) ? parsed : [parsed];
  const byId = new Map(result.map((item) => [item.id, item]));
  return calls.map((_, index) => byId.get(body[index].id));
}

async function callBatch(calls, abi, functionName, chunkSize = 100) {
  const results = [];
  const parallelBatches = 2;
  for (let offset = 0; offset < calls.length; offset += chunkSize * parallelBatches) {
    const chunks = Array.from({ length: parallelBatches }, (_, batchIndex) => calls.slice(offset + batchIndex * chunkSize, offset + (batchIndex + 1) * chunkSize)).filter((chunk) => chunk.length);
    const rawChunks = await Promise.all(
      chunks.map((chunk) => rpcBatch(
        chunk.map(({ to, args }) => ({ to, data: encodeFunctionData({ abi, functionName, args }) })),
      )),
    );
    for (const raw of rawChunks) {
      results.push(...raw.map((item) => {
        if (!item || item.error) return { ok: false, error: item?.error ?? { message: "missing RPC response" } };
        try {
          return { ok: true, value: decodeFunctionResult({ abi, functionName, data: item.result }) };
        } catch (error) {
          return { ok: false, error: { message: error.message } };
        }
      }));
    }
    console.error(`completed ${Math.min(offset + chunks.reduce((sum, chunk) => sum + chunk.length, 0), calls.length)}/${calls.length} ${functionName}`);
  }
  return results;
}

function parseNandRecords(hex) {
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
  const countResult = await callBatch([{ to: FACTORY, args: [] }], factoryAbi, "cpuCount", 1);
  if (!countResult[0].ok) throw new Error(JSON.stringify(countResult[0].error));
  const processorCount = Number(countResult[0].value);
  const processorResults = await callBatch(
    Array.from({ length: processorCount }, (_, i) => ({ to: FACTORY, args: [BigInt(i)] })),
    factoryAbi,
    "cpuAt",
    10,
  );
  const processors = processorResults.flatMap((result, i) => result.ok ? [{ index: i, address: result.value }] : []);
  const nextResults = await callBatch(processors.map(({ address }) => ({ to: address, args: [] })), circuitAbi, "nextId", 10);
  const refs = [];
  for (let i = 0; i < processors.length; i += 1) {
    const nextId = nextResults[i]?.ok ? Number(nextResults[i].value) : 0;
    for (let id = 1; id < nextId; id += 1) refs.push({ processor: processors[i].address, id });
  }
  console.error(`discovered ${processors.length} processors and ${refs.length} circuit IDs`);
  const infoResults = await callBatch(refs.map(({ processor, id }) => ({ to: processor, args: [BigInt(id)] })), circuitAbi, "circuitInfo", 10);
  const infos = refs.flatMap((ref, i) => {
    const result = infoResults[i];
    return result?.ok ? [{ ...ref, info: result.value.map(Number) }] : [];
  });
  const fourInput = infos.filter(({ info }) => info[0] === 4 && info[1] === 1 && info[2] === 0);
  const stateful = infos.filter(({ info }) => info[2] > 0);
  const detailRefs = [...fourInput, ...stateful.slice(0, 25)];
  const netlistResults = await callBatch(detailRefs.map(({ processor, id }) => ({ to: processor, args: [BigInt(id)] })), circuitAbi, "netlist", 10);
  const details = detailRefs.map((ref, i) => ({
    ...ref,
    netlist: netlistResults[i]?.ok ? netlistResults[i].value : null,
    records: netlistResults[i]?.ok ? parseNandRecords(netlistResults[i].value) : null,
    error: netlistResults[i]?.ok ? null : netlistResults[i]?.error,
  }));
  console.log(JSON.stringify({
    rpc: RPC,
    factory: FACTORY,
    processorCount: processors.length,
    circuitCount: infos.length,
    fourInputCombinational: details.filter((x) => x.info[0] === 4 && x.info[1] === 1 && x.info[2] === 0),
    statefulSample: details.filter((x) => x.info[2] > 0),
  }, null, 2));
}

main().catch((error) => {
  console.error(error?.stack ?? error);
  process.exitCode = 1;
});
