import { createPublicClient, createWalletClient, defineChain, http, parseEventLogs, type Address, type Hex, type PublicClient } from "viem";
import { mnemonicToAccount } from "viem/accounts";
import { deployment } from "./deployment";

export const vaultAbi = [
  { type: "function", name: "credentialState", stateMutability: "view", inputs: [{ name: "credentialId", type: "bytes32" }], outputs: [{ name: "state", type: "bytes" }, { name: "version", type: "uint64" }, { name: "revoked", type: "bool" }] },
  { type: "function", name: "credentialDetails", stateMutability: "view", inputs: [{ name: "credentialId", type: "bytes32" }], outputs: [{ name: "transcriptHash", type: "bytes32" }, { name: "recipient", type: "address" }, { name: "version", type: "uint64" }, { name: "deliveryNonce", type: "uint64" }, { name: "revoked", type: "bool" }] },
  { type: "function", name: "deliveryPolicy", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
  { type: "function", name: "recipientKeyId", stateMutability: "view", inputs: [{ name: "credentialId", type: "bytes32" }], outputs: [{ type: "bytes32" }] },
  { type: "function", name: "previewDeliveryPolicyInputs", stateMutability: "view", inputs: [{ name: "credentialId", type: "bytes32" }, { name: "caller", type: "address" }, { name: "destination", type: "bytes32" }, { name: "payment", type: "uint256" }, { name: "expectedVersion", type: "uint64" }, { name: "keyId", type: "bytes32" }], outputs: [{ type: "bytes1" }] },
  { type: "function", name: "deliveryFee", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "issuer", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
  { type: "function", name: "certifier", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
  { type: "function", name: "certified", stateMutability: "view", inputs: [{ name: "credentialId", type: "bytes32" }], outputs: [{ type: "bool" }] },
  { type: "function", name: "certificationEvidenceHash", stateMutability: "view", inputs: [{ name: "credentialId", type: "bytes32" }], outputs: [{ type: "bytes32" }] },
  { type: "function", name: "roleOf", stateMutability: "view", inputs: [{ name: "wallet", type: "address" }], outputs: [{ type: "uint8" }] },
  { type: "function", name: "approve", stateMutability: "nonpayable", inputs: [{ name: "credentialId", type: "bytes32" }], outputs: [] },
  { type: "function", name: "registerRecipientKey", stateMutability: "nonpayable", inputs: [{ name: "credentialId", type: "bytes32" }, { name: "keyId", type: "bytes32" }], outputs: [] },
  { type: "function", name: "createCredential", stateMutability: "nonpayable", inputs: [{ name: "credentialId", type: "bytes32" }, { name: "recipient", type: "address" }, { name: "transcriptHash", type: "bytes32" }], outputs: [] },
  { type: "function", name: "certifyImportedCredential", stateMutability: "nonpayable", inputs: [{ name: "credentialId", type: "bytes32" }, { name: "evidenceHash", type: "bytes32" }], outputs: [] },
  { type: "function", name: "correctCredential", stateMutability: "nonpayable", inputs: [{ name: "credentialId", type: "bytes32" }, { name: "newTranscriptHash", type: "bytes32" }], outputs: [] },
  { type: "function", name: "revokeCredential", stateMutability: "nonpayable", inputs: [{ name: "credentialId", type: "bytes32" }], outputs: [] },
  { type: "function", name: "requestDelivery", stateMutability: "payable", inputs: [{ name: "credentialId", type: "bytes32" }, { name: "destination", type: "bytes32" }, { name: "expectedVersion", type: "uint64" }, { name: "keyId", type: "bytes32" }], outputs: [{ name: "authorizationId", type: "bytes32" }] },
  { type: "function", name: "registerPaidRequest", stateMutability: "payable", inputs: [{ name: "requestId", type: "bytes32" }, { name: "destination", type: "bytes32" }], outputs: [] },
  { type: "function", name: "updatePaidRequestDestination", stateMutability: "nonpayable", inputs: [{ name: "requestId", type: "bytes32" }, { name: "destination", type: "bytes32" }], outputs: [] },
  { type: "function", name: "requestDeliveryForPaidRequest", stateMutability: "nonpayable", inputs: [{ name: "requestId", type: "bytes32" }, { name: "credentialId", type: "bytes32" }, { name: "destination", type: "bytes32" }, { name: "expectedVersion", type: "uint64" }, { name: "keyId", type: "bytes32" }], outputs: [{ name: "authorizationId", type: "bytes32" }] },
  { type: "function", name: "paidRequests", stateMutability: "view", inputs: [{ name: "requestId", type: "bytes32" }], outputs: [{ name: "requester", type: "address" }, { name: "destination", type: "bytes32" }, { name: "amount", type: "uint256" }, { name: "exists", type: "bool" }, { name: "consumed", type: "bool" }] },
  { type: "function", name: "computeAuthorizationId", stateMutability: "view", inputs: [{ name: "credentialId", type: "bytes32" }, { name: "destination", type: "bytes32" }, { name: "nonce", type: "uint64" }], outputs: [{ name: "", type: "bytes32" }] },
  { type: "event", name: "DeliveryAuthorized", anonymous: false, inputs: [{ indexed: true, name: "credentialId", type: "bytes32" }, { indexed: true, name: "recipient", type: "address" }, { indexed: true, name: "destination", type: "bytes32" }, { indexed: false, name: "authorizationId", type: "bytes32" }, { indexed: false, name: "transcriptHash", type: "bytes32" }, { indexed: false, name: "credentialVersion", type: "uint64" }, { indexed: false, name: "deliveryNonce", type: "uint64" }] },
  { type: "event", name: "CredentialCreated", anonymous: false, inputs: [{ indexed: true, name: "credentialId", type: "bytes32" }, { indexed: true, name: "recipient", type: "address" }, { indexed: false, name: "transcriptHash", type: "bytes32" }, { indexed: false, name: "version", type: "uint64" }] },
  { type: "event", name: "CredentialCertified", anonymous: false, inputs: [{ indexed: true, name: "credentialId", type: "bytes32" }, { indexed: true, name: "evidenceHash", type: "bytes32" }, { indexed: true, name: "certifier", type: "address" }, { indexed: false, name: "version", type: "uint64" }] },
  { type: "event", name: "ApprovalRecorded", anonymous: false, inputs: [{ indexed: true, name: "credentialId", type: "bytes32" }, { indexed: true, name: "role", type: "uint8" }, { indexed: true, name: "wallet", type: "address" }, { indexed: false, name: "state", type: "bytes" }, { indexed: false, name: "version", type: "uint64" }] },
  { type: "event", name: "CredentialCorrected", anonymous: false, inputs: [{ indexed: true, name: "credentialId", type: "bytes32" }, { indexed: false, name: "transcriptHash", type: "bytes32" }, { indexed: false, name: "version", type: "uint64" }] },
  { type: "event", name: "CredentialRevokedRecord", anonymous: false, inputs: [{ indexed: true, name: "credentialId", type: "bytes32" }, { indexed: false, name: "version", type: "uint64" }] },
  { type: "event", name: "RecipientKeyRegistered", anonymous: false, inputs: [{ indexed: true, name: "credentialId", type: "bytes32" }, { indexed: true, name: "recipient", type: "address" }, { indexed: true, name: "keyId", type: "bytes32" }, { indexed: false, name: "credentialVersion", type: "uint64" }] },
  { type: "event", name: "DeliveryPolicyEvaluated", anonymous: false, inputs: [{ indexed: true, name: "credentialId", type: "bytes32" }, { indexed: false, name: "inputs", type: "bytes1" }, { indexed: false, name: "allowed", type: "bool" }, { indexed: false, name: "expectedVersion", type: "uint64" }, { indexed: false, name: "currentVersion", type: "uint64" }] },
  { type: "event", name: "PaidRequestRegistered", anonymous: false, inputs: [{ indexed: true, name: "requestId", type: "bytes32" }, { indexed: true, name: "requester", type: "address" }, { indexed: true, name: "destination", type: "bytes32" }, { indexed: false, name: "amount", type: "uint256" }] },
  { type: "event", name: "PaidRequestDestinationUpdated", anonymous: false, inputs: [{ indexed: true, name: "requestId", type: "bytes32" }, { indexed: true, name: "previousDestination", type: "bytes32" }, { indexed: true, name: "destination", type: "bytes32" }] },
  { type: "event", name: "PaidRequestConsumed", anonymous: false, inputs: [{ indexed: true, name: "requestId", type: "bytes32" }, { indexed: true, name: "credentialId", type: "bytes32" }, { indexed: false, name: "authorizationId", type: "bytes32" }] },
] as const;

export const configuredVault = deployment.vaultAddress;
export const configuredCredential = deployment.demoCredentialId;
export const configuredAuthorization = process.env.NEXT_PUBLIC_DEMO_AUTHORIZATION_ID ?? "";
export const configuredDeliveryFee = deployment.deliveryFee;

export const hasLocalDemo = Boolean(
  configuredVault &&
  configuredCredential &&
  configuredVault !== "0x0000000000000000000000000000000000000000" &&
  configuredCredential !== `0x${"0".repeat(64)}`
);

export const fictionalRecord = {
  student: "Alice Example",
  credential: "BSc Computer Science",
  institution: "Cedarfield University",
  graduation: "June 2026",
};

export type LocalDemoRole = "registry" | "hod" | "dean" | "registrar" | "graduate" | "receiving";

export const localChain = {
  id: 31337,
  name: "Local Anvil",
  nativeCurrency: { name: "Fork OKB", symbol: "OKB", decimals: 18 },
  rpcUrls: { default: { http: [process.env.NEXT_PUBLIC_LOCAL_RPC_URL ?? "http://127.0.0.1:8545"] } },
} as const;

export const configuredChain = defineChain({
  id: deployment.chainId,
  name: deployment.networkName,
  nativeCurrency: { name: "OKB", symbol: "OKB", decimals: 18 },
  rpcUrls: { default: { http: [deployment.rpcUrl] } },
  ...(deployment.explorerBase ? { blockExplorers: { default: { name: "OKLink", url: deployment.explorerBase } } } : {}),
});

const localMnemonic = process.env.NEXT_PUBLIC_LOCAL_DEMO_MNEMONIC;
const localAccountIndexes: Record<LocalDemoRole, number> = { registry: 0, hod: 1, dean: 2, registrar: 3, graduate: 4, receiving: 5 };

export const localDemoRoles: { id: LocalDemoRole; label: string; description: string }[] = [
  { id: "registry", label: "Registry staff", description: "Issue and withdraw records" },
  { id: "hod", label: "Head of Department", description: "Department approval" },
  { id: "dean", label: "Dean of Faculty", description: "Faculty approval" },
  { id: "registrar", label: "University Registrar", description: "Final approval" },
  { id: "graduate", label: "Graduate / recipient", description: "Request delivery" },
  { id: "receiving", label: "Receiving institution (viewer)", description: "Recipient verification only" },
];

export function localDemoAddress(role: LocalDemoRole): Address {
  if (!localMnemonic) return "0x0000000000000000000000000000000000000000";
  return mnemonicToAccount(localMnemonic, { addressIndex: localAccountIndexes[role] }).address;
}

export function localDemoWallet(role: LocalDemoRole) {
  if (!localMnemonic) throw new Error("Local demo mnemonic is not configured.");
  return createWalletClient({ account: mnemonicToAccount(localMnemonic, { addressIndex: localAccountIndexes[role] }), chain: localChain, transport: http(localChain.rpcUrls.default.http[0]) });
}

export function localDemoPublicClient() {
  return createPublicClient({ chain: localChain, transport: http(localChain.rpcUrls.default.http[0]) });
}

export function configuredPublicClient() {
  return createPublicClient({ chain: configuredChain, transport: http(deployment.rpcUrl) });
}

export type CredentialStateRead = readonly [Hex, bigint, boolean];
export type CredentialDetailsRead = readonly [Hex, Address, bigint, bigint, boolean];

export type CredentialHistoryItem = {
  kind: string;
  title: string;
  detail: string;
  version?: bigint;
  state?: Hex;
  blockNumber: bigint;
  timestamp?: bigint;
  transactionHash?: Hex;
};

export async function readCredentialHistory(client: PublicClient, address: Address, credentialId: Hex): Promise<CredentialHistoryItem[]> {
  const latest = await client.getBlockNumber();
  const fromBlock = deployment.historyFromBlock > 0n
    ? deployment.historyFromBlock
    : latest > 10_000n ? latest - 10_000n : 0n;
  const logs = await client.getLogs({ address, fromBlock, toBlock: "latest" });
  const parsed = parseEventLogs({ abi: vaultAbi, logs: logs as never[], strict: false });
  const relevant = parsed.filter((log) => {
    const args = (log as { args?: Record<string, unknown> }).args;
    return String(args?.credentialId ?? "").toLowerCase() === credentialId.toLowerCase();
  });
  const blockNumbers = [...new Set(relevant.map((log) => (log as { blockNumber?: bigint }).blockNumber).filter((value): value is bigint => value !== undefined))];
  const timestamps = new Map<bigint, bigint>();
  await Promise.all(blockNumbers.map(async (blockNumber) => {
    const block = await client.getBlock({ blockNumber });
    timestamps.set(blockNumber, block.timestamp);
  }));
  return relevant.map((log) => {
    const typed = log as { eventName?: string; args?: Record<string, unknown>; blockNumber?: bigint; transactionHash?: Hex };
    const args = typed.args ?? {};
    const role = Number(args.role ?? 0);
    const roleLabel = role === 1 ? "HOD" : role === 2 ? "Dean" : role === 3 ? "Registrar" : "Institution";
    const kind = typed.eventName ?? "Record event";
    let title = kind;
    let detail = "On-chain record event";
    if (kind === "CredentialCreated") { title = "Credential submitted"; detail = "Registry created the transcript commitment."; }
    if (kind === "CredentialCertified") { title = "Record certified"; detail = "An authenticated institutional officer certified the imported record evidence package."; }
    if (kind === "ApprovalRecorded") { title = `${roleLabel} approval`; detail = `Authenticated approval recorded by ${String(args.wallet ?? "institutional wallet")}.`; }
    if (kind === "CredentialCorrected") { title = "Credential corrected"; detail = "A new transcript version was issued and requires fresh approval."; }
    if (kind === "CredentialRevokedRecord") { title = "Credential withdrawn"; detail = "Future delivery authorization is blocked."; }
    if (kind === "RecipientKeyRegistered") { title = "Recipient identity registered"; detail = "The credential was bound to one recipient browser key."; }
    if (kind === "DeliveryAuthorized") { title = "Delivery authorized"; detail = "A paid, destination-specific delivery was recorded."; }
    return {
      kind,
      title,
      detail,
      version: typeof args.version === "bigint" ? args.version : typeof args.credentialVersion === "bigint" ? args.credentialVersion : typeof args.credentialVersion === "number" ? BigInt(args.credentialVersion) : undefined,
      state: typeof args.state === "string" ? args.state as Hex : undefined,
      blockNumber: typed.blockNumber ?? 0n,
      timestamp: typed.blockNumber === undefined ? undefined : timestamps.get(typed.blockNumber),
      transactionHash: typed.transactionHash,
    };
  }).sort((a, b) => Number(a.blockNumber - b.blockNumber));
}

export function stateNumber(state?: Hex) {
  return state ? Number.parseInt(state.slice(2), 16) : 0;
}

export function stateLabel(state: number) {
  if (state === 7) return "Approved";
  if (state === 0) return "Awaiting review";
  return "Review in progress";
}
