import WebSocket from "ws";

const port = process.env.TRANSCRIPTA_CDP_PORT ?? "9333";
const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
const target = targets.find((item) => item.type === "page");
if (!target) throw new Error("No page target.");
const socket = new WebSocket(target.webSocketDebuggerUrl);
let id = 1;
const pending = new Map();
socket.on("message", (message) => {
  const value = JSON.parse(message.toString());
  const item = pending.get(value.id);
  if (!item) return;
  pending.delete(value.id);
  value.error ? item.reject(new Error(value.error.message)) : item.resolve(value.result);
});
await new Promise((resolve, reject) => { socket.once("open", resolve); socket.once("error", reject); });
const command = (method, params = {}) => new Promise((resolve, reject) => { const requestId = id++; pending.set(requestId, { resolve, reject }); socket.send(JSON.stringify({ id: requestId, method, params })); });
const result = await command("Runtime.evaluate", { expression: "document.body.innerText", returnByValue: true });
console.log(result.result?.value ?? "");
socket.close();
