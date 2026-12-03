import { keccak256, stringToHex, type Hex } from "viem";
import {
  DEMO_INSTITUTION_ID,
  normalizeMatriculationNumber,
} from "./academic-identity";
import type {
  AcademicRecord,
  CourseRow,
  DeliveryRecord,
} from "./secure-record";
import type { RequestIssue, TranscriptRequest } from "./request-state";

export const DEMO_HISTORY_KEY = "transcripta.seeded-history.v2";
export const DEMO_GRADUATE_MATRICULATION = "CFU-2026-0001";

type SeededDemoState = {
  records: AcademicRecord[];
  requests: TranscriptRequest[];
};
let seededDemoCache: SeededDemoState | undefined;

const firstNames = [
  "Adaeze",
  "Chinedu",
  "Fatima",
  "Ifeoma",
  "Kelechi",
  "Mariam",
  "Nnamdi",
  "Oluwaseun",
  "Tolu",
  "Yusuf",
];
const surnames = [
  "Nwosu",
  "Okafor",
  "Bello",
  "Adeyemi",
  "Eze",
  "Ibrahim",
  "Akinwale",
  "Mensah",
  "Obi",
  "Danladi",
];
const programmes = [
  ["Faculty of Computing", "Computer Science", "BSc Computer Science"],
  [
    "Faculty of Engineering",
    "Electrical Engineering",
    "BEng Electrical Engineering",
  ],
  ["Faculty of Business", "Accounting", "BSc Accounting"],
  ["Faculty of Social Sciences", "Economics", "BSc Economics"],
  ["Faculty of Arts", "Mass Communication", "BA Mass Communication"],
  ["Faculty of Health Sciences", "Public Health", "BSc Public Health"],
] as const;
const destinations = [
  ["University of Lagos", "Graduate Admissions"],
  ["University of Ibadan", "Postgraduate School"],
  ["WES Evaluation Services", "Credential Review"],
  ["University of Ghana", "International Admissions"],
  ["Covenant University", "Registry"],
  ["Federal University of Technology", "Admissions Office"],
] as const;

function hash(label: string): Hex {
  return keccak256(stringToHex(`transcripta-seeded-history|${label}`));
}

function address(label: string) {
  return `0x${hash(label).slice(-40)}`;
}

function dateInCurrentMonth(index: number) {
  const now = new Date();
  const monthDay = Math.max(
    1,
    Math.min(now.getDate(), 1 + (index % Math.max(now.getDate(), 1))),
  );
  return new Date(
    now.getFullYear(),
    now.getMonth(),
    monthDay,
    8 + (index % 10),
    (index * 7) % 60,
    0,
  ).toISOString();
}

function coursesFor(index: number): CourseRow[] {
  const code = 100 + (index % 6) * 100;
  return [
    {
      code: `${String.fromCharCode(67 + (index % 3))}${code}`,
      title: "Foundations of the Discipline",
      units: 3,
      grade: "A",
      session: "2022/2023",
      semester: "First",
    },
    {
      code: `${String.fromCharCode(67 + (index % 3))}${code + 1}`,
      title: "Research Methods",
      units: 3,
      grade: index % 5 === 0 ? "B" : "A",
      session: "2023/2024",
      semester: "Second",
    },
    {
      code: `${String.fromCharCode(67 + (index % 3))}${code + 2}`,
      title: "Professional Practice",
      units: 2,
      grade: "B",
      session: "2024/2025",
      semester: "First",
    },
  ];
}

function recordFor(index: number): AcademicRecord {
  const [faculty, department, programme] =
    programmes[index % programmes.length];
  const studentName = `${firstNames[index % firstNames.length]} ${surnames[Math.floor(index / firstNames.length) % surnames.length]}`;
  const matriculationNumber = `CFU-${2026 - (index % 7)}-${String(index + 1).padStart(4, "0")}`;
  const createdAt = new Date(
    2020 + (index % 7),
    (index * 5) % 12,
    10 + (index % 17),
    10,
    0,
    0,
  ).toISOString();
  const documentHash = hash(`document|${matriculationNumber}`);
  const record: AcademicRecord = {
    institutionId: DEMO_INSTITUTION_ID,
    credentialId: hash(`credential|${matriculationNumber}`),
    transcriptHash: documentHash,
    studentName,
    matriculationNumber,
    faculty,
    department,
    programme,
    admissionYear: String(2022 - (index % 7)),
    graduationYear: String(2026 - (index % 7)),
    degreeClassification:
      index % 4 === 0 ? "First Class" : "Second Class Upper",
    courses: coursesFor(index),
    recipientAddress: address(`student|${matriculationNumber}`),
    createdAt,
    secureDocument: {
      documentHash,
      payloadIv: `seeded-iv-${index}`,
      encryptedPayload: `seeded-ciphertext-${index}`,
      appWrappedKey: `seeded-wrapped-key-${index}`,
      appWrapIv: `seeded-wrap-iv-${index}`,
    },
    deliveries: [],
    historicalEvidence: {
      evidenceLabel: "Reported historical evidence",
      sourceSystem: "Cedarfield University Student Information System",
      faculty,
      department,
      originalHod: `Dr. ${surnames[(index + 2) % surnames.length]}`,
      originalDean: `Prof. ${surnames[(index + 4) % surnames.length]}`,
      originalRegistrar: "Mrs. Grace Okoro",
      senateDate: `${2025 - (index % 3)}-11-18`,
      senateReference: `SENATE/CFU/${2025 - (index % 3)}/${String(index + 1).padStart(4, "0")}`,
      sourceRecordReference: `SIS/CFU/${matriculationNumber}`,
      importedBy: "Cedarfield University Registry",
      supportingDocumentNames:
        "Senate result list; signed faculty approval sheet",
    },
    certification: {
      status: "certified",
      evidenceHash: hash(`evidence|${matriculationNumber}`),
      certifiedBy:
        "Cedarfield University Registry · seeded demonstration history",
      certifiedAt: createdAt,
    },
    recordStatus: "certified",
    seeded: true,
  };
  return record;
}

function requestFor(index: number, record?: AcademicRecord): TranscriptRequest {
  const isDelivered = index < 386;
  const issueByIndex: Record<number, [RequestIssue, string]> = {
    386: [
      "academic_record_not_found",
      "Locate and register the graduate's academic record.",
    ],
    387: [
      "academic_record_not_found",
      "Locate and register the graduate's academic record.",
    ],
    388: [
      "academic_record_incomplete",
      "The historical record is missing a graduation result attachment.",
    ],
    389: [
      "unresolved_delivery_failure",
      "The encrypted delivery replica has not acknowledged this request.",
    ],
    390: [
      "destination_correction_requested",
      "The graduate requested a correction to the receiving institution.",
    ],
  };
  const [institution, department] = destinations[index % destinations.length];
  const requestId = hash(`request|${index}`);
  const createdAt = dateInCurrentMonth(index);
  const issue = issueByIndex[index];
  return {
    requestId,
    credentialId: record?.credentialId,
    studentName:
      record?.studentName ??
      `${firstNames[index % firstNames.length]} ${surnames[(index + 3) % surnames.length]}`,
    matriculationNumber:
      record?.matriculationNumber ??
      `CFU-${2026 - (index % 7)}-${String(index + 1).padStart(4, "0")}`,
    programme: record?.programme ?? programmes[index % programmes.length][2],
    graduationYear: record?.graduationYear ?? String(2026 - (index % 7)),
    recipientInstitution: institution,
    recipientDepartment: department,
    recipientEmail: `records+${String(index + 1).padStart(4, "0")}@${institution.toLowerCase().replaceAll(" ", "-")}.example`,
    institutionReference: `CFU/TR/${new Date(createdAt).getFullYear()}/${String(index + 1).padStart(4, "0")}`,
    applicationReference: `CFU-REQ-${new Date(createdAt).getFullYear()}-${String(index + 1).padStart(4, "0")}`,
    deliveryMethod: "local-test-transport",
    status: isDelivered ? "delivered" : "action_required",
    paymentStatus: "local_test_confirmed",
    paymentAmountWei: "0",
    displayAmountNgn: 15_000,
    settlement: "seeded-history",
    seeded: true,
    authorizationId: isDelivered ? hash(`authorization|${index}`) : undefined,
    deliveryTransactionHash: isDelivered
      ? hash(`delivery-tx|${index}`)
      : undefined,
    issue: issue?.[0],
    issueDetail: issue?.[1],
    retryCount: 0,
    createdAt,
    updatedAt: createdAt,
  };
}

function createSeededHistory(): SeededDemoState {
  const records = Array.from({ length: 1250 }, (_, index) => recordFor(index));
  records[388].recordStatus = "incomplete";
  records[388].certification = { status: "awaiting-certification" };
  const requests = Array.from({ length: 391 }, (_, index) =>
    requestFor(index, index < 386 || index >= 388 ? records[index] : undefined),
  );
  for (let index = 0; index < 386; index += 1) {
    const request = requests[index];
    const record = records[index];
    const [institution, department] = destinations[index % destinations.length];
    const delivery: DeliveryRecord = {
      requestId: request.requestId,
      authorizationId: request.authorizationId!,
      destination: address(`destination|${index}`) as Hex,
      recipientKeyId: hash(`recipient-key|${index}`),
      recipientInstitution: institution,
      recipientDepartment: department,
      recipientEmail: request.recipientEmail,
      applicationReference: request.applicationReference,
      deliveryNonce: index + 1,
      transactionHash: request.deliveryTransactionHash!,
      relayStatus: "accepted",
      transport: "local-test-transport",
      accessStatus: "available",
      createdAt: request.createdAt,
      seeded: true,
    };
    record.deliveries.push(delivery);
  }
  return { records, requests };
}

export function loadSeededDemoState(): SeededDemoState {
  if (typeof window === "undefined") return { records: [], requests: [] };
  if (seededDemoCache) return seededDemoCache;
  try {
    const existing = window.localStorage.getItem(DEMO_HISTORY_KEY);
    if (existing) {
      const parsed = JSON.parse(existing) as SeededDemoState;
      seededDemoCache = {
        ...parsed,
        records: parsed.records.map((record) => ({
          ...record,
          institutionId: record.institutionId ?? DEMO_INSTITUTION_ID,
          matriculationNumber: normalizeMatriculationNumber(
            record.matriculationNumber,
          ),
        })),
      };
      window.localStorage.setItem(
        DEMO_HISTORY_KEY,
        JSON.stringify(seededDemoCache),
      );
      return seededDemoCache;
    }
  } catch {
    // Regenerate a clean local history below.
  }
  const created = createSeededHistory();
  window.localStorage.setItem(DEMO_HISTORY_KEY, JSON.stringify(created));
  seededDemoCache = created;
  return created;
}

export function saveSeededDemoState(state: SeededDemoState) {
  seededDemoCache = state;
  if (typeof window !== "undefined")
    window.localStorage.setItem(DEMO_HISTORY_KEY, JSON.stringify(state));
}

export function loadDemoAwareRecords(liveRecords: AcademicRecord[]) {
  return [
    ...loadSeededDemoState().records,
    ...liveRecords.filter((record) => !record.seeded),
  ];
}

export function loadDemoAwareRequests(liveRequests: TranscriptRequest[]) {
  return [
    ...loadSeededDemoState().requests,
    ...liveRequests.filter((request) => !request.seeded),
  ];
}

export function updateDemoRequest(
  requestId: Hex,
  update: Partial<TranscriptRequest>,
) {
  const state = loadSeededDemoState();
  const index = state.requests.findIndex(
    (request) => request.requestId.toLowerCase() === requestId.toLowerCase(),
  );
  if (index < 0) return undefined;
  state.requests[index] = {
    ...state.requests[index],
    ...update,
    updatedAt: new Date().toISOString(),
  };
  saveSeededDemoState(state);
  return state.requests[index];
}

export function updateAnyRequest(
  requestId: Hex,
  update: Partial<TranscriptRequest>,
  liveUpdater: (
    id: Hex,
    patch: Partial<TranscriptRequest>,
  ) => TranscriptRequest | undefined,
) {
  const seeded = updateDemoRequest(requestId, update);
  return seeded ?? liveUpdater(requestId, update);
}
