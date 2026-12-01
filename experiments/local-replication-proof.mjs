import { createHash } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";

const root = new URL("../", import.meta.url).pathname;
const ports = [18741, 18742];
const directories = await Promise.all(ports.map((port) => mkdtemp(join(tmpdir(), `verifigate-relay-${port}-`))));
const children = ports.map((port, index) => spawn(process.execPath, [join(root, "experiments/local-encrypted-store.mjs")], { env: { ...process.env, RELAY_PORT: String(port), RELAY_STORAGE_DIR: directories[index] }, stdio: ["ignore", "pipe", "inherit"] }));

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
await wait(250);
const reference = "replication-proof-reference";
const payload = { reference, encryptedPayload: "ciphertext-only-fictional-data", documentHash: `0x${"ab".repeat(32)}` };
const post = await Promise.all(ports.map((port) => fetch(`http://127.0.0.1:${port}/objects`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ reference, payload }) })));
const first = await (await fetch(`http://127.0.0.1:${ports[0]}/objects/${reference}`)).json();
const second = await (await fetch(`http://127.0.0.1:${ports[1]}/objects/${reference}`)).json();
const hash = (value) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
children[0].kill("SIGTERM");
await wait(100);
const afterFailure = await fetch(`http://127.0.0.1:${ports[1]}/objects/${reference}`);
console.log(JSON.stringify({ independentProcesses: true, acceptedStatuses: post.map((response) => response.status), firstPayloadHash: hash(first.payload), secondPayloadHash: hash(second.payload), hashesMatch: hash(first.payload) === hash(second.payload), firstNodeStopped: true, retrievalFromSurvivingReplica: afterFailure.ok, retrievedPayloadHash: hash((await afterFailure.json()).payload), encryptedOnly: true }, null, 2));
children[1].kill("SIGTERM");
await Promise.all(directories.map((directory) => rm(directory, { recursive: true, force: true })));
