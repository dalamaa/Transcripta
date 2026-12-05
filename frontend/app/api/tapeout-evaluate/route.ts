import { NextResponse } from "next/server";
import { decodeFunctionResult, encodeFunctionData, parseAbi } from "viem";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const RPC = process.env.TAPEOUT_READONLY_RPC_URL ?? "https://xlayerrpc.okx.com";
const PROCESSOR = "0x69F663931209096037474d7C20402232E5C762cA";
const CIRCUIT_ID = 47n;
const abi = parseAbi(["function eval(uint256 circuitId, bytes inputs) view returns (bytes outputs)"]);
const inFlight = new Set<string>();
const buckets = new Map<string, { starts: number; count: number }>();
let globalBucket = { starts: 0, count: 0 };

function clientKey(request: Request) {
  const address = request.headers.get("x-real-ip") ?? "";
  return /^[0-9a-f:.]{1,45}$/i.test(address) ? address : "unknown-client";
}

async function evalBit(input: number) {
  const data = encodeFunctionData({ abi, functionName: "eval", args: [CIRCUIT_ID, `0x${input.toString(16).padStart(2, "0")}`] });
  const response = await fetch(RPC, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_call", params: [{ to: PROCESSOR, data }, "latest"] }),
    cache: "no-store",
    signal: AbortSignal.timeout(6_000),
  });
  if (!response.ok) throw new Error("RPC unavailable");
  const body = await response.json() as { result?: `0x${string}`; error?: unknown };
  if (body.error || !body.result) throw new Error("RPC call failed");
  const output = decodeFunctionResult({ abi, functionName: "eval", data: body.result });
  if (output !== "0x00" && output !== "0x01") throw new Error("Unexpected processor output");
  return output === "0x01" ? 1 : 0;
}

export async function GET(request: Request) {
  const input = new URL(request.url).searchParams.get("input") ?? "";
  if (!/^0x0[0-9a-f]$/i.test(input)) return NextResponse.json({ error: "Choose four valid delivery conditions." }, { status: 400 });
  const key = clientKey(request);
  const now = Date.now();
  const current = buckets.get(key);
  const bucket = !current || now - current.starts >= 60_000 ? { starts: now, count: 0 } : current;
  if (now - globalBucket.starts >= 60_000) globalBucket = { starts: now, count: 0 };
  if (bucket.count >= 24 || globalBucket.count >= 120 || inFlight.has(key) || inFlight.size >= 8) return NextResponse.json({ error: "A live evaluation is already running or the short-term limit was reached." }, { status: 429 });
  if (!current && buckets.size >= 1024) buckets.delete(buckets.keys().next().value!);
  bucket.count += 1;
  globalBucket.count += 1;
  buckets.set(key, bucket);
  inFlight.add(key);
  try {
    const packed = Number.parseInt(input.slice(2), 16);
    const [firstPair, secondPair] = await Promise.all([evalBit(packed & 0x03), evalBit((packed >> 2) & 0x03)]);
    const combined = await evalBit(firstPair | (secondPair << 1));
    return NextResponse.json({ network: "X Layer mainnet", processor: PROCESSOR, circuitId: 47, input: input.toLowerCase(), outputs: { firstPair, secondPair, combined }, allowed: combined === 1, execution: "read-only eth_call", transactionHash: null, networkFee: "0" }, { headers: { "cache-control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Live TapeOut evaluation is unavailable. No result was substituted." }, { status: 503, headers: { "cache-control": "no-store" } });
  } finally {
    inFlight.delete(key);
  }
}
