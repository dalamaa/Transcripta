import type { Hex } from "viem";

export type RequestStatus =
  | "processing"
  | "processing_delivery"
  | "delivered"
  | "action_required";
export type PaymentStatus = "unpaid" | "confirmed" | "local_test_confirmed";
export type RequestSettlement =
  | "seeded-history"
  | "local-test"
  | "blockchain-test-ngn-pending";
export type DeliveryStage =
  | "payment_confirmed"
  | "authorization_confirmed"
  | "document_available"
  | "notification_dispatched"
  | "recipient_accessed"
  | "recipient_downloaded";
export type RequestIssue =
  | "academic_record_not_found"
  | "academic_record_incomplete"
  | "academic_record_awaiting_certification"
  | "academic_record_discrepancy"
  | "unresolved_delivery_failure"
  | "destination_correction_requested";

export type TranscriptRequest = {
  requestId: Hex;
  credentialId?: Hex;
  studentName: string;
  matriculationNumber: string;
  programme: string;
  graduationYear: string;
  recipientInstitution: string;
  recipientDepartment: string;
  recipientEmail: string;
  institutionReference?: string;
  destinationType?: string;
  destinationCountry?: string;
  purpose?: string;
  applicationReference: string;
  referenceNotApplicable?: boolean;
  deliveryMethod: "secure-link" | "local-test-transport";
  status: RequestStatus;
  paymentStatus: PaymentStatus;
  paymentAmountWei: string;
  /** Customer-facing configured fee. This is deliberately separate from the blockchain amount. */
  displayAmountNgn?: number;
  settlement?: RequestSettlement;
  deliveryStage?: DeliveryStage;
  seeded?: boolean;
  paymentTransactionHash?: Hex;
  paymentConfirmedAt?: string;
  onChainRequestId?: Hex;
  operationKey?: Hex;
  lastError?: string;
  authorizationId?: Hex;
  deliveryTransactionHash?: Hex;
  issue?: RequestIssue;
  issueDetail?: string;
  retryCount: number;
  createdAt: string;
  updatedAt: string;
};

const REQUESTS_KEY = "transcripta.transcript-requests.v1";

export function loadRequests(): TranscriptRequest[] {
  if (typeof window === "undefined") return [];
  try {
    const value = window.localStorage.getItem(REQUESTS_KEY);
    return value ? (JSON.parse(value) as TranscriptRequest[]) : [];
  } catch {
    return [];
  }
}

export function saveRequests(requests: TranscriptRequest[]) {
  if (typeof window !== "undefined")
    window.localStorage.setItem(REQUESTS_KEY, JSON.stringify(requests));
}

export function saveRequest(request: TranscriptRequest) {
  const requests = loadRequests().filter(
    (item) => item.requestId.toLowerCase() !== request.requestId.toLowerCase(),
  );
  requests.unshift(request);
  saveRequests(requests);
}

export function removeRequest(requestId: Hex) {
  saveRequests(
    loadRequests().filter(
      (item) => item.requestId.toLowerCase() !== requestId.toLowerCase(),
    ),
  );
}

export function updateRequest(
  requestId: Hex,
  update: Partial<TranscriptRequest>,
) {
  const current = loadRequests().find(
    (item) => item.requestId.toLowerCase() === requestId.toLowerCase(),
  );
  if (!current) return undefined;
  const next = {
    ...current,
    ...update,
    updatedAt: new Date().toISOString(),
  } satisfies TranscriptRequest;
  saveRequest(next);
  return next;
}

export function getRequest(requestId?: Hex) {
  if (!requestId) return undefined;
  return loadRequests().find(
    (item) => item.requestId.toLowerCase() === requestId.toLowerCase(),
  );
}

export function requestIssueLabel(issue?: RequestIssue) {
  const labels: Record<RequestIssue, string> = {
    academic_record_not_found: "Academic record not found",
    academic_record_incomplete: "Academic record incomplete",
    academic_record_awaiting_certification:
      "Academic record awaiting certification",
    academic_record_discrepancy: "Academic record discrepancy",
    unresolved_delivery_failure: "Unresolved delivery failure",
    destination_correction_requested: "Destination correction requested",
  };
  return issue ? labels[issue] : "No issue reported";
}

export function requestIssueDescription(
  issue?: RequestIssue,
  fallback?: string,
) {
  if (issue === "academic_record_not_found")
    return "Locate and register the graduate's academic record.";
  return (
    fallback ?? "Review the underlying cause before the request can continue."
  );
}

export function requestStatusLabel(status: RequestStatus) {
  return status === "processing_delivery"
    ? "Processing delivery"
    : status === "action_required"
      ? "Action required"
      : status === "delivered"
        ? "Delivered"
        : "Processing";
}
