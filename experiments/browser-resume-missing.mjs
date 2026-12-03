import { mkdir, writeFile } from "node:fs/promises";
import WebSocket from "ws";

const APP = process.env.VERIFIGATE_APP_URL ?? "http://127.0.0.1:3100";
const SCREEN_DIR = process.env.VERIFIGATE_SCREEN_DIR ?? "/private/tmp/transcripta-phase2-browser";
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const targets = await (await fetch("http://127.0.0.1:9222/json/list")).json();
const target = targets.find((item) => item.type === "page");
if (!target) throw new Error("No temporary Chrome page is available.");

class Page {
  constructor() { this.socket = new WebSocket(target.webSocketDebuggerUrl); this.nextId = 1; this.pending = new Map(); }
  async connect() {
    await new Promise((resolve, reject) => { this.socket.once("open", resolve); this.socket.once("error", reject); });
    this.socket.on("message", (message) => { const value = JSON.parse(message.toString()); const pending = this.pending.get(value.id); if (!pending) return; this.pending.delete(value.id); value.error ? pending.reject(new Error(value.error.message)) : pending.resolve(value.result); });
    await this.command("Page.enable");
    await this.command("Runtime.enable");
  }
  command(method, params = {}) { const id = this.nextId++; return new Promise((resolve, reject) => { this.pending.set(id, { resolve, reject }); this.socket.send(JSON.stringify({ id, method, params })); }); }
  async evaluate(fn, ...args) {
    const result = await this.command("Runtime.evaluate", { expression: `(${fn.toString()})(...${JSON.stringify(args)})`, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text ?? "Browser evaluation failed");
    return result.result?.value;
  }
  async navigate(url) { await this.command("Page.navigate", { url }); await sleep(1800); }
  async body() { return this.evaluate(() => document.body.innerText); }
  async waitFor(text, timeout = 30000) { const start = Date.now(); while (Date.now() - start < timeout) { if ((await this.body()).includes(text)) return; await sleep(250); } throw new Error(`Timed out waiting for ${text}`); }
  async click(needle) { return this.evaluate((label) => { const node = [...document.querySelectorAll("button")].find((item) => item.textContent?.trim().includes(label)); if (!node) throw new Error(`Could not find button ${label}`); node.scrollIntoView({ block: "center" }); node.click(); }, needle); }
  async setInput(selector, value) { await this.evaluate((query) => { const node = document.querySelector(query); if (!node) throw new Error(`Could not find ${query}`); node.focus(); node.select?.(); }, selector); await this.command("Input.insertText", { text: value }); }
  async storage(key) { return this.evaluate((storageKey) => JSON.parse(localStorage.getItem(storageKey) ?? "[]"), key); }
  async screenshot(file) { const shot = await this.command("Page.captureScreenshot", { format: "png" }); await mkdir(SCREEN_DIR, { recursive: true }); await writeFile(file, Buffer.from(shot.data, "base64")); }
}

const page = new Page();
await page.connect();
const pending = (await page.storage("transcripta.transcript-requests.v1")).find((item) => item.status === "action_required" && item.issue === "academic_record_not_found");
if (!pending) throw new Error("No live missing-record request is available.");

await page.navigate(`${APP}/demo?workspace=institution&section=attention&issue=academic_record_not_found&request=${pending.requestId}`);
await page.waitFor("Academic record not found");
await page.screenshot(`${SCREEN_DIR}/phase2-scenario-b-attention.png`);

await page.navigate(`${APP}/demo?workspace=institution&section=records`);
await page.waitFor("Academic records");
await page.click("Register record");
await sleep(500);
const record = pending;
await page.setInput('input[placeholder="Amara Okafor"]', record.studentName);
await page.setInput('input[placeholder="CFU-2022-0147"]', record.matriculationNumber);
await page.setInput('input[placeholder="Faculty of Computing"]', "Faculty of Computing");
await page.setInput('input[placeholder="Computer Science"]', "Computer Science");
await page.setInput('input[placeholder="BSc Computer Science"]', record.programme);
await page.setInput('input[placeholder="2022"]', "2022");
await page.setInput('input[placeholder="2026"]', record.graduationYear);
await page.setInput('input[aria-label="Course 1 code"]', "CSC490");
await page.setInput('input[aria-label="Course 1 title"]', "Applied Systems");
await page.setInput('input[aria-label="Course 1 session"]', "2025/2026");
await page.click("Register academic record");
await page.waitFor("Record registered.");
await page.navigate(`${APP}/demo?workspace=institution&section=records&record=${record.matriculationNumber}`);
await page.waitFor("Certify record");
await page.click("Certify record");
await page.waitFor("Existing academic record certified.");

const started = Date.now();
let resumed;
while (Date.now() - started < 30000) {
  resumed = (await page.storage("transcripta.transcript-requests.v1")).find((item) => item.requestId.toLowerCase() === pending.requestId.toLowerCase());
  if (resumed?.status === "delivered") break;
  await sleep(500);
}
if (!resumed || resumed.status !== "delivered" || !resumed.authorizationId) throw new Error("The original paid request did not resume after certification.");
await page.navigate(`${APP}/verify?reference=${resumed.authorizationId}`);
await page.click("Verify transcript");
await page.waitFor("Transcript verified");
console.log(JSON.stringify({
  success: true,
  requestId: pending.requestId,
  paymentStatus: resumed.paymentStatus,
  status: resumed.status,
  authorizationId: resumed.authorizationId,
  screenshots: ["phase2-scenario-b-attention.png"],
}, null, 2));
page.socket.close();
