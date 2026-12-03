import { mkdir, writeFile } from "node:fs/promises";
import WebSocket from "ws";

const APP = process.env.VERIFIGATE_APP_URL ?? "http://127.0.0.1:3100";
const OUT = process.env.TRANSCRIPTA_PRESENTATION_CAPTURE_DIR ?? "/private/tmp/transcripta-phase2-capture";
const FRAME_DIR = `${OUT}/frames`;
const CHECKPOINTS = [0, 20, 30, 52, 76, 94];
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
    await this.command("Emulation.setDeviceMetricsOverride", { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
  }
  command(method, params = {}) { const id = this.nextId++; return new Promise((resolve, reject) => { this.pending.set(id, { resolve, reject }); this.socket.send(JSON.stringify({ id, method, params })); }); }
  async evaluate(fn, ...args) { const result = await this.command("Runtime.evaluate", { expression: `(${fn.toString()})(...${JSON.stringify(args)})`, awaitPromise: true, returnByValue: true }); if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text ?? "Browser evaluation failed"); return result.result?.value; }
  async navigate(url) { await this.command("Page.navigate", { url }); await sleep(2200); }
  async setTime(value) {
    await this.evaluate((seconds) => {
      const input = document.querySelector(".timeline-label input");
      if (!input) throw new Error("Presentation timeline is unavailable.");
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
      setter?.call(input, String(seconds));
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
    }, value);
    await this.evaluate(() => Promise.all(
      [...document.querySelectorAll(".problem-photo")].map((image) =>
        image.complete
          ? true
          : new Promise((resolve) => {
              image.addEventListener("load", resolve, { once: true });
              image.addEventListener("error", resolve, { once: true });
              setTimeout(resolve, 3000);
            }),
      ),
    ));
    await sleep(800);
  }
  async click(selector) { await this.evaluate((query) => { const node = document.querySelector(query); if (!node) throw new Error(`Could not find ${query}`); node.click(); }, selector); }
  async keySpace() { await this.evaluate(() => document.dispatchEvent(new KeyboardEvent("keydown", { key: " ", code: "Space", bubbles: true, cancelable: true }))); }
  async screenshot(path, format = "png") { const shot = await this.command("Page.captureScreenshot", format === "jpeg" ? { format, quality: 88 } : { format }); await writeFile(path, Buffer.from(shot.data, "base64")); }
}

await mkdir(OUT, { recursive: true });
await mkdir(FRAME_DIR, { recursive: true });
const page = new Page();
await page.connect();
await page.navigate(`${APP}/demo/presentation`);

for (const time of CHECKPOINTS) {
  await page.setTime(time);
  await page.screenshot(`${OUT}/checkpoint-${String(time).padStart(3, "0")}.png`);
}

await page.navigate(`${APP}/demo/presentation`);
await page.click(".control-text-button");
await page.keySpace();
for (let frame = 0; frame <= 470; frame += 1) {
  await page.screenshot(`${FRAME_DIR}/frame-${String(frame).padStart(5, "0")}.jpg`, "jpeg");
  await sleep(200);
}
console.log(JSON.stringify({ checkpoints: CHECKPOINTS.map((time) => `checkpoint-${String(time).padStart(3, "0")}.png`), frameCount: 471, frameRate: 5, durationSeconds: 94, output: OUT }, null, 2));
page.socket.close();
