import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createPublicClient, defineChain, http } from "viem";
import WebSocket from "ws";

const APP = process.env.VERIFIGATE_APP_URL ?? "http://127.0.0.1:3100";
const RPC = process.env.LOCAL_ANVIL_RPC_URL ?? "http://127.0.0.1:18546";
const SCREEN_DIR = process.env.VERIFIGATE_SCREEN_DIR ?? "/private/tmp/transcripta-phase2-canonical";
const MANIFEST_PATH = process.env.TRANSCRIPTA_CONTINUITY_MANIFEST ?? "/private/tmp/transcripta-phase2-continuity-manifest.json";
const B = {
  studentName: "Ifeoma Adeyemi",
  matriculationNumber: "CFU-2026-8814",
  programme: "BSc Computer Science",
  graduationYear: "2026",
  recipientInstitution: "Northbridge Graduate School",
  recipientDepartment: "Graduate Admissions",
  recipientEmail: "records@northbridge.example",
  destinationCountry: "Canada",
  purpose: "Postgraduate admission",
  applicationReference: "APP-2026-8814",
};
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function browserTarget() {
  const targets = await (await fetch("http://127.0.0.1:9222/json/list")).json();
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
  async waitFor(text, timeout = 30000) {
    const started = Date.now();
    while (Date.now() - started < timeout) {
      if ((await this.body()).includes(text)) return true;
      await sleep(250);
    }
    throw new Error(`Timed out waiting for ${text}`);
  }
  async storage(key) {
    return this.evaluate((storageKey) => JSON.parse(localStorage.getItem(storageKey) ?? "[]"), key);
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
    await this.evaluate((query, nextValue) => {
      const node = document.querySelector(query);
      if (!node) throw new Error(`Could not find ${query}`);
      const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")?.set;
      setter?.call(node, nextValue);
      node.dispatchEvent(new Event("change", { bubbles: true }));
    }, selector, value);
  }
  async click(label, tag = "button") {
    await this.evaluate((needle, elementTag) => {
      const node = [...document.querySelectorAll(elementTag)].find((item) => item.textContent?.trim().includes(needle));
      if (!node) throw new Error(`Could not find ${needle}`);
      node.scrollIntoView({ block: "center" });
      node.click();
    }, label, tag);
  }
  async screenshot(file) {
    await mkdir(SCREEN_DIR, { recursive: true });
    const shot = await this.command("Page.captureScreenshot", { format: "png" });
    await writeFile(file, Buffer.from(shot.data, "base64"));
  }
}

const page = new BrowserPage(await browserTarget());
await page.connect();
await mkdir(SCREEN_DIR, { recursive: true });

function one(items, predicate, label) {
  const matches = items.filter(predicate);
  if (matches.length !== 1) throw new Error(`${label}: expected one match, found ${matches.length}`);
  return matches[0];
}

async function fillAcademicRecord(record) {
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
  await fillAcademicRecord(record);
  await page.click("Register academic record");
  await page.waitFor("Record registered.");
  await page.navigate(`${APP}/demo?workspace=institution&section=records&record=${encodeURIComponent(record.matriculationNumber)}`);
  await page.waitFor("Certify record");
  await page.click("Certify record");
  await page.waitFor("Existing academic record certified.");
}

async function submitRequest(record) {
  await page.navigate(`${APP}/demo?workspace=graduate&section=overview-request`);
  await page.waitFor("Find your academic record");
  await page.setInput('input[placeholder="Amara Okafor"]', record.studentName);
  await page.setInput('input[placeholder="CFU-2026-0001"]', record.matriculationNumber);
  await page.setInput('input[placeholder="BSc Computer Science"]', record.programme);
  await page.setInput('input[placeholder="2026"]', record.graduationYear);
  await page.click("Continue to destination");
  await page.setInput('input[placeholder="University of Toronto"]', record.recipientInstitution);
  await page.setInput('input[placeholder="Nigeria or Canada"]', record.destinationCountry);
  await page.setInput('input[placeholder="Admissions office"]', record.recipientDepartment);
  await page.setInput('input[placeholder="admissions@example.edu"]', record.recipientEmail);
  await page.setInput('textarea[placeholder="Postgraduate admission"]', record.purpose);
  await page.setInput('input[placeholder="APP-2026-0147"]', record.applicationReference);
  await page.click("Review request");
  await page.click("Confirm and pay");
  const started = Date.now();
  while (Date.now() - started < 30000) {
    const request = one(
      await page.storage("transcripta.transcript-requests.v1"),
      (item) => item.matriculationNumber === record.matriculationNumber,
      `request for ${record.matriculationNumber}`,
    );
    if (request.status === "delivered" || request.status === "action_required") return request;
    await sleep(500);
  }
  throw new Error(`Timed out waiting for request ${record.matriculationNumber}`);
}

async function waitForRequest(requestId, status) {
  const started = Date.now();
  while (Date.now() - started < 30000) {
    const request = one(
      await page.storage("transcripta.transcript-requests.v1"),
      (item) => item.requestId.toLowerCase() === requestId.toLowerCase(),
      `request ${requestId}`,
    );
    if (request.status === status) return request;
    await sleep(500);
  }
  throw new Error(`Timed out waiting for ${requestId} to become ${status}`);
}

async function verifyRecipient(authorizationId) {
  await page.navigate(`${APP}/verify?reference=${encodeURIComponent(authorizationId)}`);
  await page.click("Verify transcript");
  await page.waitFor("Transcript verified");
  await page.click("Download PDF");
}

const recordsBefore = await page.storage("verifigate.records.v3");
const requestsBefore = await page.storage("transcripta.transcript-requests.v1");
const scenarioARecord = one(recordsBefore, (item) => !item.seeded && item.studentName === "Nora Mensah" && item.matriculationNumber === "CFU-2026-3069", "Scenario A record");
const scenarioARequest = one(requestsBefore, (item) => !item.seeded && item.matriculationNumber === scenarioARecord.matriculationNumber && item.status === "delivered", "Scenario A request");
if (recordsBefore.filter((item) => !item.seeded && item.matriculationNumber === scenarioARecord.matriculationNumber).length !== 1) throw new Error("Scenario A matriculation number is not unique in application records.");
if (requestsBefore.filter((item) => !item.seeded && item.matriculationNumber === scenarioARecord.matriculationNumber).length !== 1) throw new Error("Scenario A request identity is not unique.");
if (scenarioARecord.studentName === "Amara Okafor") throw new Error("Amara is prohibited from the Phase 2 demonstration.");

const bRecordBefore = recordsBefore.filter((item) => !item.seeded && item.matriculationNumber === B.matriculationNumber);
const bRequestsBefore = requestsBefore.filter((item) => !item.seeded && item.matriculationNumber === B.matriculationNumber);
if (bRecordBefore.length > 1 || bRequestsBefore.length > 1) throw new Error(`Scenario B identity is duplicated: ${B.matriculationNumber}`);
let requestB;
let requestBBeforeRegistration;
if (bRecordBefore.length === 1 && bRequestsBefore.length === 1 && bRequestsBefore[0].status === "delivered") {
  // The canonical run already completed. Re-verify its final recipient state without creating another request.
  requestB = bRequestsBefore[0];
  requestBBeforeRegistration = requestB;
  await verifyRecipient(requestB.authorizationId);
} else {
  if (bRecordBefore.length) throw new Error(`Scenario B identity already has an academic record: ${B.matriculationNumber}`);
  await page.navigate(`${APP}/demo?workspace=graduate&section=overview-request`);
  requestB = bRequestsBefore[0] ?? await submitRequest(B);
  if (requestB.studentName !== B.studentName || requestB.applicationReference !== B.applicationReference) throw new Error("Scenario B request identity does not match the canonical manifest.");
  if (requestB.status !== "action_required" || requestB.issue !== "academic_record_not_found") throw new Error("Scenario B did not enter the missing-record attention queue.");
  requestBBeforeRegistration = { ...requestB };
  await page.navigate(`${APP}/demo?workspace=institution&section=attention&issue=academic_record_not_found&request=${encodeURIComponent(requestB.requestId)}`);
  await page.waitFor("Academic record not found");
  await page.screenshot(`${SCREEN_DIR}/scenario-b-attention.png`);

  await registerAndCertify(B);
  const resumed = await waitForRequest(requestB.requestId, "delivered");
  if (resumed.paymentTransactionHash !== requestBBeforeRegistration.paymentTransactionHash) throw new Error("Scenario B payment changed while resuming the original request.");
  if (resumed.applicationReference !== B.applicationReference) throw new Error("Scenario B application reference changed.");
  await verifyRecipient(resumed.authorizationId);
  await page.screenshot(`${SCREEN_DIR}/scenario-b-recipient-verified.png`);
}

await page.navigate(`${APP}/demo?workspace=graduate&section=requests`);
await page.waitFor("Request history");
const recordsAfter = await page.storage("verifigate.records.v3");
const requestsAfter = await page.storage("transcripta.transcript-requests.v1");
const scenarioBRecord = one(recordsAfter, (item) => !item.seeded && item.matriculationNumber === B.matriculationNumber, "Scenario B registered record");
const scenarioBAfter = one(requestsAfter, (item) => !item.seeded && item.requestId.toLowerCase() === requestB.requestId.toLowerCase(), "Scenario B resumed request");
if (recordsAfter.filter((item) => !item.seeded && item.matriculationNumber === B.matriculationNumber).length !== 1) throw new Error("Scenario B matriculation number is not unique after certification.");
if (scenarioBAfter.status !== "delivered" || scenarioBAfter.paymentStatus !== "local_test_confirmed") throw new Error("Scenario B did not finish as the original paid request.");
await page.navigate(`${APP}/demo?workspace=institution&section=deliveries`);
await page.waitFor(B.studentName);

const deployment = JSON.parse(await readFile("/private/tmp/transcripta-local-demo/deployment.json", "utf8"));
const chain = defineChain({ id: 31337, name: "Local demonstration", nativeCurrency: { name: "OKB", symbol: "OKB", decimals: 18 }, rpcUrls: { default: { http: [RPC] } } });
const client = createPublicClient({ chain, transport: http(RPC) });
const abi = [
  { type: "function", name: "credentialState", stateMutability: "view", inputs: [{ name: "credentialId", type: "bytes32" }], outputs: [{ name: "state", type: "bytes" }, { name: "version", type: "uint64" }, { name: "revoked", type: "bool" }] },
  { type: "function", name: "certified", stateMutability: "view", inputs: [{ name: "credentialId", type: "bytes32" }], outputs: [{ name: "", type: "bool" }] },
  { type: "function", name: "paidRequests", stateMutability: "view", inputs: [{ name: "requestId", type: "bytes32" }], outputs: [{ name: "requester", type: "address" }, { name: "destination", type: "bytes32" }, { name: "amount", type: "uint256" }, { name: "exists", type: "bool" }, { name: "consumed", type: "bool" }] },
];
const chainA = await client.readContract({ address: deployment.credentialVault.address, abi, functionName: "credentialState", args: [scenarioARecord.credentialId] });
const chainB = await client.readContract({ address: deployment.credentialVault.address, abi, functionName: "credentialState", args: [scenarioBRecord.credentialId] });
const certifiedA = await client.readContract({ address: deployment.credentialVault.address, abi, functionName: "certified", args: [scenarioARecord.credentialId] });
const certifiedB = await client.readContract({ address: deployment.credentialVault.address, abi, functionName: "certified", args: [scenarioBRecord.credentialId] });
const paidA = await client.readContract({ address: deployment.credentialVault.address, abi, functionName: "paidRequests", args: [scenarioARequest.requestId] });
const paidB = await client.readContract({ address: deployment.credentialVault.address, abi, functionName: "paidRequests", args: [scenarioBAfter.requestId] });

const manifest = {
  generatedAt: new Date().toISOString(),
  localOnly: true,
  rpc: RPC,
  chainId: 31337,
  scenarioA: {
    graduate: { name: scenarioARecord.studentName, matriculationNumber: scenarioARecord.matriculationNumber, programme: scenarioARecord.programme, graduationYear: scenarioARecord.graduationYear },
    institution: "Cedarfield University",
    destination: { institution: scenarioARequest.recipientInstitution, department: scenarioARequest.recipientDepartment, email: scenarioARequest.recipientEmail, country: scenarioARequest.destinationCountry },
    applicationReference: scenarioARequest.applicationReference,
    institutionReference: scenarioARequest.institutionReference,
    requestId: scenarioARequest.requestId,
    paymentAmountWei: scenarioARequest.paymentAmountWei,
    paymentTransactionHash: scenarioARequest.paymentTransactionHash,
    credentialId: scenarioARecord.credentialId,
    authorizationId: scenarioARequest.authorizationId,
    deliveryTransactionHash: scenarioARequest.deliveryTransactionHash,
    deliveryStage: scenarioARequest.deliveryStage,
    recordStatus: scenarioARecord.recordStatus,
    certified: certifiedA,
    chainState: { state: chainA[0], version: chainA[1].toString(), revoked: chainA[2] },
    paidRequest: { exists: paidA[3], consumed: paidA[4], amountWei: paidA[2].toString() },
  },
  scenarioB: {
    graduate: { name: B.studentName, matriculationNumber: B.matriculationNumber, programme: B.programme, graduationYear: B.graduationYear },
    institution: "Cedarfield University",
    destination: { institution: B.recipientInstitution, department: B.recipientDepartment, email: B.recipientEmail, country: B.destinationCountry },
    applicationReference: B.applicationReference,
    institutionReference: scenarioBAfter.institutionReference,
    requestId: scenarioBAfter.requestId,
    paymentAmountWei: scenarioBAfter.paymentAmountWei,
    paymentTransactionHash: scenarioBAfter.paymentTransactionHash,
    credentialId: scenarioBRecord.credentialId,
    authorizationId: scenarioBAfter.authorizationId,
    deliveryTransactionHash: scenarioBAfter.deliveryTransactionHash,
    deliveryStage: scenarioBAfter.deliveryStage,
    recordStatus: scenarioBRecord.recordStatus,
    certified: certifiedB,
    missingRecordBeforeRegistration: true,
    sameRequestAfterCertification: scenarioBAfter.requestId.toLowerCase() === requestBBeforeRegistration.requestId.toLowerCase(),
    attentionSnapshot: {
      ...requestBBeforeRegistration,
      status: "action_required",
      issue: "academic_record_not_found",
      issueDetail: "Locate and register the graduate's academic record.",
      deliveryStage: "payment_confirmed",
    },
    chainState: { state: chainB[0], version: chainB[1].toString(), revoked: chainB[2] },
    paidRequest: { exists: paidB[3], consumed: paidB[4], amountWei: paidB[2].toString() },
  },
  evidence: {
    destinationScope: "Local/test demonstration only",
    tapeOutProcessor: deployment.credentialVault.deliveryPolicy.processor,
    tapeOutCircuitId: deployment.credentialVault.deliveryPolicy.circuitId,
    screenshots: ["scenario-b-attention.png", "scenario-b-recipient-verified.png"],
  },
};
await writeFile(MANIFEST_PATH, JSON.stringify(manifest, null, 2), { encoding: "utf8", mode: 0o600 });
await page.evaluate((value) => {
  localStorage.setItem("transcripta.presentation-continuity.v1", JSON.stringify(value));
}, manifest);
console.log(JSON.stringify(manifest, null, 2));
page.socket.close();
