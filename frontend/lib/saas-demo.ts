export type SaaSInstitutionStatus =
  | "active"
  | "draft"
  | "pending-verification";

export type SaaSInstitution = {
  id: string;
  name: string;
  country: string;
  currency: "NGN";
  logoReference: string;
  brandColor: string;
  administratorName: string;
  administratorEmail: string;
  hostedPortal: string;
  customDomain: string;
  senderEmail: string;
  transcriptFeeNgn: number;
  platformFeeNgn: number;
  pricingModel: "per-delivery" | "subscription";
  settlementProvider: string;
  status: SaaSInstitutionStatus;
  dnsVerified: boolean;
  senderVerified: boolean;
  ssoEnabled: boolean;
  createdAt: string;
};

const INSTITUTIONS_KEY = "transcripta.saas.institutions.v1";

const cedarfield: SaaSInstitution = {
  id: "cedarfield-university",
  name: "Cedarfield University",
  country: "Nigeria",
  currency: "NGN",
  logoReference: "C",
  brandColor: "#1769e0",
  administratorName: "Grace Okoro",
  administratorEmail: "registrar@cedarfield.example",
  hostedPortal: "cedarfield.transcripta.local",
  customDomain: "",
  senderEmail: "registrar@cedarfield.example",
  transcriptFeeNgn: 15_000,
  platformFeeNgn: 0,
  pricingModel: "per-delivery",
  settlementProvider: "Local demonstration configuration",
  status: "active",
  dnsVerified: false,
  senderVerified: false,
  ssoEnabled: false,
  createdAt: "2026-01-15T09:00:00.000Z",
};

export function loadSaaSInstitutions(): SaaSInstitution[] {
  if (typeof window === "undefined") return [cedarfield];
  try {
    const stored = window.localStorage.getItem(INSTITUTIONS_KEY);
    if (stored) return JSON.parse(stored) as SaaSInstitution[];
  } catch {
    // A clean seeded control-room state is safer than failing the dashboard.
  }
  saveSaaSInstitutions([cedarfield]);
  return [cedarfield];
}

export function saveSaaSInstitutions(institutions: SaaSInstitution[]) {
  if (typeof window !== "undefined")
    window.localStorage.setItem(INSTITUTIONS_KEY, JSON.stringify(institutions));
}

export function institutionSlug(name: string) {
  return (
    name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "institution"
  );
}

export function createSaaSInstitution(input: Omit<SaaSInstitution, "id" | "createdAt" | "status" | "dnsVerified" | "senderVerified" | "ssoEnabled" | "currency">): SaaSInstitution {
  return {
    ...input,
    currency: "NGN",
    id: `${institutionSlug(input.name)}-${Date.now().toString(36)}`,
    status: "pending-verification",
    dnsVerified: false,
    senderVerified: false,
    ssoEnabled: false,
    createdAt: new Date().toISOString(),
  };
}

export { cedarfield };
