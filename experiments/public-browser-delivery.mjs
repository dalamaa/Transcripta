import WebSocket from "ws";

const APP = process.env.TRANSCRIPTA_APP_URL ?? "https://transcripta.penipex.com";
const CDP_PORT = process.env.TRANSCRIPTA_CDP_PORT ?? "9333";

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
    await this.command("Page.enable");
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
    await this.command("Page.navigate", { url });
    await sleep(3200);
  }
}

async function uploadAndVerify(authorizationId, destination, deliveryNonce, transactionHash, institution, email, mode, credentialId) {
  const RECORDS_KEY = "verifigate.records.v3";
  const APP_KEY = "verifigate.local.document-key.v1";
  const RECIPIENT_KEY_DB = "verifigate.recipient-identity.v1";

  const base64ToBytes = (value) => {
    const binary = atob(value);
    return Uint8Array.from(binary, (character) => character.charCodeAt(0));
  };
  const bytesToBase64 = (bytes) => {
    let binary = "";
    for (let index = 0; index < bytes.length; index += 0x8000) binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
    return btoa(binary);
  };
  const sha256 = async (bytes) => `0x${Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), (byte) => byte.toString(16).padStart(2, "0")).join("")}`;
  const idbRequest = (request) => new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB request failed."));
  });
  const identity = async () => {
    const database = await new Promise((resolve, reject) => {
      const request = indexedDB.open(RECIPIENT_KEY_DB, 1);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const result = await idbRequest(database.transaction("identity", "readonly").objectStore("identity").get("recipient"));
    database.close();
    if (!result) throw new Error("The browser recipient identity is missing.");
    return result;
  };
  const deriveWrappingKey = async (privateKey, peerPublicKeyJwk, usages) => {
    const peerPublicKey = await crypto.subtle.importKey("jwk", peerPublicKeyJwk, { name: "ECDH", namedCurve: "P-256" }, false, []);
    return crypto.subtle.deriveKey({ name: "ECDH", public: peerPublicKey }, privateKey, { name: "AES-GCM", length: 256 }, false, usages);
  };
  const binding = (value) => new TextEncoder().encode(`${String(value.authorizationId)}|${String(value.destination)}|${String(value.documentHash)}`);

  const records = JSON.parse(localStorage.getItem(RECORDS_KEY) ?? "[]");
  const record = records[0];
  if (!record?.secureDocument) throw new Error("The fictional browser transcript record is missing.");
  const appKeyEncoded = localStorage.getItem(APP_KEY);
  if (!appKeyEncoded) throw new Error("The browser document key is missing.");
  const appKey = await crypto.subtle.importKey("raw", base64ToBytes(appKeyEncoded), { name: "AES-GCM" }, false, ["decrypt"]);
  const documentKeyBytes = await crypto.subtle.decrypt({ name: "AES-GCM", iv: base64ToBytes(record.secureDocument.appWrapIv) }, appKey, base64ToBytes(record.secureDocument.appWrappedKey));
  const recipient = await identity();
  const ephemeralKeyPair = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, false, ["deriveKey"]);
  const ephemeralPublicKey = await crypto.subtle.exportKey("jwk", ephemeralKeyPair.publicKey);
  const wrappingKey = await deriveWrappingKey(ephemeralKeyPair.privateKey, recipient.publicKeyJwk, ["encrypt"]);
  const wrapIv = crypto.getRandomValues(new Uint8Array(12));
  const delivery = { authorizationId, destination, recipientInstitution: institution, recipientEmail: email, deliveryNonce: Number(deliveryNonce), transactionHash };
  const wrappedDocumentKey = await crypto.subtle.encrypt({ name: "AES-GCM", iv: wrapIv, additionalData: binding({ ...delivery, documentHash: record.secureDocument.documentHash }) }, wrappingKey, documentKeyBytes);
  const envelope = {
    ...delivery,
    recipientKeyId: recipient.keyId,
    ephemeralPublicKey,
    wrappedDocumentKey: bytesToBase64(new Uint8Array(wrappedDocumentKey)),
    wrapIv: bytesToBase64(wrapIv),
    secureDocument: { documentHash: record.secureDocument.documentHash, payloadIv: record.secureDocument.payloadIv, encryptedPayload: record.secureDocument.encryptedPayload },
  };
  const payload = { ...envelope, reference: authorizationId, credentialId, authorizationId, transcriptHash: record.transcriptHash, documentHash: record.secureDocument.documentHash };
  const originalHash = await sha256(new TextEncoder().encode(JSON.stringify(payload)));
  if (mode === "generate") return { payload, originalHash, recipientKeyId: recipient.keyId, privateKeyExportable: recipient.privateKey.extractable };
  const uploadResponse = await fetch("/api/relay", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ reference: authorizationId, payload }) });
  const uploadBody = await uploadResponse.json();
  if (!uploadResponse.ok) throw new Error(`Encrypted relay upload failed (${uploadResponse.status}): ${JSON.stringify(uploadBody)}`);
  const retrieveResponse = await fetch(`/api/relay?reference=${encodeURIComponent(authorizationId)}`);
  const retrieveBody = await retrieveResponse.json();
  if (!retrieveResponse.ok) throw new Error(`Encrypted relay retrieval failed (${retrieveResponse.status}): ${JSON.stringify(retrieveBody)}`);
  const retrievedHash = await sha256(new TextEncoder().encode(JSON.stringify(retrieveBody.payload)));
  if (originalHash !== retrievedHash) throw new Error(`Retrieved payload hash mismatch: ${originalHash} != ${retrievedHash}`);
  return { upload: uploadBody, retrieval: retrieveBody, originalHash, retrievedHash, recipientKeyId: recipient.keyId, privateKeyExportable: recipient.privateKey.extractable };
}

async function clickAndWait(page, label, expected, timeout = 16000) {
  await page.evaluate((buttonLabel) => {
    const button = [...document.querySelectorAll("button")].find((node) => node.textContent?.includes(buttonLabel));
    if (!button) throw new Error(`Could not find button: ${buttonLabel}`);
    button.click();
  }, label);
  const started = Date.now();
  while (Date.now() - started < timeout) {
    const body = await page.evaluate(() => document.body.innerText);
    if (body.includes(expected)) return body;
    await sleep(300);
  }
  throw new Error(`Timed out waiting for ${expected}`);
}

async function main() {
  const required = ["TRANSCRIPTA_AUTHORIZATION_ID", "TRANSCRIPTA_DESTINATION", "TRANSCRIPTA_DELIVERY_NONCE", "TRANSCRIPTA_DELIVERY_TX"];
  for (const name of required) if (!process.env[name]) throw new Error(`${name} is required.`);
  const page = new BrowserPage(await browserTarget());
  await page.connect();
  await page.navigate(`${APP}/portal?workspace=graduate&section=deliveries`);
  const uploaded = await page.evaluate(uploadAndVerify, process.env.TRANSCRIPTA_AUTHORIZATION_ID, process.env.TRANSCRIPTA_DESTINATION, process.env.TRANSCRIPTA_DELIVERY_NONCE, process.env.TRANSCRIPTA_DELIVERY_TX, "Eastlake Graduate School", "records@eastlake.example", process.env.TRANSCRIPTA_UPLOAD_MODE ?? "upload", process.env.TRANSCRIPTA_CREDENTIAL_ID);
  if (process.env.TRANSCRIPTA_UPLOAD_MODE === "generate") {
    const { writeFile } = await import("node:fs/promises");
    await writeFile(process.env.TRANSCRIPTA_ENVELOPE_OUT ?? "/private/tmp/transcripta-envelope.json", JSON.stringify(uploaded.payload), { mode: 0o600 });
    console.log(JSON.stringify({ originalHash: uploaded.originalHash, recipientKeyId: uploaded.recipientKeyId, privateKeyExportable: uploaded.privateKeyExportable, envelopeFile: process.env.TRANSCRIPTA_ENVELOPE_OUT ?? "/private/tmp/transcripta-envelope.json" }, null, 2));
    page.socket.close();
    return;
  }
  await page.navigate(`${APP}/verify?reference=${encodeURIComponent(process.env.TRANSCRIPTA_AUTHORIZATION_ID)}`);
  const verifiedBody = await clickAndWait(page, "Verify and retrieve", "Integrity and authorization checks passed");
  await page.evaluate(() => { localStorage.setItem("verifigate.universityServiceAvailable", "false"); });
  await page.navigate(`${APP}/verify?reference=${encodeURIComponent(process.env.TRANSCRIPTA_AUTHORIZATION_ID)}`);
  const outageBody = await clickAndWait(page, "Verify and retrieve", "Integrity and authorization checks passed");
  const outageShown = outageBody.includes("University service unavailable");
  await page.evaluate(() => { localStorage.setItem("verifigate.universityServiceAvailable", "true"); });
  console.log(JSON.stringify({
    ...uploaded,
    verificationReference: process.env.TRANSCRIPTA_AUTHORIZATION_ID,
    verificationPassed: verifiedBody.includes("Integrity and authorization checks passed"),
    universityOutageVerificationPassed: outageShown,
    keyInReferenceUrl: new URL(`${APP}/verify?reference=${process.env.TRANSCRIPTA_AUTHORIZATION_ID}`).searchParams.has("key"),
  }, null, 2));
  page.socket.close();
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
