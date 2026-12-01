import { createHash } from "node:crypto";
import {
  createPublicClient,
  defineChain,
  http,
  keccak256,
} from "viem";

// Read-only proof of the public DeWEB/TapeKit deployment documented by TAP-10.
// This script never signs, sends, opens, publishes, uploads, or pays anything.

const RPC = process.env.XLAYER_RPC_URL ?? "https://xlayerrpc.okx.com";
const chain = defineChain({
  id: 196,
  name: "X Layer",
  nativeCurrency: { name: "OKB", symbol: "OKB", decimals: 18 },
  rpcUrls: { default: { http: [RPC] } },
});
const client = createPublicClient({ chain, transport: http(RPC) });

const addresses = {
  tapeOutFactory: "0x1f09daefa827f02cbb40967cc91b259763760761",
  containerOpener: "0x536add8f30f03b69f6fbf29d425a816a0dc50106",
  siteRegistry: "0xd6efb7adcc9c83dc4924ad56f6a8e4e969b9adb6",
  domainBinding: "0x68809fd2fb343aa57d0aeb7f33defe477c9666f9",
  dewebHub: "0xe61a9c7213a6aa616c246a2b569e555b417b25ee",
  sampleProcessor: "0x0565ea48ca41ae559d8d491dbb0a9ec945db551b",
  sampleContainer: "0x374fa57399f356030847eb0c56851be9a1194e5d",
};

const openerAbi = [
  { type: "function", name: "accountOf", stateMutability: "view", inputs: [{ type: "address" }, { type: "uint256" }], outputs: [{ type: "address" }] },
  { type: "function", name: "isOpened", stateMutability: "view", inputs: [{ type: "address" }, { type: "uint256" }], outputs: [{ type: "bool" }] },
];
const containerAbi = [
  { type: "function", name: "token", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }, { type: "address" }, { type: "uint256" }] },
];
const circuitAbi = [
  { type: "function", name: "ownerOf", stateMutability: "view", inputs: [{ type: "uint256" }], outputs: [{ type: "address" }] },
  { type: "function", name: "name", stateMutability: "view", inputs: [], outputs: [{ type: "string" }] },
];
const registryAbi = [
  { type: "function", name: "pathCount", stateMutability: "view", inputs: [{ type: "address" }], outputs: [{ type: "uint256" }] },
  { type: "function", name: "pathsRange", stateMutability: "view", inputs: [{ type: "address" }, { type: "uint256" }, { type: "uint256" }], outputs: [{ type: "string[]" }] },
  { type: "function", name: "fallbackPath", stateMutability: "view", inputs: [{ type: "address" }], outputs: [{ type: "string" }] },
  { type: "function", name: "fileInfo", stateMutability: "view", inputs: [{ type: "address" }, { type: "string" }], outputs: [
    { type: "uint256" }, { type: "string" }, { type: "bytes32" }, { type: "uint256" }, { type: "uint256" },
  ] },
  { type: "function", name: "read", stateMutability: "view", inputs: [{ type: "address" }, { type: "string" }], outputs: [{ type: "bytes" }] },
];

function errorText(error) {
  return error?.shortMessage ?? error?.details ?? error?.message ?? String(error);
}

async function code(address) {
  const bytecode = await client.getBytecode({ address });
  return { address, deployed: Boolean(bytecode && bytecode !== "0x"), bytecodeBytes: bytecode ? Math.max(0, (bytecode.length - 2) / 2) : 0 };
}

async function safe(label, fn) {
  try {
    const value = await fn();
    return { label, status: "ok", value: typeof value === "bigint" ? value.toString() : value };
  } catch (error) {
    return { label, status: "error", error: errorText(error) };
  }
}

async function main() {
  const block = await client.getBlockNumber();
  const result = {
    evidence: "live-read-only-xlayer-deweb-proof",
    rpc: RPC,
    chainId: await client.getChainId(),
    block: block.toString(),
    addresses: {},
    reads: [],
  };

  for (const [label, address] of Object.entries(addresses)) {
    result.addresses[label] = await code(address);
  }

  const containerIdentity = await safe("sampleContainer.token", () => client.readContract({ address: addresses.sampleContainer, abi: containerAbi, functionName: "token", blockNumber: block }));
  result.reads.push(containerIdentity);

  if (containerIdentity.status === "ok") {
    const [tokenChainId, processor, tokenId] = containerIdentity.value;
    result.reads.push(await safe("sampleContainer.chainId", () => tokenChainId));
    result.reads.push(await safe("sampleContainer.processor", () => processor));
    result.reads.push(await safe("sampleContainer.tokenId", () => tokenId));
  }

  result.reads.push(await safe("sampleProcessor.name", () => client.readContract({ address: addresses.sampleProcessor, abi: circuitAbi, functionName: "name", blockNumber: block })));
  result.reads.push(await safe("sampleProcessor.ownerOf(1)", () => client.readContract({ address: addresses.sampleProcessor, abi: circuitAbi, functionName: "ownerOf", args: [1n], blockNumber: block })));
  result.reads.push(await safe("containerOpener.accountOf(sample,1)", () => client.readContract({ address: addresses.containerOpener, abi: openerAbi, functionName: "accountOf", args: [addresses.sampleProcessor, 1n], blockNumber: block })));
  result.reads.push(await safe("containerOpener.isOpened(sample,1)", () => client.readContract({ address: addresses.containerOpener, abi: openerAbi, functionName: "isOpened", args: [addresses.sampleProcessor, 1n], blockNumber: block })));

  const pathCount = await safe("siteRegistry.pathCount(sampleContainer)", () => client.readContract({ address: addresses.siteRegistry, abi: registryAbi, functionName: "pathCount", args: [addresses.sampleContainer], blockNumber: block }));
  result.reads.push(pathCount);
  result.reads.push(await safe("siteRegistry.fallbackPath(sampleContainer)", () => client.readContract({ address: addresses.siteRegistry, abi: registryAbi, functionName: "fallbackPath", args: [addresses.sampleContainer], blockNumber: block })));

  if (pathCount.status === "ok") {
    const count = Number(pathCount.value);
    const paths = count > 0
      ? await client.readContract({ address: addresses.siteRegistry, abi: registryAbi, functionName: "pathsRange", args: [addresses.sampleContainer, 0n, BigInt(Math.min(count, 20))], blockNumber: block })
      : [];
    result.reads.push({ label: "siteRegistry.pathsRange(sampleContainer)", status: "ok", value: paths });

    for (const path of paths.slice(0, 3)) {
      const info = await safe(`siteRegistry.fileInfo(${path})`, () => client.readContract({ address: addresses.siteRegistry, abi: registryAbi, functionName: "fileInfo", args: [addresses.sampleContainer, path], blockNumber: block }));
      if (info.status !== "ok") {
        result.reads.push(info);
        continue;
      }
      const [size, contentType, sha256, updatedAt, chunkCount] = info.value;
      result.reads.push({ label: info.label, status: "ok", value: { size: size.toString(), contentType, sha256, updatedAt: updatedAt.toString(), chunkCount: chunkCount.toString() } });
      if (size <= 96_000n && chunkCount > 0n) {
        const bytes = await client.readContract({ address: addresses.siteRegistry, abi: registryAbi, functionName: "read", args: [addresses.sampleContainer, path], blockNumber: block });
        const sha256Actual = createHash("sha256").update(bytes).digest("hex");
        result.reads.push({ label: `siteRegistry.read(${path})`, status: "ok", value: { byteLength: bytes.length, keccak256: keccak256(bytes), sha256Actual, sha256MatchesDeclared: `0x${sha256Actual}`.toLowerCase() === sha256.toLowerCase() } });
      }
    }
  }

  console.log(JSON.stringify(result, (_, value) => typeof value === "bigint" ? value.toString() : value, 2));
}

main().catch((error) => {
  console.error(error?.stack ?? error);
  process.exitCode = 1;
});
