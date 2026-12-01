import WebSocket from "ws";

const app = process.env.VERIFIGATE_APP_URL ?? "http://127.0.0.1:3000";
const reference = process.env.VERIFIGATE_REFERENCE;
const cdpPort = Number(process.env.VERIFIGATE_CDP_PORT ?? 9223);
if (!reference) throw new Error("VERIFIGATE_REFERENCE is required");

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
const evaluate = async (fn, ...args) => {
  const result = await command("Runtime.evaluate", { expression: `(${fn.toString()})(...${JSON.stringify(args)})`, awaitPromise: true, returnByValue: true });
  return result.result?.value;
};
await command("Page.navigate", { url: `${app}/verify?reference=${encodeURIComponent(reference)}` });
await sleep(1800);
await evaluate(() => document.querySelector("button")?.click());
let body = "";
for (let attempt = 0; attempt < 40; attempt += 1) {
  body = await evaluate(() => document.body.innerText);
  if (body.includes("VERIFICATION FAILED")) break;
  await sleep(250);
}
console.log(JSON.stringify({
  reference,
  url: `${app}/verify?reference=${encodeURIComponent(reference)}`,
  queryContainsKey: false,
  wrongRecipientRejected: body.includes("VERIFICATION FAILED") && body.includes("does not hold the key"),
  failureBody: body.slice(-1200),
  visibleResult: body.includes("VERIFICATION FAILED") ? "VERIFICATION FAILED" : "unexpected verifier state",
}, null, 2));
socket.close();
