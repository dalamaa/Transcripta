import { webcrypto } from "node:crypto";
import { createPublicClient, createWalletClient, encodeAbiParameters, http, keccak256, stringToHex } from "viem";
import { mnemonicToAccount as deriveAccount } from "viem/accounts";

const cryptoApi = globalThis.crypto ?? webcrypto;
const rpcUrl = process.env.NEXT_PUBLIC_LOCAL_RPC_URL ?? "http://127.0.0.1:18545";
const appUrl = process.env.LOCAL_ORCHESTRATOR_APP_URL ?? "http://127.0.0.1:3100";
const vaultAddress = process.env.LOCAL_ORCHESTRATOR_VAULT_ADDRESS ?? "0x95401dc811bb5740090279Ba06cfA8fcF6113778";
const mnemonic = process.env.NEXT_PUBLIC_LOCAL_DEMO_MNEMONIC;
if (!mnemonic) throw new Error("NEXT_PUBLIC_LOCAL_DEMO_MNEMONIC must be set outside the repository for local accounts.");
const scenario = process.env.LOCAL_ORCHESTRATOR_SCENARIO ?? "missing-record";
const chain = { id: 31337, name: "Local Anvil", nativeCurrency: { name: "Fork OKB", symbol: "OKB", decimals: 18 }, rpcUrls: { default: { http: [rpcUrl] } } };
const accounts = Array.from({ length: 5 }, (_, index) => deriveAccount(mnemonic, { addressIndex: index }));
const publicClient = createPublicClient({ chain, transport: http(rpcUrl) });
const vaultAbi = [
  { type: "function", name: "deliveryFee", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "credentialDetails", stateMutability: "view", inputs: [{ type: "bytes32" }], outputs: [{ type: "bytes32" }, { type: "address" }, { type: "uint64" }, { type: "uint64" }, { type: "bool" }] },
  { type: "function", name: "createCredential", stateMutability: "nonpayable", inputs: [{ type: "bytes32" }, { type: "address" }, { type: "bytes32" }], outputs: [] },
  { type: "function", name: "approve", stateMutability: "nonpayable", inputs: [{ type: "bytes32" }], outputs: [] },
  { type: "function", name: "registerRecipientKey", stateMutability: "nonpayable", inputs: [{ type: "bytes32" }, { type: "bytes32" }], outputs: [] },
  { type: "function", name: "registerPaidRequest", stateMutability: "payable", inputs: [{ type: "bytes32" }, { type: "bytes32" }], outputs: [] },
  { type: "function", name: "certifyImportedCredential", stateMutability: "nonpayable", inputs: [{ type: "bytes32" }, { type: "bytes32" }], outputs: [] },
  { type: "event", name: "DeliveryPolicyEvaluated", anonymous: false, inputs: [{ indexed: true, name: "credentialId", type: "bytes32" }, { indexed: false, name: "inputs", type: "bytes1" }, { indexed: false, name: "allowed", type: "bool" }, { indexed: false, name: "expectedVersion", type: "uint64" }, { indexed: false, name: "currentVersion", type: "uint64" }] },
  { type: "event", name: "DeliveryAuthorized", anonymous: false, inputs: [{ indexed: true, name: "credentialId", type: "bytes32" }, { indexed: true, name: "recipient", type: "address" }, { indexed: true, name: "destination", type: "bytes32" }, { indexed: false, name: "authorizationId", type: "bytes32" }, { indexed: false, name: "transcriptHash", type: "bytes32" }, { indexed: false, name: "credentialVersion", type: "uint64" }, { indexed: false, name: "deliveryNonce", type: "uint64" }] },
];

const b64 = (bytes) => Buffer.from(bytes).toString("base64");
const bytes = (value) => new Uint8Array(value);
const text = (value) => new TextEncoder().encode(value);
const sha256 = async (value) => `0x${Buffer.from(await cryptoApi.subtle.digest("SHA-256", value)).toString("hex")}`;
const wait = async (wallet, functionName, args, value) => { const hash = await wallet.writeContract({ address: vaultAddress, abi: vaultAbi, functionName, args, ...(value === undefined ? {} : { value }) }); const receipt = await publicClient.waitForTransactionReceipt({ hash }); if (receipt.status !== "success") throw new Error(`transaction reverted: ${hash}`); return { hash, receipt }; };

async function main() {
  const issuer = createWalletClient({ account: accounts[0], chain, transport: http(rpcUrl) });
  const graduate = createWalletClient({ account: accounts[4], chain, transport: http(rpcUrl) });
  const recordLabel = `transcripta-local-orchestrator-proof-${Date.now()}`;
  const credentialId = keccak256(stringToHex(`${recordLabel}|credential`));
  const requestId = keccak256(stringToHex(`${recordLabel}|request`));
  const destination = keccak256(stringToHex(`${recordLabel}|destination`));
  const pdfBytes = text(`fictional transcript proof ${recordLabel}`);
  const documentHash = await sha256(pdfBytes);
  const documentKeyBytes = cryptoApi.getRandomValues(new Uint8Array(32));
  const documentKey = await cryptoApi.subtle.importKey("raw", documentKeyBytes, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
  const payloadIv = cryptoApi.getRandomValues(new Uint8Array(12));
  const encryptedPayload = await cryptoApi.subtle.encrypt({ name: "AES-GCM", iv: payloadIv, additionalData: text(documentHash) }, documentKey, text(JSON.stringify({ record: { studentName: "Local orchestration proof", matriculationNumber: "CFU-LOCAL-QUEUE", programme: "BSc Computer Science", graduationYear: "2026" }, pdf: b64(pdfBytes) })));
  const recipientKeys = await cryptoApi.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveKey"]);
  const recipientPublicKeyJwk = await cryptoApi.subtle.exportKey("jwk", recipientKeys.publicKey);
  const recipientKeyId = await sha256(text(`verifigate-recipient-key-v1|${JSON.stringify(recipientPublicKeyJwk)}`));
  const create = await wait(issuer, "createCredential", [credentialId, accounts[4].address, documentHash]);
  let certification;
  if (scenario === "certified") certification = await wait(issuer, "certifyImportedCredential", [credentialId, keccak256(stringToHex(`${recordLabel}|evidence`))]);
  const keyRegistration = await wait(graduate, "registerRecipientKey", [credentialId, recipientKeyId]);
  const fee = await publicClient.readContract({ address: vaultAddress, abi: vaultAbi, functionName: "deliveryFee" });
  const paid = await wait(graduate, "registerPaidRequest", [requestId, destination], fee);
  const details = await publicClient.readContract({ address: vaultAddress, abi: vaultAbi, functionName: "credentialDetails", args: [credentialId] });
  const expectedVersion = details[2] + (scenario === "certified" ? 0n : 1n);
  const deliveryNonce = details[3] + 1n;
  const authorizationId = keccak256(encodeAbiParameters([{ type: "uint256" }, { type: "address" }, { type: "bytes32" }, { type: "address" }, { type: "bytes32" }, { type: "bytes32" }, { type: "uint64" }, { type: "bytes32" }, { type: "uint64" }], [31337n, vaultAddress, credentialId, accounts[4].address, destination, documentHash, expectedVersion, recipientKeyId, deliveryNonce]));
  const ephemeral = await cryptoApi.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveKey"]);
  const ephemeralPublicKey = await cryptoApi.subtle.exportKey("jwk", ephemeral.publicKey);
  const wrappingKey = await cryptoApi.subtle.deriveKey({ name: "ECDH", public: recipientKeys.publicKey }, ephemeral.privateKey, { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
  const wrapIv = cryptoApi.getRandomValues(new Uint8Array(12));
  const wrappedDocumentKey = await cryptoApi.subtle.encrypt({ name: "AES-GCM", iv: wrapIv, additionalData: text(`${authorizationId}|${destination}|${documentHash}`) }, wrappingKey, documentKeyBytes);
  const envelope = { requestId, authorizationId, destination, recipientInstitution: "Local Receiving Institution", recipientDepartment: "Admissions", recipientEmail: "fictional@example.edu", destinationCountry: "Nigeria", destinationType: "University", purpose: "Local worker proof", applicationReference: "CFU/LOCAL/QUEUE", deliveryNonce: Number(deliveryNonce), transactionHash: `0x${"0".repeat(64)}`, transport: "local-test-transport", recipientKeyId, ephemeralPublicKey, wrappedDocumentKey: b64(new Uint8Array(wrappedDocumentKey)), wrapIv: b64(wrapIv), secureDocument: { documentHash, payloadIv: b64(payloadIv), encryptedPayload: b64(new Uint8Array(encryptedPayload)) }, reference: authorizationId, credentialId, transcriptHash: documentHash, documentHash };
  const enqueueResponse = await fetch(`${appUrl}/api/transcript-requests`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "enqueue-delivery", job: { requestId, credentialId, destination, expectedVersion: expectedVersion.toString(), keyId: recipientKeyId, authorizationId, deliveryNonce: Number(deliveryNonce), recipientKeyId, envelope } }) });
  if (!enqueueResponse.ok) throw new Error(`queue rejected: ${await enqueueResponse.text()}`);
  if (scenario !== "certified") certification = await wait(issuer, "certifyImportedCredential", [credentialId, keccak256(stringToHex(`${recordLabel}|evidence`))]);
  let finalJob;
  for (let attempt = 0; attempt < 30; attempt += 1) { const response = await fetch(`${appUrl}/api/transcript-requests?requestId=${requestId}`); finalJob = (await response.json()).job; if (finalJob?.status === "delivered") break; await new Promise((resolve) => setTimeout(resolve, 500)); }
  if (finalJob?.status !== "delivered") throw new Error(`worker did not deliver: ${JSON.stringify(finalJob)}`);
  const relayResponse = await fetch(`${appUrl}/api/relay?reference=${authorizationId}`);
  const relayBody = await relayResponse.json();
  const retrievedEnvelope = relayBody.payload;
  const peerPublicKey = await cryptoApi.subtle.importKey("jwk", retrievedEnvelope.ephemeralPublicKey, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const recipientWrappingKey = await cryptoApi.subtle.deriveKey({ name: "ECDH", public: peerPublicKey }, recipientKeys.privateKey, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
  const retrievedDocumentKeyBytes = await cryptoApi.subtle.decrypt({ name: "AES-GCM", iv: Uint8Array.from(Buffer.from(retrievedEnvelope.wrapIv, "base64")), additionalData: text(`${authorizationId}|${destination}|${documentHash}`) }, recipientWrappingKey, Uint8Array.from(Buffer.from(retrievedEnvelope.wrappedDocumentKey, "base64")));
  const retrievedDocumentKey = await cryptoApi.subtle.importKey("raw", retrievedDocumentKeyBytes, { name: "AES-GCM" }, false, ["decrypt"]);
  const retrievedPlaintext = await cryptoApi.subtle.decrypt({ name: "AES-GCM", iv: Uint8Array.from(Buffer.from(retrievedEnvelope.secureDocument.payloadIv, "base64")), additionalData: text(documentHash) }, retrievedDocumentKey, Uint8Array.from(Buffer.from(retrievedEnvelope.secureDocument.encryptedPayload, "base64")));
  const retrievedPayload = JSON.parse(new TextDecoder().decode(retrievedPlaintext));
  const retrievedDocumentHash = await sha256(Uint8Array.from(Buffer.from(retrievedPayload.pdf, "base64")));
  if (retrievedDocumentHash.toLowerCase() !== documentHash.toLowerCase()) throw new Error("retrieved transcript hash mismatch");
  const logs = finalJob.delivery ? { officialTapeOutProcessor: finalJob.delivery.officialTapeOutProcessor, officialTapeOutCircuitId: finalJob.delivery.officialTapeOutCircuitId, policyInputs: finalJob.delivery.policyInputs, policyAllowed: finalJob.delivery.policyAllowed } : {};
  console.log(JSON.stringify({ localOnly: true, scenario, chainId: 31337, credentialId, requestId, createCredentialTxHash: create.hash, createCredentialGasUsed: create.receipt.gasUsed.toString(), recipientKeyRegistrationTxHash: keyRegistration.hash, paidRequestTxHash: paid.hash, paidRequestGasUsed: paid.receipt.gasUsed.toString(), certificationTxHash: certification?.hash ?? null, certificationGasUsed: certification?.receipt.gasUsed.toString() ?? null, delivery: finalJob.delivery, tapeOutEvidence: logs, relayAccepted: relayResponse.ok, relayReference: relayBody.reference, ciphertextHash: relayBody.payload?.documentHash, retrievalDecrypted: true, retrievedDocumentHash, hashMatches: retrievedDocumentHash.toLowerCase() === documentHash.toLowerCase(), workerStatus: finalJob.status }, null, 2));
}

main().catch((error) => { console.error(error instanceof Error ? error.stack ?? error.message : error); process.exitCode = 1; });
