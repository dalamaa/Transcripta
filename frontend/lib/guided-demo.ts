import { canonicalContinuityManifest } from "./presentation-continuity";
import { createTranscriptPdf } from "./secure-record";

export const guide = canonicalContinuityManifest.scenarioA;
export const DEMO_STORAGE_KEY = "transcripta.guided-demo.v1";

export type GuidedState = {
  step: number;
  highestStep: number;
  recordSelected: boolean;
  destination: string;
  paymentConfirmed: boolean;
  requestOpened: boolean;
  notificationOpened: boolean;
  verified: boolean;
  downloaded: boolean;
  altered: boolean;
  alteredRejected: boolean;
  integrityCompleted: boolean;
  correctionExplored: boolean;
  historyViewed: boolean;
  tapeoutEvaluated: boolean;
  originalDigest: string;
};

export function initialGuidedState(): GuidedState {
  return {
    step: 0,
    highestStep: 0,
    recordSelected: false,
    destination: "",
    paymentConfirmed: false,
    requestOpened: false,
    notificationOpened: false,
    verified: false,
    downloaded: false,
    altered: false,
    alteredRejected: false,
    integrityCompleted: false,
    correctionExplored: false,
    historyViewed: false,
    tapeoutEvaluated: false,
    originalDigest: "",
  };
}

export function loadGuidedState(): GuidedState {
  try {
    const stored = window.sessionStorage.getItem(DEMO_STORAGE_KEY);
    if (!stored) return initialGuidedState();
    const value = JSON.parse(stored) as Partial<GuidedState>;
    const state = { ...initialGuidedState(), ...value };
    if (!Number.isInteger(state.step) || state.step < 0 || state.step > 8) return initialGuidedState();
    if (!Number.isInteger(state.highestStep) || state.highestStep < state.step || state.highestStep > 8) return initialGuidedState();
    const allowed = !state.recordSelected ? 0
      : !state.destination ? 1
      : !state.paymentConfirmed ? 2
      : !state.requestOpened ? 3
      : !state.notificationOpened ? 4
      : !state.verified || !state.downloaded ? 5
      : !state.integrityCompleted ? 6
      : !state.correctionExplored || !state.historyViewed ? 7 : 8;
    return { ...state, step: Math.min(state.step, allowed), highestStep: Math.min(state.highestStep, allowed) };
  } catch {
    return initialGuidedState();
  }
}

export function saveGuidedState(state: GuidedState) {
  window.sessionStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
}

const record = {
  institutionId: "cedarfield-university",
  credentialId: guide.credentialId as `0x${string}`,
  studentName: guide.graduate.name,
  matriculationNumber: guide.graduate.matriculationNumber,
  faculty: "Faculty of Computing",
  department: "Computer Science",
  programme: guide.graduate.programme,
  admissionYear: "2022",
  graduationYear: guide.graduate.graduationYear,
  degreeClassification: "First Class",
  courses: [
    { code: "CSC401", title: "Advanced Software Engineering", units: 3, grade: "A", session: "2025/2026", semester: "First" },
    { code: "CSC403", title: "Research Methods", units: 3, grade: "A", session: "2025/2026", semester: "First" },
    { code: "CSC405", title: "Information Security", units: 2, grade: "A", session: "2025/2026", semester: "Second" },
  ],
  recipientAddress: "Demonstration only",
  createdAt: "2026-12-03T23:17:01.669Z",
  historicalEvidence: {
    evidenceLabel: "Reported historical evidence" as const,
    sourceSystem: "Cedarfield University fictional academic record",
    faculty: "Faculty of Computing",
    department: "Computer Science",
    originalHod: "Demonstration record",
    originalDean: "Demonstration record",
    originalRegistrar: "Demonstration record",
    senateDate: "2026-06-15",
    senateReference: "CFU/SENATE/2026/9906",
    sourceRecordReference: "CFU-2026-9906",
    importedBy: "Demonstration fixture",
    supportingDocumentNames: "Demonstration fixture",
  },
};

export function samplePdf(altered = false) {
  return createTranscriptPdf({
    ...record,
    courses: altered
      ? record.courses.map((course, index) => index === 0 ? { ...course, grade: "B" } : course)
      : record.courses,
  });
}

export async function digest(bytes: Uint8Array) {
  const result = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes as BufferSource));
  return `0x${Array.from(result, (byte) => byte.toString(16).padStart(2, "0")).join("")}`;
}
