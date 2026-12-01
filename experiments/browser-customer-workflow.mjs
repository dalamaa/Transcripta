import { mkdir, writeFile } from "node:fs/promises";
import http from "node:http";
import WebSocket from "ws";

const APP = process.env.VERIFIGATE_APP_URL ?? "http://127.0.0.1:3000";
const SCREEN_DIR = process.env.VERIFIGATE_SCREEN_DIR ?? "/private/tmp/verifigate-screens";

function sleep(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }
async function browserTarget() {
  const response = await fetch("http://127.0.0.1:9222/json/list");
  const targets = await response.json();
  return targets[0];
}

class BrowserPage {
  constructor(target) { this.socket = new WebSocket(target.webSocketDebuggerUrl); this.nextId = 1; this.pending = new Map(); }
  async connect() { await new Promise((resolve, reject) => { this.socket.once("open", resolve); this.socket.once("error", reject); }); this.socket.on("message", (message) => { const value = JSON.parse(message.toString()); const pending = this.pending.get(value.id); if (pending) { this.pending.delete(value.id); value.error ? pending.reject(new Error(value.error.message)) : pending.resolve(value.result); } }); await this.command("Page.enable"); await this.command("Runtime.enable"); }
  command(method, params = {}) { const id = this.nextId++; return new Promise((resolve, reject) => { this.pending.set(id, { resolve, reject }); this.socket.send(JSON.stringify({ id, method, params })); }); }
  async evaluate(fn, ...args) { const expression = `(${fn.toString()})(...${JSON.stringify(args)})`; const result = await this.command("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }); return result.result?.value; }
  async navigate(url) { await this.command("Page.navigate", { url }); await sleep(2400); }
  async body() { return this.evaluate(() => document.body.innerText); }
  async click(text, selector = "button") { return this.evaluate((label, tag) => { const node = [...document.querySelectorAll(tag)].find((item) => item.textContent?.trim().includes(label)); if (!node) throw new Error(`Could not find ${label}`); node.scrollIntoView({ block: "center" }); node.click(); return true; }, text, selector); }
  async setInput(selector, value) { await this.evaluate((query) => { const node = document.querySelector(query); if (!node) throw new Error(`Could not find ${query}`); node.focus(); node.select?.(); }, selector); await this.command("Input.insertText", { text: value }); }
  async setSelect(selector, value) { return this.evaluate((query, nextValue) => { const node = document.querySelector(query); if (!node) throw new Error(`Could not find ${query}`); const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")?.set; setter?.call(node, nextValue); node.dispatchEvent(new Event("change", { bubbles: true })); return true; }, selector, value); }
  async href(selector) { return this.evaluate((query) => document.querySelector(query)?.getAttribute("href"), selector); }
  async waitFor(text, timeout = 12000) { const started = Date.now(); while (Date.now() - started < timeout) { if ((await this.body()).includes(text)) return true; await sleep(250); } throw new Error(`Timed out waiting for ${text}`); }
  async screenshot(file) { const shot = await this.command("Page.captureScreenshot", { format: "png" }); await mkdir(SCREEN_DIR, { recursive: true }); await writeFile(file, Buffer.from(shot.data, "base64")); }
}

async function main() {
  const page = new BrowserPage(await browserTarget());
  await page.connect();
  const result = { app: APP, steps: [], errors: [] };
  try {
    await page.evaluate(() => { localStorage.clear(); indexedDB.deleteDatabase("verifigate.recipient-identity.v1"); });
    await page.navigate(`${APP}/portal?workspace=institution&section=students`);
    await page.evaluate(() => localStorage.setItem("verifigate.universityServiceAvailable", "true"));
    await page.navigate(`${APP}/portal?workspace=institution&section=students`);
    await page.click("Issue transcript");
    await page.setInput('input[placeholder="Jordan Sample"]', "Jordan Demo");
    await page.setInput('input[placeholder="NBU-2026-0108"]', "NBU-2026-0111");
    await page.setInput('input[placeholder="Faculty of Computing"]', "Faculty of Engineering");
    await page.setInput('input[placeholder="Computer Science"]', "Software Engineering");
    await page.setInput('input[placeholder="BSc Computer Science"]', "BSc Software Engineering");
    await page.setInput('input[placeholder="2022"]', "2022");
    await page.setInput('input[placeholder="2026"]', "2026");
    await page.setInput('input[aria-label="Course 1 code"]', "SWE401");
    await page.setInput('input[aria-label="Course 1 title"]', "Secure Systems");
    await page.setInput('input[aria-label="Course 1 session"]', "2025/2026");
    await page.setInput('input[aria-label="Course 1 grade"]', "Z");
    await page.click("Issue transcript");
    await page.waitFor("not valid for this institution");
    result.steps.push({ name: "invalid academic data rejected", passed: true });
    await page.navigate(`${APP}/portal?workspace=institution&section=students`);
    await page.click("Issue transcript");
    await page.setInput('input[placeholder="Jordan Sample"]', "Jordan Demo");
    await page.setInput('input[placeholder="NBU-2026-0108"]', "NBU-2026-0111");
    await page.setInput('input[placeholder="Faculty of Computing"]', "Faculty of Engineering");
    await page.setInput('input[placeholder="Computer Science"]', "Software Engineering");
    await page.setInput('input[placeholder="BSc Computer Science"]', "BSc Software Engineering");
    await page.setInput('input[placeholder="2022"]', "2022");
    await page.setInput('input[placeholder="2026"]', "2026");
    await page.setInput('input[aria-label="Course 1 code"]', "SWE401");
    await page.setInput('input[aria-label="Course 1 title"]', "Secure Systems");
    await page.setInput('input[aria-label="Course 1 session"]', "2025/2026");
    await sleep(700);
    await page.click("Preview transcript");
    await sleep(1200);
    result.steps.push({ name: "transcript preview", passed: (await page.body()).includes("OFFICIAL ACADEMIC TRANSCRIPT") });
    await page.click("Issue transcript");
    await page.waitFor("Transcript registered and queued for HOD approval.");
    result.steps.push({ name: "transcript creation", passed: true });

    await page.setSelect("#demo-role", "graduate");
    await page.click("Approve transcript");
    await page.waitFor("approval was rejected");
    result.steps.push({ name: "unauthorized approval rejected", passed: true });

    for (const [role, label] of [["hod", "Head of Department"], ["dean", "Dean of Faculty"], ["registrar", "University Registrar"]]) {
      await page.setSelect("#demo-role", role);
      await page.click("Approve transcript");
      await page.waitFor(`${label} approval confirmed on the public CredentialVault.`);
      result.steps.push({ name: `${label} approval`, passed: true });
    }

    await page.setSelect("#demo-role", "graduate");
    await page.click("Graduate account");
    await page.click("Delivery requests");
    await page.setInput('input[placeholder="Northbridge Graduate School"]', "Eastlake Graduate School");
    await page.setInput('input[placeholder="admissions@example.edu"]', "records@eastlake.example");
    await page.click("Review request");
    const deliveryStartedAt = Date.now();
    await page.click("Confirm and pay");
    await page.waitFor("REQUEST AUTHORIZED");
    const deliveryElapsedMs = Date.now() - deliveryStartedAt;
    const verificationLink = await page.href('a[href^="/verify?reference="]');
    if (!verificationLink) throw new Error("No recipient verification link was generated.");
    const verificationUrl = new URL(verificationLink, APP).toString();
    result.steps.push({ name: "paid delivery authorization", passed: true, elapsedMs: deliveryElapsedMs, verificationUrl });
    result.steps.push({ name: "recipient key absent from URL", passed: !new URL(verificationUrl).searchParams.has("key") });

    await page.navigate(verificationUrl);
    await page.click("Verify and retrieve");
    await page.waitFor("Integrity and authorization checks passed");
    await page.screenshot(`${SCREEN_DIR}/customer-workflow-verified.png`);
    result.steps.push({ name: "recipient retrieval and verification", passed: true });

    const reference = new URL(verificationUrl).searchParams.get("reference");
    const original = await (await fetch(`${APP}/api/relay?reference=${reference}`)).json();

    await page.navigate(`${APP}/developers`);
    await page.click("Simulate university outage");
    await page.navigate(verificationUrl);
    await page.click("Verify and retrieve");
    await page.waitFor("Integrity and authorization checks passed");
    await page.screenshot(`${SCREEN_DIR}/customer-workflow-outage.png`);
    result.steps.push({ name: "verification during university outage", passed: (await page.body()).includes("University service unavailable") });

    await page.navigate(`${APP}/developers`);
    await page.setInput('input[placeholder="Delivery request reference"]', reference);
    await page.click("Tamper object");
    await page.waitFor("Verification should now fail");
    await page.navigate(verificationUrl);
    await page.click("Verify and retrieve");
    await page.waitFor("VERIFICATION FAILED");
    await page.screenshot(`${SCREEN_DIR}/customer-workflow-tamper-rejected.png`);
    const tamperBody = await page.body();
    result.steps.push({ name: "tampered document rejected", passed: tamperBody.includes("VERIFICATION FAILED") && tamperBody.toLowerCase().includes("hash") });
    await fetch(`${APP}/api/relay`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "restore", reference, payload: original.payload }) });

    if (process.env.VERIFIGATE_KEEP_APPROVED !== "1") {
      await page.navigate(`${APP}/portal?workspace=institution&section=transcripts`);
      await page.setSelect("#demo-role", "registry");
      await page.click("Withdraw record");
      await page.waitFor("Credential revocation confirmed on-chain.");
      await page.navigate(verificationUrl);
      await page.click("Verify and retrieve");
      await page.waitFor("VERIFICATION FAILED");
      await page.screenshot(`${SCREEN_DIR}/customer-workflow-revoked.png`);
      const revokedBody = await page.body();
      result.steps.push({ name: "revoked transcript rejected", passed: revokedBody.includes("VERIFICATION FAILED") && revokedBody.includes("transcript was not verified") });
    }
    result.success = result.steps.every((step) => step.passed);
    result.reference = reference;
    result.keyInUrl = new URL(verificationUrl).searchParams.has("key");
    await page.evaluate(() => { localStorage.setItem("verifigate.universityServiceAvailable", "true"); window.dispatchEvent(new Event("verifigate:service")); });
  } catch (error) { result.errors.push(error instanceof Error ? error.message : String(error)); result.failureBody = (await page.body()).slice(-4000); result.success = false; }
  console.log(JSON.stringify(result, null, 2));
  page.socket.close();
}

main();
