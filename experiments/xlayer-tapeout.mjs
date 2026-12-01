import {
  createPublicClient,
  defineChain,
  formatEther,
  http,
  keccak256,
  toBytes,
} from "viem";

// Read-only X Layer TapeOut discovery and combinational circuit probe.
// No wallet, private key, value, or state-changing method is used.

const xlayer = defineChain({
  id: 196,
  name: "X Layer",
  nativeCurrency: { name: "OKB", symbol: "OKB", decimals: 18 },
  rpcUrls: { default: { http: ["https://rpc.xlayer.tech"] } },
  blockExplorers: { default: { name: "OKLink", url: "https://www.oklink.com/xlayer" } },
});

const client = createPublicClient({ chain: xlayer, transport: http() });

const FACTORY = "0x1f09DAeFA827f02CBb40967cc91b259763760761";

const FACTORY_ABI = [
  { type: "function", name: "cpuCount", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "cpuAt", stateMutability: "view", inputs: [{ name: "i", type: "uint256" }], outputs: [{ type: "address" }] },
  { type: "function", name: "isCPU", stateMutability: "view", inputs: [{ name: "candidate", type: "address" }], outputs: [{ type: "bool" }] },
  { type: "function", name: "owner", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
  { type: "function", name: "isSealed", stateMutability: "view", inputs: [], outputs: [{ type: "bool" }] },
  { type: "function", name: "deployFee", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "protocolFee", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
];

const CIRCUIT_ABI = [
  { type: "function", name: "nextId", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "circuitInfo", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [
    { name: "nIn", type: "uint32" }, { name: "nOut", type: "uint32" },
    { name: "nState", type: "uint32" }, { name: "gateCount", type: "uint32" },
  ] },
  { type: "function", name: "netlist", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ type: "bytes" }] },
  { type: "function", name: "eval", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }, { name: "inputs", type: "bytes" }], outputs: [{ type: "bytes" }] },
  { type: "function", name: "step", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }, { name: "state", type: "bytes" }, { name: "inputs", type: "bytes" }], outputs: [{ name: "newState", type: "bytes" }, { name: "outputs", type: "bytes" }] },
  { type: "function", name: "ownerOf", stateMutability: "view", inputs: [{ name: "tokenId", type: "uint256" }], outputs: [{ type: "address" }] },
];

function hexByte(value) {
  return `0x${value.toString(16).padStart(2, "0")}`;
}

function decodeNandNetlist(hex) {
  const bytes = hex.slice(2);
  const records = [];
  let offset = 0;
  while (offset < bytes.length) {
    const opcode = Number.parseInt(bytes.slice(offset, offset + 2), 16);
    if (opcode === 0) {
      const a = Number.parseInt(bytes.slice(offset + 2, offset + 8), 16);
      const b = Number.parseInt(bytes.slice(offset + 8, offset + 14), 16);
      records.push({ opcode: "NAND", a, b });
      offset += 14;
    } else if (opcode === 1) {
      const d = Number.parseInt(bytes.slice(offset + 2, offset + 8), 16);
      records.push({ opcode: "LATCH", d });
      offset += 8;
    } else if (opcode === 2) {
      // REF decoding is deliberately reported as opaque here; the probe still
      // records that the circuit is not a flat NAND-only netlist.
      records.push({ opcode: "REF", rawOffset: offset / 2 });
      break;
    } else {
      records.push({ opcode: `UNKNOWN_${opcode}`, rawOffset: offset / 2 });
      break;
    }
  }
  return records;
}

function simulateFlatNand(nIn, records, inputMask) {
  const signals = [0, 1];
  for (let i = 0; i < nIn; i += 1) signals.push((inputMask >> i) & 1);
  for (const record of records) {
    if (record.opcode !== "NAND") return null;
    signals.push(1 - (signals[record.a] & signals[record.b]));
  }
  return signals.at(-1);
}

async function main() {
  const block = await client.getBlockNumber();
  const chainId = await client.getChainId();
  const factoryCode = await client.getBytecode({ address: FACTORY, blockNumber: block });
  const count = await client.readContract({ address: FACTORY, abi: FACTORY_ABI, functionName: "cpuCount", blockNumber: block });

  console.log(JSON.stringify({
    phase: "discovery",
    rpc: "https://rpc.xlayer.tech",
    block: block.toString(),
    chainId,
    factory: FACTORY,
    factoryHasBytecode: Boolean(factoryCode && factoryCode !== "0x"),
    factoryCodeBytes: factoryCode ? (factoryCode.length - 2) / 2 : 0,
    cpuCount: count.toString(),
  }, null, 2));

  const feeReads = await Promise.allSettled([
    client.readContract({ address: FACTORY, abi: FACTORY_ABI, functionName: "deployFee", blockNumber: block }),
    client.readContract({ address: FACTORY, abi: FACTORY_ABI, functionName: "protocolFee", blockNumber: block }),
    client.readContract({ address: FACTORY, abi: FACTORY_ABI, functionName: "owner", blockNumber: block }),
    client.readContract({ address: FACTORY, abi: FACTORY_ABI, functionName: "isSealed", blockNumber: block }),
  ]);
  console.log(JSON.stringify({
    factoryViews: feeReads.map((result) => result.status === "fulfilled"
      ? { status: "ok", value: typeof result.value === "bigint" ? result.value.toString() : result.value }
      : { status: "error", message: result.reason?.shortMessage ?? result.reason?.message ?? String(result.reason) }),
  }, null, 2));

  const cpuLimit = Number(count > 30n ? 30n : count);
  const processorResults = await Promise.all(Array.from({ length: cpuLimit }, async (_, i) => {
    try {
      const address = await client.readContract({ address: FACTORY, abi: FACTORY_ABI, functionName: "cpuAt", args: [BigInt(i)], blockNumber: block });
      const nextId = await client.readContract({ address, abi: CIRCUIT_ABI, functionName: "nextId", blockNumber: block });
      return { index: i, address, nextId: nextId.toString() };
    } catch (error) {
      return { index: i, status: "error", message: error?.shortMessage ?? error?.message ?? String(error) };
    }
  }));
  const processors = processorResults.filter((processor) => processor.address);
  await Promise.all(processors.map(async (processor) => {
    const code = await client.getBytecode({ address: processor.address, blockNumber: block });
    processor.hasBytecode = Boolean(code && code !== "0x");
    processor.codeBytes = code ? (code.length - 2) / 2 : 0;
  }));
  console.log(JSON.stringify({ processors }, null, 2));

  // Probe every circuit in the first few processors. This is intentionally
  // bounded and read-only; rerun with a larger limit after identifying a target.
  const candidates = [];
  for (const processor of processors.slice(0, 5)) {
    if (!processor.hasBytecode) continue;
    const nextId = BigInt(processor.nextId);
    const ids = nextId > 1n ? Array.from({ length: Number(nextId - 1n) }, (_, i) => BigInt(i + 1)) : [];
    const infoResults = await Promise.all(ids.map(async (id) => {
      try {
        const info = await client.readContract({ address: processor.address, abi: CIRCUIT_ABI, functionName: "circuitInfo", args: [id], blockNumber: block });
        return { id, info };
      } catch {
        return null;
      }
    }));
    const matches = infoResults.filter((result) => result && result.info[0] === 4 && result.info[1] === 1 && result.info[2] === 0);
    const netlists = await Promise.all(matches.map(async ({ id, info }) => {
      const netlist = await client.readContract({ address: processor.address, abi: CIRCUIT_ABI, functionName: "netlist", args: [id], blockNumber: block });
      return { processor: processor.address, id: id.toString(), info: info.map(String), netlist, records: decodeNandNetlist(netlist) };
    }));
    candidates.push(...netlists);
  }
  console.log(JSON.stringify({ combinationalFourInputCandidates: candidates }, null, 2));

  for (const candidate of candidates) {
    const results = [];
    for (let mask = 0; mask < 16; mask += 1) {
      try {
        const output = await client.readContract({ address: candidate.processor, abi: CIRCUIT_ABI, functionName: "eval", args: [BigInt(candidate.id), hexByte(mask)], blockNumber: block });
        results.push({ mask: hexByte(mask), expected: mask === 15 ? "0x01" : "0x00", actual: output, localFlatNandExpected: simulateFlatNand(4, candidate.records, mask) });
      } catch (error) {
        results.push({ mask: hexByte(mask), expected: mask === 15 ? "0x01" : "0x00", error: error?.shortMessage ?? error?.message ?? String(error) });
      }
    }
    console.log(JSON.stringify({ candidate, truthTable: results }, null, 2));
  }
}

main().catch((error) => {
  console.error(error?.shortMessage ?? error?.message ?? error);
  process.exitCode = 1;
});
