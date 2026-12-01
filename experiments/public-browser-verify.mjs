import WebSocket from "ws";

const app = process.env.TRANSCRIPTA_APP_URL ?? "https://transcripta.penipex.com";
const port = process.env.TRANSCRIPTA_CDP_PORT ?? "9333";
const reference = process.env.TRANSCRIPTA_AUTHORIZATION_ID;
if (!reference) throw new Error("TRANSCRIPTA_AUTHORIZATION_ID is required.");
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
const evaluate = async (fn, ...args) => {
  const result = await command("Runtime.evaluate", { expression: `(${fn.toString()})(...${JSON.stringify(args)})`, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.text ?? "Browser evaluation failed.");
  return result.result?.value;
};
const navigate = async (url) => { await command("Page.enable"); await command("Page.navigate", { url }); await new Promise((resolve) => setTimeout(resolve, 3200)); };
const verify = async () => {
  await evaluate(() => { const button = [...document.querySelectorAll("button")].find((node) => node.textContent?.includes("Verify and retrieve")); if (!button) throw new Error("Verification button not found."); button.click(); });
  const started = Date.now();
  while (Date.now() - started < 20000) {
    const body = await evaluate(() => document.body.innerText);
    if (body.includes("Integrity and authorization checks passed") || body.includes("VERIFICATION FAILED")) return body;
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  throw new Error("Timed out waiting for verification result.");
};
await navigate(`${app}/verify?reference=${encodeURIComponent(reference)}`);
const normalBody = await verify();
const normalPassed = normalBody.includes("Integrity and authorization checks passed");
await evaluate(() => localStorage.setItem("verifigate.universityServiceAvailable", "false"));
await navigate(`${app}/verify?reference=${encodeURIComponent(reference)}`);
const outageBody = await verify();
const outagePassed = outageBody.includes("Integrity and authorization checks passed") && outageBody.includes("University service unavailable");
await evaluate(() => localStorage.setItem("verifigate.universityServiceAvailable", "true"));
console.log(JSON.stringify({ normalPassed, outagePassed, keyInUrl: new URL(`${app}/verify?reference=${reference}`).searchParams.has("key"), normalResult: normalBody.includes("Integrity and authorization checks passed") ? "passed" : normalBody.slice(-1200), outageResult: outageBody.includes("Integrity and authorization checks passed") ? "passed" : outageBody.slice(-1200) }, null, 2));
socket.close();
