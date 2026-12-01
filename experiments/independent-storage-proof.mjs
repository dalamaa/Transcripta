import WebSocket from "ws";

const app = process.env.VERIFIGATE_APP_URL ?? "http://127.0.0.1:3000";
const universityUrl = process.env.VERIFIGATE_UNIVERSITY_URL ?? "http://127.0.0.1:3010";
const reference = process.env.VERIFIGATE_REFERENCE;
const universityPid = Number(process.env.VERIFIGATE_UNIVERSITY_PID);
const cdpPort = Number(process.env.VERIFIGATE_CDP_PORT ?? 9222);
if (!reference || !universityPid) throw new Error("VERIFIGATE_REFERENCE and VERIFIGATE_UNIVERSITY_PID are required");

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const before = await fetch(`${universityUrl}/health`);
process.kill(universityPid, "SIGTERM");
await sleep(500);
let stopped = false;
try { await fetch(`${universityUrl}/health`); } catch { stopped = true; }
const relay = await fetch(`${app}/api/relay?reference=${encodeURIComponent(reference)}`);

const targets = await (await fetch(`http://127.0.0.1:${cdpPort}/json/list`)).json();
const target = targets.find((item) => item.type === "page") ?? targets[0];
const socket = new WebSocket(target.webSocketDebuggerUrl);
let nextId = 1;
const pending = new Map();
socket.on("message", (message) => {
  const value = JSON.parse(message.toString());
  const request = pending.get(value.id);
  if (!request) return;
  pending.delete(value.id);
  value.error ? request.reject(new Error(value.error.message)) : request.resolve(value.result);
});
const command = (method, params = {}) => new Promise((resolve, reject) => { const id = nextId++; pending.set(id, { resolve, reject }); socket.send(JSON.stringify({ id, method, params })); });
await new Promise((resolve, reject) => { socket.once("open", resolve); socket.once("error", reject); });
await command("Runtime.enable");
const evaluate = async (fn, ...args) => {
  const result = await command("Runtime.evaluate", { expression: `(${fn.toString()})(...${JSON.stringify(args)})`, awaitPromise: true, returnByValue: true });
  return result.result?.value;
};
await command("Page.navigate", { url: `${app}/verify?reference=${encodeURIComponent(reference)}` });
await sleep(1800);
await evaluate(() => [...document.querySelectorAll("button")].find((button) => button.textContent?.includes("Verify and retrieve"))?.click());
let body = "";
for (let attempt = 0; attempt < 40; attempt += 1) {
  body = await evaluate(() => document.body.innerText);
  if (body.includes("Integrity and authorization checks passed")) break;
  await sleep(250);
}
console.log(JSON.stringify({
  universityHealthBefore: before.status,
  universityProcessStopped: stopped,
  relayStatusAfterUniversityStop: relay.status,
  recipientVerificationAfterStop: body.includes("Integrity and authorization checks passed"),
  dependencyBoundary: { stopped: "local-university-record-service:3010", stillRunning: ["Next encrypted relay:3000", "Anvil CredentialVault:8545"] },
}, null, 2));
socket.close();
