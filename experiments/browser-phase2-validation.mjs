import { mkdir, writeFile } from "node:fs/promises";
import WebSocket from "ws";

const APP = process.env.VERIFIGATE_APP_URL ?? "http://127.0.0.1:3100";
const PATH = process.env.VERIFIGATE_INSPECT_PATH ?? "/demo?workspace=graduate&section=requests";
const CLICK = process.env.VERIFIGATE_INSPECT_CLICK;
const SCREEN_DIR = process.env.VERIFIGATE_SCREEN_DIR ?? "/private/tmp/transcripta-phase2-browser";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function browserTarget() {
  const response = await fetch("http://127.0.0.1:9222/json/list");
  const targets = await response.json();
  const page = targets.find((item) => item.type === "page");
  if (!page) throw new Error("No Chrome page is available on CDP 9222.");
  return page;
}

class BrowserPage {
  constructor(target) {
    this.socket = new WebSocket(target.webSocketDebuggerUrl);
    this.nextId = 1;
    this.pending = new Map();
  }
  async connect() {
    await new Promise((resolve, reject) => {
      this.socket.once("open", resolve);
      this.socket.once("error", reject);
    });
    this.socket.on("message", (message) => {
      const value = JSON.parse(message.toString());
      const pending = this.pending.get(value.id);
      if (!pending) return;
      this.pending.delete(value.id);
      value.error ? pending.reject(new Error(value.error.message)) : pending.resolve(value.result);
    });
    await this.command("Page.enable");
    await this.command("Runtime.enable");
  }
  command(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }
  async evaluate(fn, ...args) {
    const expression = `(${fn.toString()})(...${JSON.stringify(args)})`;
    const result = await this.command("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text ?? "Browser evaluation failed");
    return result.result?.value;
  }
  async navigate(url) {
    await this.command("Page.navigate", { url });
    await sleep(1800);
  }
  async body() { return this.evaluate(() => document.body.innerText); }
  async waitFor(text, timeout = 20000) {
    const started = Date.now();
    while (Date.now() - started < timeout) {
      if ((await this.body()).includes(text)) return true;
      await sleep(250);
    }
    throw new Error(`Timed out waiting for ${text}`);
  }
  async setInput(selector, value) {
    await this.evaluate((query) => {
      const node = document.querySelector(query);
      if (!node) throw new Error(`Could not find ${query}`);
      node.focus();
      node.select?.();
    }, selector);
    await this.command("Input.insertText", { text: value });
  }
  async setSelect(selector, value) {
    return this.evaluate((query, nextValue) => {
      const node = document.querySelector(query);
      if (!node) throw new Error(`Could not find ${query}`);
      const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")?.set;
      setter?.call(node, nextValue);
      node.dispatchEvent(new Event("change", { bubbles: true }));
    }, selector, value);
  }
  async links() { return this.evaluate(() => [...document.querySelectorAll("a")].map((item) => ({ text: item.textContent?.trim(), href: item.getAttribute("href") })).filter((item) => item.href)); }
  async storage(key) { return this.evaluate((storageKey) => JSON.parse(localStorage.getItem(storageKey) ?? "[]"), key); }
  async click(label, tag = "button") {
    return this.evaluate((needle, elementTag) => {
      const node = [...document.querySelectorAll(elementTag)].find((item) => item.textContent?.trim().includes(needle));
      if (!node) throw new Error(`Could not find ${needle}`);
      node.scrollIntoView({ block: "center" });
      node.click();
      return true;
    }, label, tag);
  }
  async inspect() {
    return this.evaluate(() => ({
      title: document.title,
      inputs: [...document.querySelectorAll("input, select, textarea")].map((item) => ({ tag: item.tagName, type: item.type, name: item.name, id: item.id, placeholder: item.getAttribute("placeholder"), aria: item.getAttribute("aria-label"), value: item.value })),
      buttons: [...document.querySelectorAll("button")].map((item) => item.textContent?.trim()).filter(Boolean),
    }));
  }
  async screenshot(file) {
    const shot = await this.command("Page.captureScreenshot", { format: "png" });
    await mkdir(SCREEN_DIR, { recursive: true });
    await writeFile(file, Buffer.from(shot.data, "base64"));
  }
}

const page = new BrowserPage(await browserTarget());
await page.connect();

if (process.env.VERIFIGATE_FULL !== "1") {
  if (process.env.VERIFIGATE_STORAGE === "1") {
    console.log(JSON.stringify({ url: await page.evaluate(() => location.href), requests: await page.storage("transcripta.transcript-requests.v1"), records: (await page.storage("verifigate.records.v3")).filter((item) => !item.seeded).map((item) => ({ studentName: item.studentName, matriculationNumber: item.matriculationNumber, credentialId: item.credentialId, recordStatus: item.recordStatus, deliveries: item.deliveries })) }, null, 2));
    page.socket.close();
    process.exit(0);
  }
  await page.navigate(`${APP}${PATH}`);
  if (CLICK) {
    await page.click(CLICK);
    await sleep(2400);
  }
  console.log(JSON.stringify({ body: (await page.body()).slice(0, 5000), elements: await page.inspect() }, null, 2));
  page.socket.close();
  process.exit(0);
}

const suffix = String(Date.now()).slice(-4);
const scenarioA = {
  studentName: "Maya Mensah",
  matriculationNumber: `CFU-2026-${suffix}`,
  programme: "BSc Computer Science",
  graduationYear: "2026",
};
const scenarioB = {
  studentName: "Nora Mensah",
  matriculationNumber: `CFU-2026-${String(Number(suffix) + 1).padStart(4, "0")}`,
  programme: "BSc Computer Science",
  graduationYear: "2026",
};

async function fillRecord(record) {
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
}

async function registerAndCertify(record) {
  await page.navigate(`${APP}/demo?workspace=institution&section=records`);
  await page.click("Register record");
  await sleep(400);
  await fillRecord(record);
  await page.click("Register academic record");
  await page.waitFor("Record registered.", 30000);
  await page.navigate(`${APP}/demo?workspace=institution&section=records&record=${record.matriculationNumber}`);
  await page.waitFor("Certify record", 30000);
  await page.click("Certify record");
  await page.waitFor("Existing academic record certified.", 30000);
}

async function submitRequest(record, reference) {
  await page.navigate(`${APP}/demo?workspace=graduate&section=overview-request`);
  await page.waitFor("Find your academic record");
  await page.setInput('input[placeholder="Amara Okafor"]', record.studentName);
  await page.setInput('input[placeholder="CFU-2026-0001"]', record.matriculationNumber);
  await page.setInput('input[placeholder="BSc Computer Science"]', record.programme);
  await page.setInput('input[placeholder="2026"]', record.graduationYear);
  await page.click("Continue to destination");
  await page.setInput('input[placeholder="University of Toronto"]', "Eastlake Graduate School");
  await page.setInput('input[placeholder="Nigeria or Canada"]', "Nigeria");
  await page.setInput('input[placeholder="Admissions office"]', "Graduate Admissions");
  await page.setInput('input[placeholder="admissions@example.edu"]', "records@eastlake.example");
  await page.setInput('textarea[placeholder="Postgraduate admission"]', "Postgraduate admission");
  await page.setInput('input[placeholder="APP-2026-0147"]', reference);
  await page.click("Review request");
  await page.click("Confirm and pay");
  await page.waitFor("Request received", 30000);
  const started = Date.now();
  let request;
  while (Date.now() - started < 30000) {
    const requests = await page.storage("transcripta.transcript-requests.v1");
    request = requests.find((item) => item.matriculationNumber === record.matriculationNumber);
    if (request?.status === "delivered" || request?.status === "action_required") break;
    await sleep(500);
  }
  if (!request) throw new Error(`No request was saved for ${record.matriculationNumber}`);
  return request;
}

const result = { app: APP, scenarios: [], screenshots: [], errors: [] };

if (process.env.VERIFIGATE_RESUME_B === "1") {
  try {
    const pending = (await page.storage("transcripta.transcript-requests.v1")).find((item) => item.status === "action_required" && item.issue === "academic_record_not_found");
    if (!pending) throw new Error("No live missing-record request is available to resume.");
    await page.navigate(`${APP}/demo?workspace=institution&section=attention&issue=academic_record_not_found&request=${pending.requestId}`);
    await page.waitFor("Academic record not found", 30000);
    await page.screenshot(`${SCREEN_DIR}/phase2-scenario-b-attention.png`);
    result.screenshots.push("phase2-scenario-b-attention.png");
    const record = { studentName: pending.studentName, matriculationNumber: pending.matriculationNumber, programme: pending.programme, graduationYear: pending.graduationYear };
    await registerAndCertify(record);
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
    await page.waitFor("Transcript verified", 30000);
    result.scenarios.push({ name: "Scenario B certification resumes original paid request", status: resumed.status, payment: resumed.paymentStatus, authorizationId: resumed.authorizationId, passed: true });
    result.scenarios.push({ name: "Scenario B recipient retrieval", passed: true });
    result.success = true;
  } catch (error) {
    result.errors.push(error instanceof Error ? error.message : String(error));
    result.body = (await page.body()).slice(-5000);
    result.elements = await page.inspect();
    result.success = false;
  }
  console.log(JSON.stringify(result, null, 2));
  page.socket.close();
  process.exit(0);
}

try {
  if (process.env.VERIFIGATE_SKIP_A !== "1") {
    await registerAndCertify(scenarioA);
    result.scenarios.push({ name: "Scenario A record registration and certification", record: scenarioA, passed: true });

    const requestA = await submitRequest(scenarioA, `APP-2026-${suffix}`);
    result.scenarios.push({ name: "Scenario A local paid request", status: requestA.status, payment: requestA.paymentStatus, passed: requestA.paymentStatus === "local_test_confirmed" });
    if (requestA.status !== "delivered" || !requestA.authorizationId) throw new Error("Scenario A did not reach delivered state with authorization evidence.");

    const verificationUrl = `${APP}/verify?reference=${requestA.authorizationId}`;
    await page.navigate(verificationUrl);
    await page.click("Verify transcript");
    await page.waitFor("Transcript verified", 30000);
    await page.screenshot(`${SCREEN_DIR}/phase2-scenario-a-verified.png`);
    result.screenshots.push("phase2-scenario-a-verified.png");
    await page.click("Download PDF");
    await page.waitFor("Download complete.");
    result.scenarios.push({ name: "Scenario A recipient verification and PDF download", passed: true, verificationUrl });
  }

  const requestB = await submitRequest(scenarioB, `APP-2026-${String(Number(suffix) + 1).padStart(4, "0")}`);
  result.scenarios.push({ name: "Scenario B paid request enters Requires attention", status: requestB.status, issue: requestB.issue, passed: requestB.status === "action_required" && requestB.issue === "academic_record_not_found" });
  if (requestB.status !== "action_required") throw new Error("Scenario B did not enter Requires attention.");
  await page.navigate(`${APP}/demo?workspace=institution&section=attention&issue=academic_record_not_found&request=${requestB.requestId}`);
  await page.waitFor("Requires attention");
  await page.screenshot(`${SCREEN_DIR}/phase2-scenario-b-attention.png`);
  result.screenshots.push("phase2-scenario-b-attention.png");

  await registerAndCertify(scenarioB);
  const deliveredStarted = Date.now();
  let requestBAfter;
  while (Date.now() - deliveredStarted < 30000) {
    const requests = await page.storage("transcripta.transcript-requests.v1");
    requestBAfter = requests.find((item) => item.requestId.toLowerCase() === requestB.requestId.toLowerCase());
    if (requestBAfter?.status === "delivered") break;
    await sleep(500);
  }
  if (!requestBAfter || requestBAfter.status !== "delivered" || !requestBAfter.authorizationId) throw new Error("Scenario B did not resume the original paid request.");
  result.scenarios.push({ name: "Scenario B certification resumes original paid request", status: requestBAfter.status, payment: requestBAfter.paymentStatus, authorizationId: requestBAfter.authorizationId, passed: true });
  await page.navigate(`${APP}/verify?reference=${requestBAfter.authorizationId}`);
  await page.click("Verify transcript");
  await page.waitFor("Transcript verified", 30000);
  result.scenarios.push({ name: "Scenario B recipient retrieval", passed: true });
  result.success = true;
} catch (error) {
  result.errors.push(error instanceof Error ? error.message : String(error));
  result.body = (await page.body()).slice(-5000);
  result.elements = await page.inspect();
  result.success = false;
}
console.log(JSON.stringify(result, null, 2));
page.socket.close();
