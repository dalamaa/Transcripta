"use client";

import Link from "next/link";
import {
  ArrowLeft,
  BadgeCheck,
  Check,
  ChevronDown,
  CircleAlert,
  Download,
  FileCheck2,
  LockKeyhole,
  Search,
  ShieldCheck,
} from "lucide-react";
import { useEffect, useState } from "react";
import { parseEventLogs, type Hex } from "viem";
import {
  configuredPublicClient,
  configuredVault,
  stateNumber,
  vaultAbi,
  type CredentialDetailsRead,
  type CredentialStateRead,
} from "../../lib/vault";
import {
  decryptDeliveryEnvelope,
  downloadBytes,
  loadRecords,
  saveRecords,
  type AcademicRecord,
  type DeliveryRecord,
} from "../../lib/secure-record";
import { updateRequest } from "../../lib/request-state";
import { deployment, explorerTransactionUrl } from "../../lib/deployment";

type VerificationPayload = Record<string, unknown>;
type VerificationRecord = Omit<AcademicRecord, "secureDocument" | "deliveries">;
type ParsedLog = {
  eventName?: string;
  args?: Record<string, unknown>;
};

const deliveryPolicyAbi = [
  {
    type: "function",
    name: "processor",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "address" }],
  },
  {
    type: "function",
    name: "circuitId",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint256" }],
  },
] as const;

const zeroHash = `0x${"0".repeat(64)}`;

function isHash(value: unknown): value is Hex {
  return typeof value === "string" && /^0x[0-9a-fA-F]{64}$/.test(value);
}

function shortHash(value: unknown) {
  const text = String(value ?? "");
  return text.length > 14 ? `${text.slice(0, 8)}…${text.slice(-6)}` : text;
}

function humanReference(delivery: DeliveryRecord, record: VerificationRecord) {
  const year =
    record.graduationYear || new Date(delivery.createdAt).getFullYear();
  const suffix =
    Number.parseInt(delivery.authorizationId.slice(-4), 16) % 10000;
  return `CFU/TR/${year}/${String(suffix).padStart(4, "0")}`;
}

function friendlyVerificationError(error: unknown) {
  const message = error instanceof Error ? error.message.toLowerCase() : "";
  if (
    message.includes("not found") ||
    message.includes("unavailable") ||
    message.includes("expired") ||
    message.includes("fetch")
  )
    return "This secure link is unavailable or has expired. Request a new delivery from the issuing university.";
  if (message.includes("recipient") || message.includes("key"))
    return "This secure delivery is not authorized for this recipient device.";
  if (message.includes("revok") || message.includes("certif"))
    return "This credential is no longer available for recipient verification.";
  if (
    message.includes("hash") ||
    message.includes("authentication") ||
    message.includes("tamper")
  )
    return "The retrieved transcript failed its integrity check and was not released.";
  if (
    message.includes("authorization") ||
    message.includes("tapeout") ||
    message.includes("transaction") ||
    message.includes("policy")
  )
    return "The delivery authorization could not be confirmed. The transcript was not released.";
  return "We couldn’t verify this transcript. Please request a new secure delivery from the issuing university.";
}

async function recordRecipientEvent(
  reference: string,
  event: "verified" | "downloaded",
) {
  try {
    await fetch("/api/relay", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "access", reference, event }),
    });
  } catch {
    // Access telemetry is best-effort and never changes the authorization result.
  }
}

function recordLocalDeliveryStage(
  authorizationId: string,
  stage: "recipient_accessed" | "recipient_downloaded",
) {
  const records = loadRecords();
  let requestId: Hex | undefined;
  let changed = false;
  const nextRecords = records.map((academicRecord) => ({
    ...academicRecord,
    deliveries: academicRecord.deliveries.map((item) => {
      if (item.authorizationId.toLowerCase() !== authorizationId.toLowerCase())
        return item;
      changed = true;
      requestId = item.requestId;
      return {
        ...item,
        accessedAt: item.accessedAt ?? new Date().toISOString(),
        ...(stage === "recipient_downloaded"
          ? { downloadedAt: new Date().toISOString() }
          : {}),
      };
    }),
  }));
  if (changed) saveRecords(nextRecords);
  if (requestId) updateRequest(requestId, { deliveryStage: stage });
}

export default function VerifyPage() {
  const [reference, setReference] = useState("");
  const [checked, setChecked] = useState(false);
  const [passed, setPassed] = useState(false);
  const [error, setError] = useState("");
  const [payload, setPayload] = useState<VerificationPayload>();
  const [record, setRecord] = useState<VerificationRecord>();
  const [delivery, setDelivery] = useState<DeliveryRecord>();
  const [pdfBytes, setPdfBytes] = useState<Uint8Array>();
  const [issuedAt, setIssuedAt] = useState<string>();
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [universityAvailable, setUniversityAvailable] = useState(true);

  useEffect(() => {
    const value = new URLSearchParams(window.location.search).get("reference");
    setReference(value ?? "");
  }, []);

  const verify = async () => {
    setChecked(false);
    setPassed(false);
    setError("");
    setPayload(undefined);
    setRecord(undefined);
    setDelivery(undefined);
    setPdfBytes(undefined);
    setDetailsOpen(false);
    setDownloaded(false);

    try {
      if (!reference || !isHash(reference))
        throw new Error("The secure reference is invalid.");
      const response = await fetch(
        `/api/relay?reference=${encodeURIComponent(reference)}`,
        { cache: "no-store" },
      );
      if (!response.ok) throw new Error("The secure delivery was not found.");
      const body = (await response.json()) as { payload?: VerificationPayload };
      if (!body.payload)
        throw new Error("The encrypted delivery was not found.");
      setUniversityAvailable(false);

      const envelope = body.payload;
      const credentialId = String(envelope.credentialId ?? "") as Hex;
      const authorizationId = String(envelope.authorizationId ?? "") as Hex;
      const documentHash = String(envelope.documentHash ?? "") as Hex;
      const transcriptHash = String(envelope.transcriptHash ?? "") as Hex;
      const destination = String(envelope.destination ?? "") as Hex;
      const recipientKeyId = String(envelope.recipientKeyId ?? "") as Hex;
      const transactionHash = String(envelope.transactionHash ?? "") as Hex;
      const deliveryNonce = Number(envelope.deliveryNonce ?? 0);
      if (
        ![
          credentialId,
          authorizationId,
          documentHash,
          transcriptHash,
          destination,
          recipientKeyId,
          transactionHash,
        ].every(isHash) ||
        !Number.isSafeInteger(deliveryNonce) ||
        deliveryNonce < 1
      )
        throw new Error("The secure delivery metadata is invalid.");
      if (authorizationId.toLowerCase() !== reference.toLowerCase())
        throw new Error(
          "The delivery authorization does not match this reference.",
        );

      const client = configuredPublicClient();
      const [state, details, registeredKey, certified, policyAddress] =
        await Promise.all([
          client.readContract({
            address: configuredVault!,
            abi: vaultAbi,
            functionName: "credentialState",
            args: [credentialId],
          }) as Promise<CredentialStateRead>,
          client.readContract({
            address: configuredVault!,
            abi: vaultAbi,
            functionName: "credentialDetails",
            args: [credentialId],
          }) as Promise<CredentialDetailsRead>,
          client.readContract({
            address: configuredVault!,
            abi: vaultAbi,
            functionName: "recipientKeyId",
            args: [credentialId],
          }) as Promise<Hex>,
          client.readContract({
            address: configuredVault!,
            abi: vaultAbi,
            functionName: "certified",
            args: [credentialId],
          }) as Promise<boolean>,
          client.readContract({
            address: configuredVault!,
            abi: vaultAbi,
            functionName: "deliveryPolicy",
          }) as Promise<Hex>,
        ]);
      const approved = stateNumber(state[0]) === 7 || certified;
      if (!approved || state[2] || details[4])
        throw new Error(
          "The credential is revoked or not currently certified.",
        );
      if (
        details[0].toLowerCase() !== transcriptHash.toLowerCase() ||
        details[0].toLowerCase() !== documentHash.toLowerCase()
      )
        throw new Error(
          "The approved transcript hash does not match the encrypted document.",
        );
      if (
        registeredKey.toLowerCase() !== recipientKeyId.toLowerCase() ||
        registeredKey.toLowerCase() === zeroHash
      )
        throw new Error("The delivery is bound to a different recipient key.");
      if (
        !policyAddress ||
        policyAddress.toLowerCase() ===
          "0x0000000000000000000000000000000000000000"
      )
        throw new Error("The TapeOut delivery policy is not configured.");
      const [policyProcessor, policyCircuitId] = await Promise.all([
        client.readContract({
          address: policyAddress,
          abi: deliveryPolicyAbi,
          functionName: "processor",
        }),
        client.readContract({
          address: policyAddress,
          abi: deliveryPolicyAbi,
          functionName: "circuitId",
        }),
      ]);
      if (
        !deployment.officialTapeOutProcessor ||
        policyProcessor.toLowerCase() !==
          deployment.officialTapeOutProcessor.toLowerCase() ||
        policyCircuitId !== deployment.officialTapeOutCircuitId
      )
        throw new Error(
          "The configured delivery policy is not the verified official TapeOut circuit.",
        );

      const computedAuthorization = (await client.readContract({
        address: configuredVault!,
        abi: vaultAbi,
        functionName: "computeAuthorizationId",
        args: [credentialId, destination, BigInt(deliveryNonce)],
      })) as Hex;
      if (computedAuthorization.toLowerCase() !== authorizationId.toLowerCase())
        throw new Error("The delivery authorization could not be confirmed.");

      const receipt = await client.getTransactionReceipt({
        hash: transactionHash,
      });
      if (receipt.status !== "success")
        throw new Error("The delivery authorization transaction failed.");
      const logs = parseEventLogs({
        abi: vaultAbi,
        logs: receipt.logs as never[],
        strict: false,
      }) as unknown as ParsedLog[];
      const authorized = logs.find((log) => {
        if (log.eventName !== "DeliveryAuthorized") return false;
        const args = log.args ?? {};
        return (
          String(args.authorizationId).toLowerCase() ===
            authorizationId.toLowerCase() &&
          String(args.credentialId).toLowerCase() ===
            credentialId.toLowerCase() &&
          String(args.destination).toLowerCase() ===
            destination.toLowerCase() &&
          String(args.transcriptHash).toLowerCase() ===
            transcriptHash.toLowerCase() &&
          BigInt(String(args.credentialVersion)) === details[2] &&
          BigInt(String(args.deliveryNonce)) === BigInt(deliveryNonce)
        );
      });
      const policy = logs.find((log) => {
        if (log.eventName !== "DeliveryPolicyEvaluated") return false;
        const args = log.args ?? {};
        return (
          String(args.credentialId).toLowerCase() ===
            credentialId.toLowerCase() &&
          args.allowed === true &&
          BigInt(String(args.expectedVersion)) === details[2] &&
          BigInt(String(args.currentVersion)) === details[2]
        );
      });
      if (!authorized || !policy)
        throw new Error(
          "The TapeOut delivery authorization event could not be confirmed.",
        );

      const block = await client.getBlock({ blockNumber: receipt.blockNumber });
      const decrypted = await decryptDeliveryEnvelope(envelope);
      const nextDelivery: DeliveryRecord = {
        authorizationId,
        destination,
        recipientKeyId,
        recipientInstitution: String(
          envelope.recipientInstitution ?? "Receiving institution",
        ),
        recipientDepartment: String(envelope.recipientDepartment ?? ""),
        recipientEmail: String(envelope.recipientEmail ?? ""),
        destinationCountry: String(envelope.destinationCountry ?? ""),
        destinationType: String(envelope.destinationType ?? ""),
        purpose: String(envelope.purpose ?? ""),
        applicationReference: String(envelope.applicationReference ?? ""),
        deliveryNonce,
        transactionHash,
        relayStatus: "accepted",
        transport: "local-test-transport",
        createdAt: new Date(Number(block.timestamp) * 1000).toISOString(),
      };
      setPayload(envelope);
      setRecord(decrypted.record);
      setDelivery(nextDelivery);
      setPdfBytes(decrypted.pdfBytes);
      setIssuedAt(
        new Date(Number(block.timestamp) * 1000).toLocaleDateString("en-GB", {
          day: "numeric",
          month: "long",
          year: "numeric",
        }),
      );
      setPassed(true);
      recordLocalDeliveryStage(reference, "recipient_accessed");
      void recordRecipientEvent(reference, "verified");
    } catch (verificationError) {
      setUniversityAvailable(false);
      setError(friendlyVerificationError(verificationError));
    } finally {
      setChecked(true);
    }
  };

  const humanReferenceValue =
    delivery && record ? humanReference(delivery, record) : "";

  return (
    <main className="verify-shell">
      <header className="verify-header">
        <Link className="brand-lockup" href="/recipient">
          <span className="brand-symbol">
            <ShieldCheck size={18} aria-hidden="true" />
          </span>
          Transcripta
        </Link>
        <Link className="text-link" href="/recipient">
          <ArrowLeft size={15} aria-hidden="true" /> Back to secure deliveries
        </Link>
      </header>
      <section className="verify-page" aria-labelledby="verify-title">
        <div className="verify-intro">
          <span className="verify-icon">
            <FileCheck2 size={23} aria-hidden="true" />
          </span>
          <span className="section-label">Recipient verification</span>
          <h1 id="verify-title">Official transcript delivery</h1>
          <p>
            Confirm the issuing institution, recipient authorization and
            document integrity before downloading.
          </p>
        </div>
        <section className="verify-card" aria-labelledby="check-title">
          <div className="verify-card-head">
            <div>
              <span className="section-label">Secure delivery reference</span>
              <h2 id="check-title">Verify before access</h2>
            </div>
            <Search size={19} aria-hidden="true" />
          </div>
          <label className="field-group" htmlFor="verification-reference">
            <span className="form-label">Reference</span>
            <input
              id="verification-reference"
              className="form-input"
              value={reference}
              onChange={(event) => setReference(event.target.value)}
              autoComplete="off"
            />
          </label>
          <div className="verify-actions">
            <button
              className="button button-primary"
              onClick={() => void verify()}
              disabled={!reference || !configuredVault}
            >
              Verify secure delivery <Check size={16} aria-hidden="true" />
            </button>
          </div>
          {checked && !passed && (
            <div className="verify-result failure">
              <CircleAlert size={19} aria-hidden="true" />
              <div>
                <h2>Verification could not be completed</h2>
                <p>{error}</p>
              </div>
            </div>
          )}
          {checked && passed && record && delivery && (
            <div className="verify-result success">
              <BadgeCheck size={19} aria-hidden="true" />
              <div>
                <h2>Verified and authorized for this recipient</h2>
                <p>
                  Integrity, current credential status, recipient binding and
                  the official TapeOut delivery authorization were confirmed.
                </p>
              </div>
            </div>
          )}
        </section>
        {passed && record && delivery && payload && (
          <section className="verified-record" aria-labelledby="record-title">
            <div className="verified-record-heading">
              <div>
                <span className="section-label">
                  Cedarfield University · Office of the Registrar
                </span>
                <h2 id="record-title">Official academic transcript</h2>
              </div>
              <span className="status-badge success">
                <BadgeCheck size={13} aria-hidden="true" /> Current
              </span>
            </div>
            <dl className="verification-grid">
              <div>
                <dt>Graduate</dt>
                <dd>{record.studentName}</dd>
              </div>
              <div>
                <dt>Qualification</dt>
                <dd>{record.programme}</dd>
              </div>
              <div>
                <dt>Classification</dt>
                <dd>{record.degreeClassification}</dd>
              </div>
              <div>
                <dt>Intended recipient</dt>
                <dd>{delivery.recipientInstitution}</dd>
              </div>
              <div>
                <dt>Transcript reference</dt>
                <dd>{humanReferenceValue}</dd>
              </div>
              <div>
                <dt>Date issued</dt>
                <dd>{issuedAt}</dd>
              </div>
            </dl>
            <div className="verify-download-row">
              <div>
                <strong>Ready for secure download</strong>
                <p>
                  The encrypted document was authenticated against the approved
                  transcript commitment.
                </p>
              </div>
              <button
                className="button button-primary"
                onClick={() => {
            if (pdfBytes)
              downloadBytes(
                      pdfBytes,
                `${record.studentName.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-transcript.pdf`,
              );
            setDownloaded(true);
            recordLocalDeliveryStage(reference, "recipient_downloaded");
            void recordRecipientEvent(reference, "downloaded");
                }}
              >
                <Download size={16} aria-hidden="true" /> Download PDF
              </button>
            </div>
            {downloaded && (
              <p className="verify-download-confirmation">
                <Check size={14} aria-hidden="true" /> Download recorded in the
                local delivery audit.
              </p>
            )}
            <button
              className="verification-details-toggle"
              onClick={() => setDetailsOpen((open) => !open)}
              aria-expanded={detailsOpen}
            >
              Verification details{" "}
              <ChevronDown
                size={15}
                aria-hidden="true"
                className={detailsOpen ? "rotate" : ""}
              />
            </button>
            {detailsOpen && (
              <div className="verification-details">
                <div>
                  <span>Credential status</span>
                  <strong>Certified · not revoked</strong>
                </div>
                <div>
                  <span>Delivery policy</span>
                  <strong>Official TapeOut authorization confirmed</strong>
                </div>
                <div>
                  <span>Network</span>
                  <strong>{deployment.networkName}</strong>
                </div>
                <div>
                  <span>Transcript commitment</span>
                  <strong>{shortHash(payload.documentHash)}</strong>
                </div>
                <div>
                  <span>Authorization transaction</span>
                  <strong>
                    {explorerTransactionUrl(delivery.transactionHash) ? (
                      <a
                        href={explorerTransactionUrl(delivery.transactionHash)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        View public receipt
                      </a>
                    ) : (
                      shortHash(delivery.transactionHash)
                    )}
                  </strong>
                </div>
              </div>
            )}
            <p className="verify-footnote">
              <LockKeyhole size={14} aria-hidden="true" /> A downloaded file
              cannot be remotely recalled. Future verification is blocked if the
              credential is revoked.
            </p>
          </section>
        )}
        <p className="verify-attribution">
          Powered by TapeOut <span aria-hidden="true">·</span> Built on X Layer
        </p>
        <p className="verify-footnote">
          <LockKeyhole size={14} aria-hidden="true" /> Recipient-specific
          encrypted access · University service availability is not required
          after authorization.
        </p>
        {!universityAvailable && checked && passed && (
          <p className="verify-local-note">
            Independent verification used the encrypted delivery package and
            public credential state. No university record service was contacted.
          </p>
        )}
      </section>
    </main>
  );
}
