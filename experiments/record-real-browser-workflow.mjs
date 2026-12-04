import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { chromium } from "../frontend/node_modules/playwright/index.mjs";
import { expect } from "../frontend/node_modules/playwright/test.mjs";
import {
  createPublicClient,
  defineChain,
  http,
} from "../frontend/node_modules/viem/_esm/index.js";

const APP = process.env.VERIFIGATE_APP_URL ?? "http://localhost:3100";
const RPC = process.env.LOCAL_ANVIL_RPC_URL ?? "http://127.0.0.1:18546";
const VIDEO_DIR = process.env.TRANSCRIPTA_VIDEO_DIR ?? "private/real-browser-workflow";
const PROFILE_DIR = process.env.TRANSCRIPTA_RECORDING_PROFILE ?? "/private/tmp/transcripta-real-workflow-profile";
const EVIDENCE_PATH = process.env.TRANSCRIPTA_EVIDENCE_PATH ?? `${VIDEO_DIR}/evidence.json`;
const PREPARED_STATE_PATH = process.env.TRANSCRIPTA_PREPARED_STATE_PATH ?? "/private/tmp/transcripta-prepared-storage-state.json";
const FINAL_STATE_PATH = process.env.TRANSCRIPTA_FINAL_STATE_PATH;
const EXISTING_JOB_PATH = process.env.TRANSCRIPTA_EXISTING_JOB_PATH;
const EXISTING_PAYMENT_HASH = process.env.TRANSCRIPTA_EXISTING_PAYMENT_HASH;
const EXISTING_REQUEST_REFERENCE = process.env.TRANSCRIPTA_EXISTING_REQUEST_REFERENCE ?? "CFU/TR/2026/0392";
const CHROME = process.env.CHROME_EXECUTABLE ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const VAULT = process.env.CREDENTIAL_VAULT_ADDRESS ?? "0x95401dc811bb5740090279ba06cfa8fcf6113778";
const FEE = 100000000000000n;

const candidate = {
  studentName: "Selene Okoro",
  matriculationNumber: "CFU-2026-9906",
  faculty: "Faculty of Computing",
  department: "Computer Science",
  programme: "BSc Computer Science",
  admissionYear: "2022",
  graduationYear: "2026",
  destinationType: "University",
  destinationInstitution: "Northbridge Graduate School",
  destinationCountry: "Canada",
  destinationDepartment: "Graduate Admissions",
  recipientEmail: "records@northbridge.example",
  purpose: "Postgraduate admission",
  applicationReference: "APP-2026-9906",
};

const vaultAbi = [
  {
    type: "function",
    name: "credentialState",
    stateMutability: "view",
    inputs: [{ name: "credentialId", type: "bytes32" }],
    outputs: [
      { name: "state", type: "bytes" },
      { name: "version", type: "uint64" },
      { name: "revoked", type: "bool" },
    ],
  },
  {
    type: "function",
    name: "credentialDetails",
    stateMutability: "view",
    inputs: [{ name: "credentialId", type: "bytes32" }],
    outputs: [
      { name: "transcriptHash", type: "bytes32" },
      { name: "recipient", type: "address" },
      { name: "version", type: "uint64" },
      { name: "deliveryNonce", type: "uint64" },
      { name: "revoked", type: "bool" },
    ],
  },
  {
    type: "function",
    name: "certified",
    stateMutability: "view",
    inputs: [{ name: "credentialId", type: "bytes32" }],
    outputs: [{ type: "bool" }],
  },
  {
    type: "function",
    name: "paidRequests",
    stateMutability: "view",
    inputs: [{ name: "requestId", type: "bytes32" }],
    outputs: [
      { name: "requester", type: "address" },
      { name: "destination", type: "bytes32" },
      { name: "amount", type: "uint256" },
      { name: "exists", type: "bool" },
      { name: "consumed", type: "bool" },
    ],
  },
];

const localChain = defineChain({
  id: 31337,
  name: "Local Anvil",
  nativeCurrency: { name: "OKB", symbol: "OKB", decimals: 18 },
  rpcUrls: { default: { http: [RPC] } },
});
const chainClient = createPublicClient({ chain: localChain, transport: http(RPC) });

function pause(ms = 700) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function typeVisible(locator, value) {
  await locator.scrollIntoViewIfNeeded();
  await locator.click();
  await locator.press("ControlOrMeta+A");
  await locator.press("Backspace");
  await locator.pressSequentially(value, { delay: 32 });
  await pause(180);
}

async function waitForApp(page) {
  await page.waitForLoadState("domcontentloaded");
  await expect(page.locator("body")).toContainText("Transcripta", { timeout: 30000 });
  await pause(900);
}

async function localIdentityState(page, matriculationNumber = candidate.matriculationNumber) {
  return page.evaluate((matriculationNumber) => {
    const read = (key) => JSON.parse(localStorage.getItem(key) ?? "[]");
    const seeded = JSON.parse(localStorage.getItem("transcripta.seeded-history.v2") ?? "{}");
    const records = [...(seeded.records ?? []), ...read("verifigate.records.v3").filter((item) => !item.seeded)];
    const requests = [...(seeded.requests ?? []), ...read("transcripta.transcript-requests.v1").filter((item) => !item.seeded)];
    const matchingRecords = records.filter(
      (item) => item.matriculationNumber.toLowerCase() === matriculationNumber.toLowerCase(),
    );
    const matchingRequests = requests.filter(
      (item) => item.matriculationNumber.toLowerCase() === matriculationNumber.toLowerCase(),
    );
    return {
      matchingRecords,
      matchingRequests,
      liveRecords: read("verifigate.records.v3").filter((item) => !item.seeded),
      liveRequests: read("transcripta.transcript-requests.v1").filter((item) => !item.seeded),
    };
  }, matriculationNumber);
}

async function prepareCertifiedRecord() {
  console.log("[workflow] preparing certified record");
  const browser = await chromium.launch({ headless: true, executablePath: CHROME });
  const context = await browser.newContext();
  const page = await context.newPage();
  try {
    await page.goto(`${APP}/demo?workspace=institution&section=records`);
    console.log("[workflow] institution records loaded");
    await waitForApp(page);
    const before = await localIdentityState(page);
    assert.equal(before.matchingRecords.length, 0, "The selected matriculation number already has an application record.");
    assert.equal(before.matchingRequests.length, 0, "The selected matriculation number already has a request or delivery history.");

    await page.getByRole("button", { name: "Register record", exact: true }).click();
    console.log("[workflow] record form opened");
    await pause(500);
    await typeVisible(page.getByPlaceholder("Amara Okafor"), candidate.studentName);
    await typeVisible(page.getByPlaceholder("CFU-2022-0147"), candidate.matriculationNumber);
    await typeVisible(page.getByRole("textbox", { name: "Faculty", exact: true }), candidate.faculty);
    await typeVisible(page.getByRole("textbox", { name: "Department", exact: true }), candidate.department);
    await typeVisible(page.getByRole("textbox", { name: "Academic programme", exact: true }), candidate.programme);
    await typeVisible(page.getByRole("textbox", { name: "Admission year", exact: true }), candidate.admissionYear);
    await typeVisible(page.getByRole("textbox", { name: "Graduation year", exact: true }), candidate.graduationYear);
    await typeVisible(page.getByLabel("Course 1 code"), "CSC401");
    await typeVisible(page.getByLabel("Course 1 title"), "Secure Systems");
    await typeVisible(page.getByLabel("Course 1 session"), "2025/2026");
    await page.getByRole("button", { name: /Register academic record/ }).click();
    console.log("[workflow] record registration submitted");
    await expect(page.locator("body")).toContainText("Record registered.", { timeout: 30000 });
    await pause(1200);

    await expect(page.locator("body")).toContainText(candidate.studentName, { timeout: 30000 });
    await page.getByRole("button", { name: "Certify record", exact: true }).click();
    console.log("[workflow] certification submitted");
    await expect(page.locator("body")).toContainText("Existing academic record certified.", { timeout: 30000 });
    await pause(1200);

    const state = await localIdentityState(page);
    assert.equal(state.matchingRecords.length, 1, "The application registry must contain exactly one selected record.");
    assert.equal(state.matchingRequests.length, 0, "The certified record must have no prior request.");
    assert.equal(state.matchingRecords[0].studentName, candidate.studentName);
    assert.equal(state.matchingRecords[0].recordStatus, "certified");
    const storageState = await context.storageState();
    await writeFile(PREPARED_STATE_PATH, `${JSON.stringify({ storageState, record: state.matchingRecords[0] }, null, 2)}\n`, "utf8");
    return { storageState, record: state.matchingRecords[0] };
  } finally {
    await context.close();
    await browser.close();
  }
}

async function chainRecordEvidence(record) {
  const [state, details, certified] = await Promise.all([
    chainClient.readContract({ address: VAULT, abi: vaultAbi, functionName: "credentialState", args: [record.credentialId] }),
    chainClient.readContract({ address: VAULT, abi: vaultAbi, functionName: "credentialDetails", args: [record.credentialId] }),
    chainClient.readContract({ address: VAULT, abi: vaultAbi, functionName: "certified", args: [record.credentialId] }),
  ]);
  assert.equal(certified, true, "The selected application record is not certified on the local blockchain.");
  assert.equal(state[2], false, "The selected blockchain credential is revoked.");
  assert.equal(details[4], false, "The selected blockchain credential details are revoked.");
  return {
    state: { state: state[0], version: state[1].toString(), revoked: state[2] },
    details: { transcriptHash: details[0], recipient: details[1], version: details[2].toString(), deliveryNonce: details[3].toString(), revoked: details[4] },
    certified,
  };
}

async function hydrateCompletedDelivery(prepared) {
  if (!EXISTING_JOB_PATH) return prepared;
  assert(EXISTING_PAYMENT_HASH, "TRANSCRIPTA_EXISTING_PAYMENT_HASH is required with an existing orchestration job.");
  const job = JSON.parse(await readFile(EXISTING_JOB_PATH, "utf8"));
  assert.equal(job.status, "delivered", "The existing orchestration job is not complete.");
  assert.equal(job.credentialId.toLowerCase(), prepared.record.credentialId.toLowerCase());
  const origin = prepared.storageState.origins.find((item) => item.origin === new URL(APP).origin);
  assert(origin, "The prepared storage state does not contain the local application origin.");
  const readStorage = (key) => JSON.parse(origin.localStorage.find((item) => item.name === key)?.value ?? "[]");
  const records = readStorage("verifigate.records.v3");
  const requests = readStorage("transcripta.transcript-requests.v1");
  const record = records.find((item) => item.matriculationNumber === candidate.matriculationNumber);
  assert(record, "The prepared storage state does not contain the selected record.");
  const request = {
    requestId: job.requestId,
    credentialId: job.credentialId,
    studentName: candidate.studentName,
    matriculationNumber: candidate.matriculationNumber,
    programme: candidate.programme,
    graduationYear: candidate.graduationYear,
    recipientInstitution: candidate.destinationInstitution,
    recipientDepartment: candidate.destinationDepartment,
    recipientEmail: candidate.recipientEmail,
    institutionReference: EXISTING_REQUEST_REFERENCE,
    destinationType: candidate.destinationType,
    destinationCountry: candidate.destinationCountry,
    purpose: candidate.purpose,
    applicationReference: candidate.applicationReference,
    referenceNotApplicable: false,
    deliveryMethod: "local-test-transport",
    status: "delivered",
    paymentStatus: "local_test_confirmed",
    paymentAmountWei: FEE.toString(),
    displayAmountNgn: 15000,
    settlement: "local-test",
    deliveryStage: "notification_dispatched",
    paymentTransactionHash: EXISTING_PAYMENT_HASH,
    paymentConfirmedAt: job.enqueuedAt,
    onChainRequestId: job.requestId,
    authorizationId: job.authorizationId,
    deliveryTransactionHash: job.delivery.transactionHash,
    retryCount: 0,
    createdAt: job.enqueuedAt,
    updatedAt: job.updatedAt,
  };
  const delivery = {
    requestId: job.requestId,
    authorizationId: job.authorizationId,
    destination: job.destination,
    recipientKeyId: job.delivery.recipientKeyId,
    recipientInstitution: candidate.destinationInstitution,
    recipientDepartment: candidate.destinationDepartment,
    recipientEmail: candidate.recipientEmail,
    destinationCountry: candidate.destinationCountry,
    destinationType: candidate.destinationType,
    purpose: candidate.purpose,
    applicationReference: candidate.applicationReference,
    deliveryNonce: job.delivery.deliveryNonce,
    transactionHash: job.delivery.transactionHash,
    relayStatus: "accepted",
    transport: "local-test-transport",
    dispatchStatus: "accepted",
    notificationStatus: "local-test-preview",
    operationType: "paid_request_delivery_authorization",
    officialTapeOutProcessor: job.delivery.officialTapeOutProcessor,
    officialTapeOutCircuitId: job.delivery.officialTapeOutCircuitId,
    gasUsed: job.delivery.gasUsed,
    blockNumber: job.delivery.blockNumber,
    accessStatus: "available",
    createdAt: job.completedAt ?? job.updatedAt ?? job.enqueuedAt,
  };
  const nextRecords = records.map((item) =>
    item.credentialId.toLowerCase() === record.credentialId.toLowerCase()
      ? { ...item, deliveries: [...item.deliveries.filter((entry) => entry.authorizationId.toLowerCase() !== delivery.authorizationId.toLowerCase()), delivery] }
      : item,
  );
  const nextRequests = [request, ...requests.filter((item) => item.requestId.toLowerCase() !== request.requestId.toLowerCase())];
  const setStorage = (key, value) => {
    const entry = origin.localStorage.find((item) => item.name === key);
    if (entry) entry.value = JSON.stringify(value);
    else origin.localStorage.push({ name: key, value: JSON.stringify(value) });
  };
  setStorage("verifigate.records.v3", nextRecords);
  setStorage("transcripta.transcript-requests.v1", nextRequests);
  return {
    storageState: prepared.storageState,
    record: nextRecords.find((item) => item.credentialId.toLowerCase() === record.credentialId.toLowerCase()),
  };
}

async function runRecordedWorkflow(storageState, record) {
  console.log("[workflow] starting recorded graduate workflow");
  await mkdir(VIDEO_DIR, { recursive: true });
  const browser = await chromium.launch({ headless: true, executablePath: CHROME });
  const context = await browser.newContext({
    storageState,
    recordVideo: { dir: VIDEO_DIR, size: { width: 1440, height: 900 } },
    viewport: { width: 1440, height: 900 },
  });
  const page = await context.newPage();
  const video = page.video();
  let completedEvidence;
  const evidence = {
    app: APP,
    workflow: "real-browser-local-test",
    graduate: candidate,
    credentialId: record.credentialId,
    checkpoints: [],
  };
  try {
    await page.goto(`${APP}/demo?workspace=graduate&section=overview&matriculation=${encodeURIComponent(candidate.matriculationNumber)}`);
    console.log("[workflow] graduate overview loaded");
    await waitForApp(page);
    const metric = () => page.locator(".metric-card").filter({ hasText: "My requests" }).locator("strong");
    const beforeRequestCount = Number.parseInt((await metric().innerText()).trim(), 10);
    assert(Number.isInteger(beforeRequestCount), "The initial My requests count is not numeric.");
    evidence.beforeRequestCount = beforeRequestCount;
    evidence.checkpoints.push("graduate-overview-count-visible");
    await pause(1200);

    await page.getByRole("button", { name: "Request transcript", exact: true }).first().click();
    await pause(600);
    const fullNameField = page.getByPlaceholder("Amara Okafor", { exact: true });
    const matriculationField = page.getByPlaceholder("CFU-2026-0001", { exact: true });
    const programmeField = page.getByPlaceholder("BSc Computer Science", { exact: true });
    const graduationYearField = page.getByPlaceholder("2026", { exact: true });
    await typeVisible(fullNameField, candidate.studentName);
    await typeVisible(matriculationField, candidate.matriculationNumber);
    await typeVisible(programmeField, candidate.programme);
    await typeVisible(graduationYearField, candidate.graduationYear);
    await expect(fullNameField).toHaveValue(candidate.studentName);
    await expect(matriculationField).toHaveValue(candidate.matriculationNumber);
    await expect(programmeField).toHaveValue(candidate.programme);
    await expect(graduationYearField).toHaveValue(candidate.graduationYear);
    evidence.checkpoints.push("graduate-details-typed");
    await pause(800);

    await page.getByRole("button", { name: "Continue to destination", exact: true }).click();
    await pause(500);
    await page.getByLabel("Destination type", { exact: false }).selectOption({ label: candidate.destinationType });
    await typeVisible(page.getByPlaceholder("University of Toronto"), candidate.destinationInstitution);
    await typeVisible(page.getByPlaceholder("Nigeria or Canada"), candidate.destinationCountry);
    await typeVisible(page.getByPlaceholder("Admissions office"), candidate.destinationDepartment);
    await typeVisible(page.getByPlaceholder("admissions@example.edu"), candidate.recipientEmail);
    await typeVisible(page.getByPlaceholder("Postgraduate admission"), candidate.purpose);
    await typeVisible(page.getByPlaceholder("APP-2026-0147"), candidate.applicationReference);
    evidence.checkpoints.push("destination-details-typed");
    await pause(900);

    await page.getByRole("button", { name: "Review request", exact: true }).click();
    await expect(page.locator(".review-summary")).toContainText(candidate.studentName);
    await expect(page.locator(".review-summary")).toContainText(candidate.destinationInstitution);
    await expect(page.locator(".review-summary")).toContainText(candidate.applicationReference);
    evidence.checkpoints.push("request-review-visible");
    await pause(1200);

    await page.getByRole("button", { name: "Confirm and pay", exact: true }).click();
    console.log("[workflow] payment submitted");
    await expect(page.getByText("Request received", { exact: true })).toBeVisible({ timeout: 30000 });
    await expect(page.locator(".reference-box strong")).toBeVisible();
    evidence.requestReference = (await page.locator(".reference-box strong").innerText()).trim();
    const afterSubmit = await page.evaluate((institutionReference) => {
      const requests = JSON.parse(localStorage.getItem("transcripta.transcript-requests.v1") ?? "[]");
      return requests.find((item) => item.institutionReference === institutionReference);
    }, evidence.requestReference);
    assert(afterSubmit, "The submitted request was not persisted in application state.");
    assert.equal(afterSubmit.paymentStatus, "local_test_confirmed");
    assert.match(afterSubmit.paymentTransactionHash, /^0x[0-9a-f]{64}$/i);
    evidence.requestId = afterSubmit.requestId;
    evidence.paymentTransactionHash = afterSubmit.paymentTransactionHash;
    evidence.checkpoints.push("request-confirmation-visible");
    await pause(1600);

    await page.getByRole("button", { name: "View my requests", exact: true }).click();
    await expect(page.getByRole("heading", { name: "My requests", exact: true })).toBeVisible();
    await pause(800);
    await page.getByRole("button", { name: "Overview", exact: true }).click();
    await expect(metric()).toHaveText(String(beforeRequestCount + 1), { timeout: 30000 });
    evidence.afterRequestCount = beforeRequestCount + 1;
    evidence.checkpoints.push("graduate-overview-count-1");
    await page.getByRole("button", { name: "My requests", exact: true }).click();
    await expect(page.locator(".request-history-row").filter({ hasText: evidence.requestReference })).toContainText("Sent", { timeout: 30000 });
    await expect(page.locator(".request-history-row").filter({ hasText: candidate.destinationInstitution })).toContainText(evidence.requestReference);
    evidence.graduateRequestReference = (await page.locator(".request-history-row").filter({ hasText: evidence.requestReference }).first().innerText()).trim();
    evidence.checkpoints.push("graduate-my-requests-reference-visible");
    await pause(1000);

    await page.getByRole("button", { name: /Cedarfield University/ }).click();
    console.log("[workflow] institution portal opened");
    await pause(900);
    await page.getByRole("button", { name: "Transcript deliveries", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Transcript deliveries", exact: true })).toBeVisible();
    const deliveryRow = page.locator("tbody tr").filter({ hasText: candidate.matriculationNumber }).filter({ hasText: evidence.requestReference }).first();
    await expect(deliveryRow).toContainText(candidate.studentName);
    await expect(deliveryRow).toContainText("Delivered");
    evidence.institutionDeliveryRow = (await deliveryRow.innerText()).trim();
    evidence.institutionRequestReference = evidence.requestReference;
    assert.equal(evidence.institutionRequestReference, evidence.requestReference);
    evidence.checkpoints.push("institution-delivery-reference-and-status-visible");
    await pause(4500);

    const delivered = await page.evaluate((institutionReference) => {
      const requests = JSON.parse(localStorage.getItem("transcripta.transcript-requests.v1") ?? "[]");
      return requests.find((item) => item.institutionReference === institutionReference);
    }, evidence.requestReference);
    assert.equal(delivered.status, "delivered");
    assert.equal(delivered.institutionReference, evidence.requestReference);
    assert.match(delivered.authorizationId, /^0x[0-9a-f]{64}$/i);
    assert.match(delivered.deliveryTransactionHash, /^0x[0-9a-f]{64}$/i);
    evidence.authorizationId = delivered.authorizationId;
    evidence.deliveryTransactionHash = delivered.deliveryTransactionHash;

    await page.goto(`${APP}/recipient`);
    console.log("[workflow] recipient portal opened");
    await waitForApp(page);
    await expect(page.getByRole("heading", { name: "Registrar notifications", exact: true })).toBeVisible();
    await expect(page.locator(".recipient-notification")).toContainText(evidence.requestReference);
    await expect(page.locator(".recipient-notification")).toContainText(candidate.destinationInstitution);
    evidence.recipientNotification = (await page.locator(".recipient-notification").innerText()).trim();
    evidence.checkpoints.push("recipient-notification-reference-visible");
    await pause(1100);

    await page.getByRole("link", { name: /View transcript/ }).click();
    await expect(page).toHaveURL(new RegExp(`/verify\\?reference=${evidence.authorizationId}`));
    await pause(800);
    await page.getByRole("button", { name: /Verify transcript/ }).click();
    console.log("[workflow] recipient verification submitted");
    await expect(page.getByRole("heading", { name: "Transcript verified", exact: true })).toBeVisible({ timeout: 30000 });
    await expect(page.locator(".verified-record")).toContainText(candidate.studentName);
    await expect(page.locator(".verified-record")).toContainText(candidate.programme);
    await expect(page.locator(".verified-record")).toContainText(evidence.requestReference);
    evidence.recipientVerification = (await page.locator(".verified-record").innerText()).trim();
    evidence.checkpoints.push("recipient-transcript-verified");
    await pause(1500);

    await page.goto(`${APP}/demo?workspace=graduate&section=requests&matriculation=${encodeURIComponent(candidate.matriculationNumber)}`);
    await waitForApp(page);
    const finalRow = page.locator(".request-history-row").filter({ hasText: evidence.requestReference }).first();
    await expect(finalRow).toContainText("Sent");
    await expect(finalRow).toContainText(candidate.destinationInstitution);
    evidence.finalGraduateDeliveryStatus = (await finalRow.innerText()).trim();
    evidence.checkpoints.push("graduate-final-delivered-status-visible");
    await pause(1500);

    const paidRequest = await chainClient.readContract({ address: VAULT, abi: vaultAbi, functionName: "paidRequests", args: [evidence.requestId] });
    assert.equal(paidRequest[3], true, "The paid request was not registered on the local blockchain.");
    assert.equal(paidRequest[4], true, "The paid request was not consumed by delivery authorization.");
    assert.equal(paidRequest[2], FEE, "The local test payment amount is not the configured fee.");
    const [paymentReceipt, deliveryReceipt] = await Promise.all([
      chainClient.getTransactionReceipt({ hash: evidence.paymentTransactionHash }),
      chainClient.getTransactionReceipt({ hash: evidence.deliveryTransactionHash }),
    ]);
    assert.equal(paymentReceipt.status, "success");
    assert.equal(deliveryReceipt.status, "success");
    evidence.transactionEvidence = {
      payment: { hash: evidence.paymentTransactionHash, status: paymentReceipt.status, blockNumber: paymentReceipt.blockNumber.toString() },
      delivery: { hash: evidence.deliveryTransactionHash, status: deliveryReceipt.status, blockNumber: deliveryReceipt.blockNumber.toString() },
      paidRequest: { exists: paidRequest[3], consumed: paidRequest[4], amountWei: paidRequest[2].toString() },
    };
    const relayResponse = await page.request.get(`${APP}/api/relay?reference=${encodeURIComponent(evidence.authorizationId)}`);
    assert.equal(relayResponse.status(), 200, "The local relay did not return the delivered envelope.");
    evidence.relayPayloadAvailable = Boolean((await relayResponse.json()).payload);
    assert.equal(evidence.relayPayloadAvailable, true);
    evidence.success = true;
    completedEvidence = evidence;
  } finally {
    await context.storageState({ path: `${VIDEO_DIR}/final-storage-state.json`, indexedDB: true }).catch(() => undefined);
    await context.close();
    await browser.close();
  }
  return { evidence: completedEvidence, videoPath: await video.path() };
}

async function main() {
  let prepared;
  if (FINAL_STATE_PATH) {
    const storageState = JSON.parse(await readFile(FINAL_STATE_PATH, "utf8"));
    const origin = storageState.origins.find((item) => item.origin === new URL(APP).origin);
    const records = JSON.parse(origin.localStorage.find((item) => item.name === "verifigate.records.v3")?.value ?? "[]");
    prepared = {
      storageState,
      record: records.find((item) => item.matriculationNumber === candidate.matriculationNumber),
    };
  } else {
    prepared = process.env.TRANSCRIPTA_USE_PREPARED_STATE === "1"
      ? JSON.parse(await readFile(PREPARED_STATE_PATH, "utf8"))
      : await prepareCertifiedRecord();
  }
  assert(prepared.record, "A prepared application record is required for the final workflow.");
  prepared = await hydrateCompletedDelivery(prepared);
  console.log("[workflow] record prepared");
  const chainEvidence = await chainRecordEvidence(prepared.record);
  console.log("[workflow] chain record verified");
  const recorded = await runRecordedWorkflow(prepared.storageState, prepared.record);
  const result = {
    ...recorded.evidence,
    chainRecordEvidence: chainEvidence,
    videoPath: recorded.videoPath,
    scriptPath: "experiments/record-real-browser-workflow.mjs",
  };
  await writeFile(EVIDENCE_PATH, `${JSON.stringify(result, null, 2)}\n`, "utf8");
  console.log(JSON.stringify(result, null, 2));
}

main().catch((error) => {
  console.error(error?.stack ?? error);
  process.exitCode = 1;
});
