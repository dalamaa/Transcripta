import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const relayDirectory = () => process.env.VERIFIGATE_RELAY_DIR ?? join(process.cwd(), ".local-relay");
const relayEndpoints = () => (process.env.VERIFIGATE_RELAY_ENDPOINTS ?? "").split(",").map((value) => value.trim().replace(/\/$/, "")).filter(Boolean);
const MAX_RELAY_REQUEST_BYTES = 2_500_000;
const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT = 60;
const requestBuckets = new Map<string, { startedAt: number; count: number }>();

function safeReference(value: string) {
  return value.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 160);
}

async function replicaRequest(endpoint: string, path: string, init?: RequestInit) {
  return fetch(`${endpoint}${path}`, { ...init, cache: "no-store" });
}

async function recordAccessEvent(
  reference: string,
  event: "verified" | "downloaded",
) {
  const directory = join(relayDirectory(), "access-events");
  await mkdir(directory, { recursive: true });
  const path = join(directory, `${reference}.json`);
  let events: Array<{ event: string; occurredAt: string }> = [];
  try {
    events = JSON.parse(await readFile(path, "utf8")) as typeof events;
  } catch {
    // First access event for this reference.
  }
  events.push({ event, occurredAt: new Date().toISOString() });
  const temporary = `${path}.tmp`;
  await writeFile(temporary, JSON.stringify(events.slice(-50)), {
    encoding: "utf8",
    mode: 0o600,
  });
  await rename(temporary, path);
}

function requestKey(request: Request) {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown-client";
}

function allowRequest(request: Request) {
  const now = Date.now();
  const key = requestKey(request);
  const current = requestBuckets.get(key);
  if (!current || now - current.startedAt >= RATE_WINDOW_MS) {
    requestBuckets.set(key, { startedAt: now, count: 1 });
    return true;
  }
  if (current.count >= RATE_LIMIT) return false;
  current.count += 1;
  return true;
}

function bodyTooLarge(request: Request, body?: unknown) {
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_RELAY_REQUEST_BYTES) return true;
  return body !== undefined && new TextEncoder().encode(JSON.stringify(body)).byteLength > MAX_RELAY_REQUEST_BYTES;
}

export async function POST(request: Request) {
  // Public encrypted objects are inspection-only in the submission release.
  // This also closes the former unauthenticated tamper and restore actions.
  if (process.env.NODE_ENV === "production") return NextResponse.json({ error: "Public relay mutations are disabled." }, { status: 403 });
  if (!allowRequest(request)) return NextResponse.json({ error: "Relay request rate limit exceeded." }, { status: 429 });
  if (bodyTooLarge(request)) return NextResponse.json({ error: "Encrypted relay payload exceeds the 2.5 MB limit." }, { status: 413 });
  const body = (await request.json()) as { action?: string; event?: string; reference?: string; payload?: Record<string, unknown> };
  if (bodyTooLarge(request, body)) return NextResponse.json({ error: "Encrypted relay payload exceeds the 2.5 MB limit." }, { status: 413 });
  const reference = safeReference(String(body.reference ?? ""));
  if (!reference) return NextResponse.json({ error: "A delivery reference is required." }, { status: 400 });
  if (body.action === "access") {
    const event = body.event;
    if (event !== "verified" && event !== "downloaded") return NextResponse.json({ error: "A valid recipient access event is required." }, { status: 400 });
    await recordAccessEvent(reference, event);
    return NextResponse.json({ recorded: true, reference, event, storage: "local-audit" });
  }
  const directory = relayDirectory();
  await mkdir(directory, { recursive: true });
  const file = join(directory, `${reference}.json`);

  if (body.action === "tamper") {
    const endpoints = relayEndpoints();
    if (endpoints.length) {
      const results = await Promise.allSettled(endpoints.map((endpoint) => replicaRequest(endpoint, `/objects/${encodeURIComponent(reference)}/tamper`, { method: "POST" })));
      if (results.some((result) => result.status === "fulfilled" && result.value.ok)) return NextResponse.json({ tampered: true, reference, storage: "replicated-local" });
    }
    try {
      const stored = JSON.parse(await readFile(file, "utf8")) as Record<string, unknown>;
      stored.documentHash = `0x${"00".repeat(32)}`;
      await writeFile(file, JSON.stringify(stored), "utf8");
      return NextResponse.json({ tampered: true, reference });
    } catch {
      return NextResponse.json({ error: "The local relay object was not found." }, { status: 404 });
    }
  }

  if (body.action === "restore") {
    if (!body.payload) return NextResponse.json({ error: "Encrypted relay payload is required." }, { status: 400 });
    const endpoints = relayEndpoints();
    if (endpoints.length) {
      const results = await Promise.allSettled(endpoints.map((endpoint) => replicaRequest(endpoint, `/objects/${encodeURIComponent(reference)}`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ payload: body.payload }) })));
      if (results.some((result) => result.status === "fulfilled" && result.value.ok)) return NextResponse.json({ restored: true, reference, storage: "replicated-local", replicas: results.filter((result) => result.status === "fulfilled" && result.value.ok).length });
    }
    await writeFile(file, JSON.stringify(body.payload), "utf8");
    return NextResponse.json({ restored: true, reference, storage: "local-disk", encryptedOnly: true });
  }

  if (!body.payload) return NextResponse.json({ error: "Encrypted relay payload is required." }, { status: 400 });
  const endpoints = relayEndpoints();
  if (endpoints.length) {
    const results = await Promise.allSettled(endpoints.map((endpoint) => replicaRequest(endpoint, "/objects", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ reference, payload: body.payload }) })));
    const accepted = results.filter((result) => result.status === "fulfilled" && result.value.ok).length;
    if (accepted > 0) return NextResponse.json({ accepted: true, reference, storage: "replicated-local", replicas: accepted, encryptedOnly: true });
    return NextResponse.json({ error: "No encrypted storage replica accepted the payload." }, { status: 503 });
  }
  try {
    await readFile(file, "utf8");
    return NextResponse.json({ error: "An encrypted relay object already exists for this reference." }, { status: 409 });
  } catch {
    // First write for this authorization reference.
  }
  await writeFile(file, JSON.stringify(body.payload), "utf8");
  return NextResponse.json({ accepted: true, reference, storage: "local-disk", encryptedOnly: true });
}

export async function GET(request: Request) {
  if (!allowRequest(request)) return NextResponse.json({ error: "Relay request rate limit exceeded." }, { status: 429 });
  const params = new URL(request.url).searchParams;
  if (params.get("health") === "1") {
    const endpoints = relayEndpoints();
    const replicas = await Promise.all(endpoints.map(async (endpoint) => {
      try {
        const response = await replicaRequest(endpoint, "/objects/__transcripta_health_probe__");
        return { endpoint, available: response.status === 404 || response.ok };
      } catch {
        return { endpoint, available: false };
      }
    }));
    return NextResponse.json({ service: "encrypted-local-relay", available: replicas.some((item) => item.available) || (process.env.NODE_ENV !== "production" && endpoints.length === 0), replicas: process.env.NODE_ENV === "production" ? replicas.map((item, index) => ({ replica: index + 1, available: item.available })) : replicas, encryptedOnly: true });
  }
  const reference = safeReference(params.get("reference") ?? "");
  if (!reference) return NextResponse.json({ error: "A delivery reference is required." }, { status: 400 });
  const endpoints = relayEndpoints();
  for (const endpoint of endpoints) {
    try {
      const response = await replicaRequest(endpoint, `/objects/${encodeURIComponent(reference)}`);
      if (response.ok) {
        const body = await response.json() as { payload?: Record<string, unknown> };
        if (body.payload) return NextResponse.json({ payload: body.payload, reference, storage: "replicated-local", ...(process.env.NODE_ENV === "production" ? {} : { source: endpoint }), encryptedOnly: true });
      }
    } catch {
      // A stopped replica is expected; continue to the next independent node.
    }
  }
  try {
    const payload = JSON.parse(await readFile(join(relayDirectory(), `${reference}.json`), "utf8"));
    return NextResponse.json({ payload, reference, storage: "local-disk", encryptedOnly: true });
  } catch {
    return NextResponse.json({ error: "No encrypted document was found for this delivery reference." }, { status: 404 });
  }
}
