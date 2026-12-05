export const INSTITUTION_CURRENCY = "NGN";
export const TRANSCRIPT_FEE_NGN = 15_000;

export function formatNgn(value: number) {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: INSTITUTION_CURRENCY,
    maximumFractionDigits: 0,
  }).format(Math.max(0, Math.round(value)));
}

export function settlementLabel(settlement?: string, paymentStatus?: string) {
  if (settlement === "seeded-history") return "Seeded local history · no settlement";
  if (paymentStatus === "local_test_confirmed" || settlement === "local-test") return "Demonstration payment — no real funds charged";
  if (settlement === "blockchain-test-ngn-pending") return "Blockchain authorization test · Naira settlement not connected";
  return paymentStatus === "confirmed" ? "Payment recorded · Naira settlement not connected" : "Awaiting payment";
}
