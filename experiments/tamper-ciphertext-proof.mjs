import WebSocket from "ws";

const app = process.env.VERIFIGATE_APP_URL ?? "http://127.0.0.1:3000";
const reference = process.env.VERIFIGATE_REFERENCE;
const cdpPort = Number(process.env.VERIFIGATE_CDP_PORT ?? 9222);
if (!reference) throw new Error("VERIFIGATE_REFERENCE is required");

const get = await fetch(`${app}/api/relay?reference=${encodeURIComponent(reference)}`);
const originalBody = await get.json();
if (!get.ok || !originalBody.payload?.secureDocument?.encryptedPayload) throw new Error("The relay object does not contain an encrypted payload.");
const original = originalBody.payload;
const tampered = JSON.parse(JSON.stringify(original));
const ciphertext = String(tampered.secureDocument.encryptedPayload);
tampered.secureDocument.encryptedPayload = `${ciphertext[0] === "A" ? "B" : "A"}${ciphertext.slice(1)}`;
const write = await fetch(`${app}/api/relay`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "restore", reference, payload: tampered }) });
if (!write.ok) throw new Error(`Could not install tampered local object: ${write.status}`);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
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
const command = (method, params = {}) => new Promise((resolve, reject) => {
  const id = nextId++;
  pending.set(id, { resolve, reject });
  socket.send(JSON.stringify({ id, method, params }));
});
await new Promise((resolve, reject) => { socket.once("open", resolve); socket.once("error", reject); });
await command("Page.enable");
await command("Runtime.enable");
const evaluate = async (fn) => {
  const result = await command("Runtime.evaluate", { expression: `(${fn.toString()})()`, awaitPromise: true, returnByValue: true });
  return result.result?.value;
};
await command("Page.navigate", { url: `${app}/verify?reference=${encodeURIComponent(reference)}` });
await sleep(1800);
await evaluate(() => [...document.querySelectorAll("button")].find((button) => button.textContent?.includes("Verify and retrieve"))?.click());
let body = "";
for (let attempt = 0; attempt < 40; attempt += 1) {
  body = await evaluate(() => document.body.innerText);
  if (body.includes("VERIFICATION FAILED")) break;
  await sleep(250);
}
socket.close();

const restore = await fetch(`${app}/api/relay`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "restore", reference, payload: original }) });
console.log(JSON.stringify({
  reference,
  ciphertextChanged: true,
  authenticatedDecryptionRejected: body.includes("VERIFICATION FAILED") && body.includes("transcript was not verified"),
  restoredOriginalObject: restore.ok,
}, null, 2));
