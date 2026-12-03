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
      name: "Nora Mensah",
      matriculationNumber: "CFU-2026-3069",
      programme: "BSc Computer Science",
      graduationYear: "2026",
    },
    institution: "Cedarfield University",
    destination: {
      institution: "Eastlake Graduate School",
      department: "Graduate Admissions",
      email: "records@eastlake.example",
      country: "Nigeria",
    },
    applicationReference: "APP-2026-3069",
    institutionReference: "CFU/TR/2026/0393",
    requestId: "0x64aa20051f361e4635a1bf2c18b948605ea07674b5806c3b9dcd187c420efd72",
    paymentAmountWei: "100000000000000",
    paymentTransactionHash: "0xea32a026d8acd6e3aa6c147013039ff72c945dc04f07399de1c6bc532e2f55df",
    credentialId: "0x211a35c7c29f68b791c02277efbecb785908c58ca900961844da52fd8b8ac991",
    authorizationId: "0x32a081eeeb7b5cc2de9c20d68c10bfed0e3f5cf5565ddfec845c07641e4e6687",
    deliveryTransactionHash: "0x02107dfc28a8765f1b2a9c28c8ad29e02d791fb895d3897560c2aaff0eab8057",
    deliveryStage: "recipient_accessed",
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
