export const MAINNET_VAULT = "0xA0AF92b3dbd6C237ca71cD802Fb82Bb8DccBcAe9";
export const EXPLORER_TX_BASE = "https://www.oklink.com/x-layer/evm/tx/";
export const MAINNET_CREDENTIAL = "0x4ee739878e0fe1a4cc0313450e0b125d557325223e115daf3f770f6989e0dbcc";
export const ORIGINAL_COMMITMENT = "0x5bd146d983be28ff33b0542d37062c0dce96466cbe0104e770b1a90bf03e2a3d";
export const CORRECTED_COMMITMENT = "0xa2719483b1228fbc14f8d4379c731465a81480b3a68ce4042ee94bd14df04a3c";

const operator = "0xA133c85Fd2a9370b47EE00FE1f373153830b0596";
const hod = "0xD766753c387768A7c8C08895605F170F1787b90e";
const dean = "0xe1d38a9519bb5838615b1f665910213402118aD4";
const registrar = "0xE695f2e129F05447C7b1EA76a9d6A6D2b6C1ADf0";
const recipient = "0x24dBDaAB2Ce7938e1eC56559362DE8654c01EDab";
const destination = "0x20e5e7e4382cc2d30ee74faeacd356b844fe6acd9eda5b19d7a066e30dd70906";

export type AuditEntry = {
  title: string;
  summary: string;
  at: string;
  actor: string;
  authority: string;
  tx: string;
  event: string;
  params: Record<string, string>;
  version?: string;
  before?: string;
  after?: string;
  derived?: string;
  offChain?: string;
};

const approval = (title: string, at: string, tx: string, actor: string, authority: string, role: string, state: string, version: string, cycle: "first" | "renewed"): AuditEntry => ({
  title,
  summary: cycle === "first" ? "An authorized university role recorded approval of the earlier version." : "An authorized university role approved the corrected record again.",
  at, actor, authority, tx, event: "ApprovalRecorded",
  params: { credentialId: MAINNET_CREDENTIAL, role, wallet: actor, state, version },
  version: `${Number(version) - 1} → ${version}`,
  before: cycle === "first" ? ORIGINAL_COMMITMENT : CORRECTED_COMMITMENT,
  after: cycle === "first" ? ORIGINAL_COMMITMENT : CORRECTED_COMMITMENT,
  derived: "The commitment is reconstructed from the registration and correction events; it is not repeated in this approval event.",
});

export const mainnetAudit: AuditEntry[] = [
  {
    title: "Institutional authority configured", summary: "Three role wallets were assigned when the earlier vault was deployed.", at: "2026-12-01T08:46:34Z", actor: operator, authority: "Vault deployer and owner", tx: "0x46298035b42195e55a5b227acd51af08b81abfb85db42a20e784d7420e01e3e0", event: "InstitutionalWalletsUpdated", params: { hodWallet: hod, deanWallet: dean, registrarWallet: registrar }, offChain: "The event records new wallets, not previous wallet values. This is historical configuration, not a current product setup step.",
  },
  {
    title: "Delivery policy connected", summary: "The vault was connected to its official TapeOut policy adapter.", at: "2026-12-01T08:46:39Z", actor: operator, authority: "Vault owner", tx: "0x5b777795975f28b6477f4471731413c5589b436d0430083a5bc288126dbcc531", event: "DeliveryPolicyConfigured", params: { policy: "0x9ca1F3Cf0B89bb9354Be03D58Ba53Ef137451129" },
  },
  {
    title: "Academic record registered", summary: "The issuer recorded a transcript fingerprint and the graduate recipient.", at: "2026-12-01T08:46:40Z", actor: operator, authority: "Configured issuer", tx: "0x8794f058f32d2c7d4b08d9b4fd9b708901c67ad145af8e0f28d8685470b2fe10", event: "CredentialCreated", params: { credentialId: MAINNET_CREDENTIAL, recipient, transcriptHash: ORIGINAL_COMMITMENT, version: "1" }, version: "1", after: ORIGINAL_COMMITMENT, offChain: "The transcript contents and graduate identity are not in the event. The record is fictional.",
  },
  approval("HOD approval recorded", "2026-12-01T08:48:43Z", "0x3584a4d5f0d82bba8efe5c2274dc8d9231b82b77e639703ebddf78fd0848116a", hod, "Configured HOD wallet", "1", "0x01", "2", "first"),
  approval("Dean approval recorded", "2026-12-01T08:49:24Z", "0x4e041ec4c374895d5f007c9d809cd7b1d4735997304359b6289df981cd521e35", dean, "Configured Dean wallet", "2", "0x03", "3", "first"),
  approval("Registrar approval recorded", "2026-12-01T08:50:05Z", "0xb2445d396173fd75ba8690f5f84b3c89b76139e8873a5c480fcc2e66831829f1", registrar, "Configured Registrar wallet", "3", "0x07", "4", "first"),
  {
    title: "Academic record corrected", summary: "The issuer replaced the record fingerprint. Earlier approvals were reset, so the corrected version had to be approved again in this historical vault.", at: "2026-12-01T08:59:14Z", actor: operator, authority: "Configured issuer", tx: "0x503f0ddd1cc63e2307dcbf53d72c87e624872e9122755cea100129963ab5580e", event: "CredentialCorrected", params: { credentialId: MAINNET_CREDENTIAL, transcriptHash: CORRECTED_COMMITMENT, version: "5" }, version: "4 → 5", before: ORIGINAL_COMMITMENT, after: CORRECTED_COMMITMENT, derived: "The previous fingerprint comes from the registration event. The reset to state 0x00 follows the deployed contract code; the correction event does not include an old state field.", offChain: "No reason or supporting evidence commitment is present in the mainnet correction event. Repository notes describe alignment with a browser document hash, which is off-chain context.",
  },
  approval("HOD reapproval recorded", "2026-12-01T08:59:49Z", "0xbcbea2fdd9e99fe1ead745e7ec67af88bd6498799a3931e45229aa13ff5f1a71", hod, "Configured HOD wallet", "1", "0x01", "6", "renewed"),
  approval("Dean reapproval recorded", "2026-12-01T09:00:13Z", "0xa1a27f2e917da620d235756cc98d28ad61b8b1e5bbbe285fbc0241d38e3ece64", dean, "Configured Dean wallet", "2", "0x03", "7", "renewed"),
  approval("Registrar reapproval recorded", "2026-12-01T09:00:40Z", "0x16b66265aa784860091274e96f1e287207707f331fe09e9ad91d38b2493b1064", registrar, "Configured Registrar wallet", "3", "0x07", "8", "renewed"),
  {
    title: "Recipient key registered", summary: "The recipient wallet bound this record to a browser key identifier.", at: "2026-12-01T09:03:06Z", actor: recipient, authority: "Recorded recipient wallet", tx: "0xa03169f5a885fc1ff77294ce4b5e31155b39b68dbc030a2854e1abedc22009ff", event: "RecipientKeyRegistered", params: { credentialId: MAINNET_CREDENTIAL, recipient, keyId: "0x072fc95644d12718338c58e5aca2cf26f55bb1a513011545116db5f9c85efb0c", credentialVersion: "8" }, version: "8", offChain: "The recipient private key is not on-chain.",
  },
  {
    title: "TapeOut delivery policy evaluated", summary: "All four eligibility facts were true and the policy allowed the delivery.", at: "2026-12-01T09:03:07Z", actor: recipient, authority: "Recorded recipient wallet initiated the paid request", tx: "0x64097928b10e6de59df0387bf9da33eb88aca178d44910043834685cfd369ef5", event: "DeliveryPolicyEvaluated", params: { credentialId: MAINNET_CREDENTIAL, inputs: "0x0f", allowed: "true", expectedVersion: "8", currentVersion: "8" }, version: "8", derived: "The deployed adapter calls official processor 0x69F663931209096037474d7C20402232E5C762cA, circuit 47. The public RPC does not provide an opcode trace.",
  },
  {
    title: "Paid delivery authorized", summary: "A 0.0001 OKB payment and destination-specific authorization were recorded in the same successful transaction.", at: "2026-12-01T09:03:07Z", actor: recipient, authority: "Recorded recipient wallet", tx: "0x64097928b10e6de59df0387bf9da33eb88aca178d44910043834685cfd369ef5", event: "DeliveryAuthorized", params: { credentialId: MAINNET_CREDENTIAL, recipient, destination, authorizationId: "0x5880a7677ea8100752f13e72afaf58d0fb5a9121ecdecb22336562df25b16624", transcriptHash: CORRECTED_COMMITMENT, credentialVersion: "8", deliveryNonce: "1" }, version: "8", before: CORRECTED_COMMITMENT, after: CORRECTED_COMMITMENT, derived: "The 0.0001 OKB payment is transaction value and accrued vault state, not a separate Payment event.", offChain: "The receiving institution name and transcript content are not stored in this event; the destination is a hash commitment.",
  },
];
