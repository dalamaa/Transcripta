export type ContinuityGraduate = {
  name: string;
  matriculationNumber: string;
  programme: string;
  graduationYear: string;
};

export type ContinuityScenario = {
  graduate: ContinuityGraduate;
  institution: string;
  destination: {
    institution: string;
    department: string;
    email: string;
    country: string;
  };
  applicationReference: string;
  institutionReference: string;
  requestId: string;
  paymentAmountWei: string;
  paymentTransactionHash: string;
  credentialId: string;
  authorizationId: string;
  deliveryTransactionHash: string;
  deliveryStage: string;
  recordStatus: string;
  certified: boolean;
  chainState: { state: string; version: string; revoked: boolean };
  paidRequest: { exists: boolean; consumed: boolean; amountWei: string };
  missingRecordBeforeRegistration?: boolean;
  sameRequestAfterCertification?: boolean;
  attentionSnapshot?: Record<string, unknown>;
};

export type ContinuityManifest = {
  generatedAt: string;
  localOnly: boolean;
  rpc: string;
  chainId: number;
  scenarioA: ContinuityScenario;
  scenarioB: ContinuityScenario;
  evidence: {
    destinationScope: string;
    tapeOutProcessor: string;
    tapeOutCircuitId: string | number;
    screenshots: string[];
  };
};

// The fallback keeps the presentation deterministic before the browser-side
// workflow audit has refreshed localStorage. Runtime routes prefer the live
// manifest written by experiments/phase2-canonical-workflows.mjs.
export const canonicalContinuityManifest: ContinuityManifest = {
  generatedAt: "2026-12-03T23:17:01.669Z",
  localOnly: true,
  rpc: "http://127.0.0.1:18546",
  chainId: 31337,
  scenarioA: {
    graduate: {
      name: "Selene Okoro",
      matriculationNumber: "CFU-2026-9906",
      programme: "BSc Computer Science",
      graduationYear: "2026",
    },
    institution: "Cedarfield University",
    destination: {
      institution: "Northbridge Graduate School",
      department: "Graduate Admissions",
      email: "records@northbridge.example",
      country: "Canada",
    },
    applicationReference: "APP-2026-9906",
    institutionReference: "CFU/TR/2026/0392",
    requestId: "0x9fbb4448e929f259b097af8a1cad94d0179175864830d3812384fab615735b07",
    paymentAmountWei: "100000000000000",
    paymentTransactionHash: "0xdc35e26eeddc975eae8b00d009e78930b7d861795f305c41b0c3f7f9e67e3205",
    credentialId: "0x31fde1b060f5ebb163ada3a87f65b00aa5b77c1c0273896dd5b0fdd20d5cc843",
    authorizationId: "0xd2b4b71934cce0897d0c4bfaa7962801f063d0516846566bd061300709f0f75f",
    deliveryTransactionHash: "0xb0a66aadcdd6efb3652030d0dd0abc2427cd24c76fda8b5faf9cf726442cba3e",
    deliveryStage: "recipient_verified",
    recordStatus: "certified",
    certified: true,
    chainState: { state: "0x00", version: "2", revoked: false },
    paidRequest: { exists: true, consumed: true, amountWei: "100000000000000" },
  },
  scenarioB: {
    graduate: {
      name: "Ifeoma Adeyemi",
      matriculationNumber: "CFU-2026-8814",
      programme: "BSc Computer Science",
      graduationYear: "2026",
    },
    institution: "Cedarfield University",
    destination: {
      institution: "Northbridge Graduate School",
      department: "Graduate Admissions",
      email: "records@northbridge.example",
      country: "Canada",
    },
    applicationReference: "APP-2026-8814",
    institutionReference: "CFU/TR/2026/0394",
    requestId: "0x2e7d67307ae76591b3264aa6800db85e561a87f5aff9ceb3ad2ade38505441f8",
    paymentAmountWei: "100000000000000",
    paymentTransactionHash: "0xa57dbfd5fbcc72ac6bbf28a6b3e0c7102d0e24a0deecfbfe16af88dfc591dcbc",
    credentialId: "0x046b2ac2d52b0889de72c9b6f10275ac910b2cafb8a1996905b58eb5119f4ddb",
    authorizationId: "0xf8e94d7362cde28b10821a1076477b08cb1b46b0b56d28c48dfe157a61b385d5",
    deliveryTransactionHash: "0x9f43e8285f289bd6ffb118f19cd4419255bce3c358b75c404e80b4df328ccbbb",
    deliveryStage: "recipient_downloaded",
    recordStatus: "certified",
    certified: true,
    missingRecordBeforeRegistration: true,
    sameRequestAfterCertification: true,
    chainState: { state: "0x00", version: "2", revoked: false },
    paidRequest: { exists: true, consumed: true, amountWei: "100000000000000" },
  },
  evidence: {
    destinationScope: "Local/test demonstration only",
    tapeOutProcessor: "0x69F663931209096037474d7C20402232E5C762cA",
    tapeOutCircuitId: "47",
    screenshots: ["scenario-b-attention.png", "scenario-b-recipient-verified.png"],
  },
};

export function loadPresentationContinuity(): ContinuityManifest {
  if (typeof window === "undefined") return canonicalContinuityManifest;
  try {
    const value = JSON.parse(
      window.localStorage.getItem("transcripta.presentation-continuity.v1") ?? "null",
    ) as ContinuityManifest | null;
    if (value?.scenarioA?.graduate && value?.scenarioB?.graduate) return value;
  } catch {
    // Keep the deterministic local fallback for a clean browser profile.
  }
  return canonicalContinuityManifest;
}
