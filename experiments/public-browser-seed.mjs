import { writeFile } from "node:fs/promises";
import WebSocket from "ws";

const APP = process.env.TRANSCRIPTA_APP_URL ?? "https://transcripta.penipex.com";
const CDP_PORT = process.env.TRANSCRIPTA_CDP_PORT ?? "9333";
const OUT = process.env.TRANSCRIPTA_BROWSER_SEED_OUT ?? "/private/tmp/transcripta-browser-seed.json";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function browserTarget() {
  const response = await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`);
  const targets = await response.json();
  const page = targets.find((target) => target.type === "page");
  if (!page) throw new Error("No Chrome page target is available.");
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
    const result = await this.command("Runtime.evaluate", {
      expression: `(${fn.toString()})(...${JSON.stringify(args)})`,
      awaitPromise: true,
      returnByValue: true,
    });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.text ?? "Browser evaluation failed.");
    return result.result?.value;
  }

  async navigate(url) {
    await this.command("Page.enable");
    await this.command("Page.navigate", { url });
    await sleep(3000);
  }
}

async function seedInBrowser(credentialId, graduateAddress) {
  const RECORDS_KEY = "verifigate.records.v3";
  const SELECTED_KEY = "verifigate.selectedCredential.v3";
  const APP_KEY = "verifigate.local.document-key.v1";
  const RECIPIENT_KEY_DB = "verifigate.recipient-identity.v1";

  const bytesToBase64 = (bytes) => {
    let binary = "";
    for (let index = 0; index < bytes.length; index += 0x8000) binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
    return btoa(binary);
  };
  const sha256 = async (bytes) => `0x${Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), (byte) => byte.toString(16).padStart(2, "0")).join("")}`;
  const gradePoints = { A: 5, B: 4, C: 3, D: 2, E: 1, F: 0 };
  const totals = (courses) => {
    const totalUnits = courses.reduce((sum, course) => sum + course.units, 0);
    const qualityPoints = courses.reduce((sum, course) => sum + (gradePoints[course.grade] ?? 0) * course.units, 0);
    return { totalUnits, qualityPoints, cgpa: totalUnits ? qualityPoints / totalUnits : 0 };
  };
  const pdfSafe = (value) => value.replaceAll("\\", "\\\\").replaceAll("(", "\\(").replaceAll(")", "\\)").replaceAll(/[^\x20-\x7E]/g, " ");
  const createPdf = (record) => {
    const academicTotals = totals(record.courses);
    const lines = [
      "NORTHBRIDGE UNIVERSITY", "OFFICE OF THE UNIVERSITY REGISTRAR", "OFFICIAL ACADEMIC TRANSCRIPT", "",
      `Student: ${record.studentName}`, `Matriculation number: ${record.matriculationNumber}`,
      `Faculty: ${record.faculty}`, `Department: ${record.department}`, `Programme: ${record.programme}`,
      `Admission: ${record.admissionYear}    Graduation: ${record.graduationYear}`, "",
      "COURSE CODE     COURSE TITLE                         UNITS  GRADE  SESSION",
      ...record.courses.map((course) => `${course.code.padEnd(14)}${course.title.padEnd(38).slice(0, 38)}${String(course.units).padStart(5)}   ${course.grade.padEnd(5)}${course.session}`),
      "", `Total credit units: ${academicTotals.totalUnits}`, `CGPA: ${academicTotals.cgpa.toFixed(2)} / 5.00`,
      `Degree classification: ${record.degreeClassification}`, "", "This fictional transcript is protected by the Transcripta local demonstration.",
    ];
    const stream = ["BT", "/F1 11 Tf", "72 755 Td", ...lines.flatMap((line, index) => [index === 0 ? "/F1 16 Tf" : "/F1 10 Tf", `(${pdfSafe(line)}) Tj`, "0 -18 Td"]), "ET"].join(" ");
    const objects = [
      "<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
      `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ];
    let pdf = "%PDF-1.4\n";
    const offsets = [0];
    objects.forEach((object, index) => { offsets.push(pdf.length); pdf += `${index + 1} 0 obj\n${object}\nendobj\n`; });
    const xref = pdf.length;
    pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    offsets.slice(1).forEach((offset) => { pdf += `${String(offset).padStart(10, "0")} 00000 n \n`; });
    pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
    return new TextEncoder().encode(pdf);
  };
  const idbRequest = (request) => new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB request failed."));
  });
  const identity = async () => {
    const database = await new Promise((resolve, reject) => {
      const request = indexedDB.open(RECIPIENT_KEY_DB, 1);
      request.onupgradeneeded = () => request.result.createObjectStore("identity");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const objectStore = database.transaction("identity", "readonly").objectStore("identity");
    const existing = await idbRequest(objectStore.get("recipient"));
    if (existing) { database.close(); return existing; }
    const keyPair = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, false, ["deriveKey"]);
    const publicKeyJwk = await crypto.subtle.exportKey("jwk", keyPair.publicKey);
    const keyId = await sha256(new TextEncoder().encode(`verifigate-recipient-key-v1|${JSON.stringify(publicKeyJwk)}`));
    const result = { privateKey: keyPair.privateKey, publicKeyJwk, keyId };
    await idbRequest(database.transaction("identity", "readwrite").objectStore("identity").put(result, "recipient"));
    database.close();
    return result;
  };

  const record = {
    credentialId,
    transcriptHash: "",
    studentName: "Amina Demo",
    matriculationNumber: "NBU-2026-0111",
    faculty: "Faculty of Engineering",
    department: "Software Engineering",
    programme: "BSc Software Engineering",
    admissionYear: "2022",
    graduationYear: "2026",
    degreeClassification: "First Class",
    courses: [
      { code: "SWE401", title: "Secure Systems", units: 3, grade: "A", session: "2025/2026", semester: "First" },
      { code: "SWE402", title: "Distributed Applications", units: 3, grade: "A", session: "2025/2026", semester: "Second" },
    ],
    recipientAddress: graduateAddress,
    createdAt: new Date().toISOString(),
  };
  const pdfBytes = createPdf(record);
  const documentHash = await sha256(pdfBytes);
  record.transcriptHash = documentHash;
  const documentKeyBytes = crypto.getRandomValues(new Uint8Array(32));
  const documentKey = await crypto.subtle.importKey("raw", documentKeyBytes, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
  const payloadIv = crypto.getRandomValues(new Uint8Array(12));
  const encryptedPayload = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: payloadIv, additionalData: new TextEncoder().encode(documentHash) },
    documentKey,
    new TextEncoder().encode(JSON.stringify({ record, pdf: bytesToBase64(pdfBytes) })),
  );
  let appKeyEncoded = localStorage.getItem(APP_KEY);
  if (!appKeyEncoded) { appKeyEncoded = bytesToBase64(crypto.getRandomValues(new Uint8Array(32))); localStorage.setItem(APP_KEY, appKeyEncoded); }
  const appKey = await crypto.subtle.importKey("raw", Uint8Array.from(atob(appKeyEncoded), (character) => character.charCodeAt(0)), { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
  const appWrapIv = crypto.getRandomValues(new Uint8Array(12));
  const appWrappedKey = await crypto.subtle.encrypt({ name: "AES-GCM", iv: appWrapIv }, appKey, documentKeyBytes);
  const secureDocument = { documentHash, payloadIv: bytesToBase64(payloadIv), encryptedPayload: bytesToBase64(new Uint8Array(encryptedPayload)), appWrappedKey: bytesToBase64(new Uint8Array(appWrappedKey)), appWrapIv: bytesToBase64(appWrapIv) };
  const recipient = await identity();
  const storedRecord = { ...record, secureDocument, deliveries: [] };
  localStorage.setItem(RECORDS_KEY, JSON.stringify([storedRecord]));
  localStorage.setItem(SELECTED_KEY, credentialId);
  return { documentHash, keyId: recipient.keyId, publicKeyJwk: recipient.publicKeyJwk, credentialId, storageKey: RECORDS_KEY, privateKeyExportable: recipient.privateKey.extractable };
}

async function main() {
  const page = new BrowserPage(await browserTarget());
  await page.connect();
  await page.navigate(`${APP}/portal?workspace=institution&section=students`);
  const credentialId = process.env.TRANSCRIPTA_CREDENTIAL_ID;
  const graduateAddress = process.env.TRANSCRIPTA_GRADUATE_ADDRESS;
  if (!credentialId || !graduateAddress) throw new Error("TRANSCRIPTA_CREDENTIAL_ID and TRANSCRIPTA_GRADUATE_ADDRESS are required.");
  const result = await page.evaluate(seedInBrowser, credentialId, graduateAddress);
  await writeFile(OUT, JSON.stringify(result, null, 2), { mode: 0o600 });
  console.log(JSON.stringify(result, null, 2));
  page.socket.close();
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
