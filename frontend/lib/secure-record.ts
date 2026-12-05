import type { Hex } from "viem";
import {
  DEMO_INSTITUTION_ID,
  academicRecordIdentityKey,
  normalizeMatriculationNumber,
} from "./academic-identity";

export type CourseRow = {
  code: string;
  title: string;
  units: number;
  grade: string;
  session: string;
  semester: string;
};

export type SecureDocument = {
  documentHash: Hex;
  payloadIv: string;
  encryptedPayload: string;
  appWrappedKey: string;
  appWrapIv: string;
};

type DeliverySecureDocument = Pick<
  SecureDocument,
  "documentHash" | "payloadIv" | "encryptedPayload"
>;

export type DeliveryRecord = {
  requestId?: Hex;
  authorizationId: Hex;
  destination: Hex;
  recipientKeyId: Hex;
  recipientInstitution: string;
  recipientDepartment?: string;
  recipientEmail: string;
  destinationCountry?: string;
  destinationType?: string;
  purpose?: string;
  applicationReference?: string;
  deliveryNonce: number;
  transactionHash: Hex;
  relayStatus: "accepted" | "failed";
  transport: "local-test-transport" | "external-email-pending";
  dispatchStatus?: "accepted" | "failed";
  notificationStatus?: "local-test-preview" | "external-email-pending";
  operationType?:
    | "delivery_authorization"
    | "paid_request_delivery_authorization";
  officialTapeOutProcessor?: string;
  officialTapeOutCircuitId?: string;
  gasUsed?: string;
  blockNumber?: string;
  accessStatus?: "available" | "revoked";
  accessedAt?: string;
  downloadedAt?: string;
  createdAt: string;
  seeded?: boolean;
};

export type HistoricalApprovalEvidence = {
  evidenceLabel: "Reported historical evidence";
  sourceSystem: string;
  faculty: string;
  department: string;
  originalHod: string;
  originalDean: string;
  originalRegistrar: string;
  senateDate: string;
  senateReference: string;
  sourceRecordReference: string;
  importedBy: string;
  supportingDocumentNames: string;
};

export type CertificationRecord = {
  status: "certified" | "awaiting-certification" | "revoked";
  evidenceHash?: Hex;
  certifiedBy?: string;
  certifiedAt?: string;
};

export type AcademicRecord = {
  institutionId: string;
  credentialId: Hex;
  transcriptHash: Hex;
  studentName: string;
  matriculationNumber: string;
  faculty: string;
  department: string;
  programme: string;
  admissionYear: string;
  graduationYear: string;
  degreeClassification: string;
  courses: CourseRow[];
  recipientAddress: string;
  createdAt: string;
  secureDocument: SecureDocument;
  deliveries: DeliveryRecord[];
  historicalEvidence?: HistoricalApprovalEvidence;
  certification?: CertificationRecord;
  recordStatus?:
    | "certified"
    | "incomplete"
    | "disputed"
    | "awaiting-certification"
    | "revoked";
  seeded?: boolean;
};

const RECORDS_KEY = "verifigate.records.v3";
const SELECTED_KEY = "verifigate.selectedCredential.v3";
const APP_KEY = "verifigate.local.document-key.v1";
const RECIPIENT_KEY_DB = "verifigate.recipient-identity.v1";

const gradePoints: Record<string, number> = {
  A: 5,
  B: 4,
  C: 3,
  D: 2,
  E: 1,
  F: 0,
};

export function calculateAcademicTotals(courses: CourseRow[]) {
  const totalUnits = courses.reduce(
    (sum, course) => sum + (Number.isFinite(course.units) ? course.units : 0),
    0,
  );
  const qualityPoints = courses.reduce(
    (sum, course) =>
      sum + (gradePoints[course.grade.toUpperCase()] ?? 0) * course.units,
    0,
  );
  const cgpa = totalUnits > 0 ? qualityPoints / totalUnits : 0;
  return {
    totalUnits,
    qualityPoints,
    cgpa,
    classification: classificationForCgpa(cgpa),
  };
}

export function classificationForCgpa(cgpa: number) {
  if (cgpa >= 4.5) return "First Class";
  if (cgpa >= 3.5) return "Second Class Upper";
  if (cgpa >= 2.5) return "Second Class Lower";
  if (cgpa >= 1.5) return "Third Class";
  return cgpa > 0 ? "Pass" : "Not calculated";
}

export function loadRecords(): AcademicRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const value = window.localStorage.getItem(RECORDS_KEY);
    if (!value) return [];
    const records = JSON.parse(value) as AcademicRecord[];
    const normalized = records.map((record) => ({
      ...record,
      institutionId: record.institutionId ?? DEMO_INSTITUTION_ID,
      matriculationNumber: normalizeMatriculationNumber(
        record.matriculationNumber,
      ),
      deliveries: record.deliveries.map((delivery) => {
        const { accessKey: _legacyAccessKey, ...withoutLegacyKey } =
          delivery as DeliveryRecord & { accessKey?: string };
        return {
          ...withoutLegacyKey,
          transport:
            (withoutLegacyKey as Partial<DeliveryRecord>).transport ??
            "local-test-transport",
        } as DeliveryRecord;
      }),
    }));
    if (JSON.stringify(normalized) !== value)
      window.localStorage.setItem(RECORDS_KEY, JSON.stringify(normalized));
    return normalized;
  } catch {
    return [];
  }
}

export function saveRecords(records: AcademicRecord[]) {
  if (typeof window !== "undefined")
    window.localStorage.setItem(RECORDS_KEY, JSON.stringify(records));
}

export function saveRecord(record: AcademicRecord) {
  const records = loadRecords();
  const identity = academicRecordIdentityKey(
    record.institutionId,
    record.matriculationNumber,
  );
  const duplicate = records.find(
    (item) =>
      item.credentialId.toLowerCase() !== record.credentialId.toLowerCase() &&
      academicRecordIdentityKey(
        item.institutionId,
        item.matriculationNumber,
      ) === identity,
  );
  if (duplicate) {
    throw new DuplicateAcademicRecordError(duplicate);
  }
  const withoutCurrent = records.filter(
    (item) =>
      item.credentialId.toLowerCase() !== record.credentialId.toLowerCase(),
  );
  withoutCurrent.unshift({
    ...record,
    matriculationNumber: normalizeMatriculationNumber(
      record.matriculationNumber,
    ),
  });
  saveRecords(withoutCurrent);
  selectCredential(record.credentialId);
}

export class DuplicateAcademicRecordError extends Error {
  existingRecord: AcademicRecord;

  constructor(existingRecord: AcademicRecord) {
    super(
      `Academic record identity already exists for ${existingRecord.studentName} (${existingRecord.matriculationNumber}). Open the existing record instead of creating a duplicate.`,
    );
    this.name = "DuplicateAcademicRecordError";
    this.existingRecord = existingRecord;
  }
}

export function recordsWithIdentity(
  records: AcademicRecord[],
  institutionId: string,
  matriculationNumber: string,
) {
  const identity = academicRecordIdentityKey(
    institutionId,
    matriculationNumber,
  );
  return records.filter(
    (record) =>
      academicRecordIdentityKey(
        record.institutionId,
        record.matriculationNumber,
      ) === identity,
  );
}

export function selectCredential(credentialId: Hex) {
  if (typeof window !== "undefined")
    window.localStorage.setItem(SELECTED_KEY, credentialId);
}

export function selectedCredential() {
  if (typeof window === "undefined") return undefined;
  return (window.localStorage.getItem(SELECTED_KEY) as Hex | null) ?? undefined;
}

function bytesToBase64(bytes: Uint8Array) {
  let binary = "";
  const chunk = 0x8000;
  for (let index = 0; index < bytes.length; index += chunk)
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk));
  return btoa(binary);
}

export function base64ToBytes(value: string) {
  const binary = atob(value);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function bytesToBase64Url(bytes: Uint8Array) {
  return bytesToBase64(bytes)
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
}

export function base64UrlToBytes(value: string) {
  const padded =
    value.replaceAll("-", "+").replaceAll("_", "/") +
    "===".slice((value.length + 3) % 4);
  return base64ToBytes(padded);
}

async function sha256(bytes: Uint8Array): Promise<Hex> {
  const digest = await crypto.subtle.digest("SHA-256", bytes as BufferSource);
  return `0x${Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("")}` as Hex;
}

async function getAppKey() {
  let encoded = window.localStorage.getItem(APP_KEY);
  if (!encoded) {
    encoded = bytesToBase64(crypto.getRandomValues(new Uint8Array(32)));
    window.localStorage.setItem(APP_KEY, encoded);
  }
  return crypto.subtle.importKey(
    "raw",
    base64ToBytes(encoded),
    { name: "AES-GCM" },
    false,
    ["encrypt", "decrypt"],
  );
}

type RecipientIdentity = {
  privateKey: CryptoKey;
  publicKeyJwk: JsonWebKey;
  keyId: Hex;
};

function openRecipientKeyDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(RECIPIENT_KEY_DB, 1);
    request.onupgradeneeded = () =>
      request.result.createObjectStore("identity");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(
        request.error ?? new Error("Recipient key storage is unavailable."),
      );
  });
}

function idbRequest<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("Recipient key storage failed."));
  });
}

async function getRecipientIdentity(): Promise<RecipientIdentity> {
  const database = await openRecipientKeyDb();
  const existing = await idbRequest<RecipientIdentity | undefined>(
    database
      .transaction("identity", "readonly")
      .objectStore("identity")
      .get("recipient"),
  );
  if (existing) {
    database.close();
    return existing;
  }
  const keyPair = await crypto.subtle.generateKey(
    { name: "ECDH", namedCurve: "P-256" },
    false,
    ["deriveKey"],
  );
  const publicKeyJwk = await crypto.subtle.exportKey("jwk", keyPair.publicKey);
  const keyId = await sha256(
    new TextEncoder().encode(
      `verifigate-recipient-key-v1|${JSON.stringify(publicKeyJwk)}`,
    ),
  );
  const identity = {
    privateKey: keyPair.privateKey,
    publicKeyJwk,
    keyId,
  } satisfies RecipientIdentity;
  await idbRequest(
    database
      .transaction("identity", "readwrite")
      .objectStore("identity")
      .put(identity, "recipient"),
  );
  database.close();
  return identity;
}

export async function getRecipientKeyId() {
  return (await getRecipientIdentity()).keyId;
}

async function deriveWrappingKey(
  privateKey: CryptoKey,
  peerPublicKeyJwk: JsonWebKey,
  usages: KeyUsage[],
) {
  const peerPublicKey = await crypto.subtle.importKey(
    "jwk",
    peerPublicKeyJwk,
    { name: "ECDH", namedCurve: "P-256" },
    false,
    [],
  );
  return crypto.subtle.deriveKey(
    { name: "ECDH", public: peerPublicKey },
    privateKey,
    { name: "AES-GCM", length: 256 },
    false,
    usages,
  );
}

function deliveryBinding(value: Record<string, unknown>) {
  return new TextEncoder().encode(
    `${String(value.authorizationId)}|${String(value.destination)}|${String(value.documentHash)}`,
  );
}

function pdfSafe(value: string) {
  return value
    .replaceAll("\\", "\\\\")
    .replaceAll("(", "\\(")
    .replaceAll(")", "\\)")
    .replaceAll(/[^\x20-\x7E]/g, " ");
}

export function createTranscriptPdf(
  record: Omit<
    AcademicRecord,
    "secureDocument" | "deliveries" | "transcriptHash"
  >,
) {
  const totals = calculateAcademicTotals(record.courses);
  const lines = [
    record.institutionId === DEMO_INSTITUTION_ID
      ? "CEDARFIELD UNIVERSITY"
      : record.institutionId.replaceAll("-", " ").toUpperCase(),
    "OFFICE OF THE UNIVERSITY REGISTRAR",
    "OFFICIAL ACADEMIC TRANSCRIPT",
    "",
    `Student: ${record.studentName}`,
    `Matriculation number: ${record.matriculationNumber}`,
    `Faculty: ${record.faculty}`,
    `Department: ${record.department}`,
    `Programme: ${record.programme}`,
    `Admission: ${record.admissionYear}    Graduation: ${record.graduationYear}`,
    "",
    "COURSE CODE     COURSE TITLE                         UNITS  GRADE  SESSION",
    ...record.courses.map(
      (course) =>
        `${course.code.padEnd(14)}${course.title.padEnd(38).slice(0, 38)}${String(course.units).padStart(5)}   ${course.grade.padEnd(5)}${course.session}`,
    ),
    "",
    `Total credit units: ${totals.totalUnits}`,
    `CGPA: ${totals.cgpa.toFixed(2)} / 5.00`,
    `Degree classification: ${record.degreeClassification || totals.classification}`,
    "",
    "This fictional transcript is protected by the Transcripta local demonstration.",
    "",
    "RECORD ORIGIN",
    `Source system: ${record.historicalEvidence?.sourceSystem || "Institutional record office"}`,
    `Evidence status: ${record.historicalEvidence?.evidenceLabel || "No historical evidence supplied"}`,
    `Source record reference: ${record.historicalEvidence?.sourceRecordReference || "Not supplied"}`,
    `Senate reference: ${record.historicalEvidence?.senateReference || "Not supplied"}`,
  ];
  const stream = [
    "BT",
    "/F1 11 Tf",
    "72 755 Td",
    ...lines.flatMap((line, index) => [
      index === 0 ? "/F1 16 Tf" : "/F1 10 Tf",
      `(${pdfSafe(line)}) Tj`,
      "0 -18 Td",
    ]),
    "ET",
  ].join(" ");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.slice(1).forEach((offset) => {
    pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  });
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new TextEncoder().encode(pdf);
}

export async function createSecureDocument(
  record: Omit<
    AcademicRecord,
    "secureDocument" | "deliveries" | "transcriptHash"
  >,
) {
  const pdfBytes = createTranscriptPdf(record);
  const documentHash = await sha256(pdfBytes);
  const documentKeyBytes = crypto.getRandomValues(new Uint8Array(32));
  const documentKey = await crypto.subtle.importKey(
    "raw",
    documentKeyBytes,
    { name: "AES-GCM" },
    false,
    ["encrypt", "decrypt"],
  );
  const payloadIv = crypto.getRandomValues(new Uint8Array(12));
  const encryptedPayload = await crypto.subtle.encrypt(
    {
      name: "AES-GCM",
      iv: payloadIv,
      additionalData: new TextEncoder().encode(documentHash),
    },
    documentKey,
    new TextEncoder().encode(
      JSON.stringify({ record, pdf: bytesToBase64(pdfBytes) }),
    ),
  );
  const appWrapIv = crypto.getRandomValues(new Uint8Array(12));
  const appWrappedKey = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: appWrapIv },
    await getAppKey(),
    documentKeyBytes,
  );
  return {
    documentHash,
    payloadIv: bytesToBase64(payloadIv),
    encryptedPayload: bytesToBase64(new Uint8Array(encryptedPayload)),
    appWrappedKey: bytesToBase64(new Uint8Array(appWrappedKey)),
    appWrapIv: bytesToBase64(appWrapIv),
  } satisfies SecureDocument;
}

async function openDocumentKey(document: SecureDocument) {
  const bytes = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: base64ToBytes(document.appWrapIv) },
    await getAppKey(),
    base64ToBytes(document.appWrappedKey),
  );
  return new Uint8Array(bytes);
}

export async function createDeliveryEnvelope(
  record: AcademicRecord,
  delivery: Omit<
    DeliveryRecord,
    "recipientKeyId" | "relayStatus" | "createdAt"
  >,
) {
  const documentKeyBytes = await openDocumentKey(record.secureDocument);
  const recipient = await getRecipientIdentity();
  const ephemeralKeyPair = await crypto.subtle.generateKey(
    { name: "ECDH", namedCurve: "P-256" },
    false,
    ["deriveKey"],
  );
  const ephemeralPublicKey = await crypto.subtle.exportKey(
    "jwk",
    ephemeralKeyPair.publicKey,
  );
  const wrappingKey = await deriveWrappingKey(
    ephemeralKeyPair.privateKey,
    recipient.publicKeyJwk,
    ["encrypt"],
  );
  const wrapIv = crypto.getRandomValues(new Uint8Array(12));
  const documentHash = record.secureDocument.documentHash;
  const wrappedDocumentKey = await crypto.subtle.encrypt(
    {
      name: "AES-GCM",
      iv: wrapIv,
      additionalData: deliveryBinding({ ...delivery, documentHash }),
    },
    wrappingKey,
    documentKeyBytes,
  );
  // Keep routing and audit identifiers available to the relay, but do not
  // publish recipient contact details, purpose or application references in
  // the bearer-accessible envelope. Those values remain in the institution's
  // local delivery record; the transcript itself remains encrypted.
  const envelope = {
    requestId: delivery.requestId,
    authorizationId: delivery.authorizationId,
    destination: delivery.destination,
    deliveryNonce: delivery.deliveryNonce,
    transactionHash: delivery.transactionHash,
    transport: delivery.transport,
    recipientInstitution: delivery.recipientInstitution,
    recipientKeyId: recipient.keyId,
    ephemeralPublicKey,
    wrappedDocumentKey: bytesToBase64(new Uint8Array(wrappedDocumentKey)),
    wrapIv: bytesToBase64(wrapIv),
    secureDocument: {
      documentHash,
      payloadIv: record.secureDocument.payloadIv,
      encryptedPayload: record.secureDocument.encryptedPayload,
    } satisfies DeliverySecureDocument,
  };
  return { recipientKeyId: recipient.keyId, envelope };
}

export async function decryptDeliveryEnvelope(
  envelope: Record<string, unknown>,
) {
  const recipient = await getRecipientIdentity();
  if (
    String(envelope.recipientKeyId).toLowerCase() !==
    recipient.keyId.toLowerCase()
  )
    throw new Error(
      "This recipient device does not hold the key for this delivery.",
    );
  const document = envelope.secureDocument as DeliverySecureDocument;
  const wrappingKey = await deriveWrappingKey(
    recipient.privateKey,
    envelope.ephemeralPublicKey as JsonWebKey,
    ["decrypt"],
  );
  let documentKeyBytes: ArrayBuffer;
  try {
    documentKeyBytes = await crypto.subtle.decrypt(
      {
        name: "AES-GCM",
        iv: base64ToBytes(String(envelope.wrapIv)),
        additionalData: deliveryBinding(envelope),
      },
      wrappingKey,
      base64ToBytes(String(envelope.wrappedDocumentKey)),
    );
  } catch {
    throw new Error(
      "The recipient key could not decrypt this delivery envelope.",
    );
  }
  const documentKey = await crypto.subtle.importKey(
    "raw",
    documentKeyBytes,
    { name: "AES-GCM" },
    false,
    ["decrypt"],
  );
  let plaintext: ArrayBuffer;
  try {
    plaintext = await crypto.subtle.decrypt(
      {
        name: "AES-GCM",
        iv: base64ToBytes(document.payloadIv),
        additionalData: new TextEncoder().encode(document.documentHash),
      },
      documentKey,
      base64ToBytes(document.encryptedPayload),
    );
  } catch {
    throw new Error("The encrypted transcript failed authentication.");
  }
  const payload = JSON.parse(new TextDecoder().decode(plaintext)) as {
    record: Omit<AcademicRecord, "secureDocument" | "deliveries">;
    pdf: string;
  };
  const pdfBytes = base64ToBytes(payload.pdf);
  const hash = await sha256(pdfBytes);
  if (hash.toLowerCase() !== String(envelope.documentHash).toLowerCase())
    throw new Error(
      "The downloaded transcript hash does not match the approved credential.",
    );
  return { record: payload.record, pdfBytes, documentHash: hash };
}

export function downloadBytes(
  bytes: Uint8Array,
  fileName: string,
  mime = "application/pdf",
) {
  const blob = new Blob([bytes as BlobPart], { type: mime });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = fileName;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export function demoRecordFromConfig(
  credentialId: Hex,
  recipientAddress: string,
): AcademicRecord {
  return {
    institutionId: DEMO_INSTITUTION_ID,
    credentialId,
    transcriptHash: "0x" as Hex,
    studentName: "Amara Okafor",
    matriculationNumber: "CFU-2026-0001",
    faculty: "Faculty of Computing",
    department: "Computer Science",
    programme: "BSc Computer Science",
    admissionYear: "2022",
    graduationYear: "2026",
    degreeClassification: "First Class",
    courses: [
      {
        code: "CSC401",
        title: "Distributed Systems",
        units: 3,
        grade: "A",
        session: "2025/2026",
        semester: "First",
      },
      {
        code: "CSC415",
        title: "Secure Software Engineering",
        units: 3,
        grade: "A",
        session: "2025/2026",
        semester: "First",
      },
    ],
    recipientAddress,
    createdAt: new Date().toISOString(),
    secureDocument: {
      documentHash: "0x" as Hex,
      payloadIv: "",
      encryptedPayload: "",
      appWrappedKey: "",
      appWrapIv: "",
    },
    deliveries: [],
    recordStatus: "awaiting-certification",
    certification: { status: "awaiting-certification" },
  };
}
