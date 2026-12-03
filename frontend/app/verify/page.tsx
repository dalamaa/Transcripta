"use client";

import Link from "next/link";
import { ArrowLeft, BadgeCheck, Check, CircleAlert, Download, FileCheck2, LockKeyhole, Search, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import type { Hex } from "viem";
import { useReadContract } from "wagmi";
import { deployment, explorerTransactionUrl } from "../../lib/deployment";
import { configuredVault, configuredPublicClient, stateNumber, vaultAbi, type CredentialDetailsRead, type CredentialStateRead } from "../../lib/vault";
import { decryptDeliveryEnvelope, downloadBytes, type AcademicRecord } from "../../lib/secure-record";

type RelayPayload = Record<string, unknown> & { transactionHash?: string };
const short = (value: string) => value.length > 18 ? `${value.slice(0, 10)}…${value.slice(-6)}` : value;

export default function VerifyPage() {
  const [reference, setReference] = useState("");
  const [payload, setPayload] = useState<RelayPayload>();
  const [credentialId, setCredentialId] = useState<Hex>();
  const [record, setRecord] = useState<AcademicRecord>();
  const [pdf, setPdf] = useState<Uint8Array>();
  const [checked, setChecked] = useState(false);
  const [passed, setPassed] = useState(false);
  const [error, setError] = useState("");
  const [universityAvailable, setUniversityAvailable] = useState(true);
  const stateRead = useReadContract({ address: configuredVault, abi: vaultAbi, functionName: "credentialState", args: credentialId ? [credentialId] : undefined, chainId: deployment.chainId, query: { enabled: Boolean(configuredVault && credentialId) } });
  const detailsRead = useReadContract({ address: configuredVault, abi: vaultAbi, functionName: "credentialDetails", args: credentialId ? [credentialId] : undefined, chainId: deployment.chainId, query: { enabled: Boolean(configuredVault && credentialId) } });
  const certifiedRead = useReadContract({ address: configuredVault, abi: vaultAbi, functionName: "certified", args: credentialId ? [credentialId] : undefined, chainId: deployment.chainId, query: { enabled: Boolean(deployment.mode === "local" && configuredVault && credentialId) } });

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setReference(params.get("reference") ?? "");
    setUniversityAvailable(window.localStorage.getItem("verifigate.universityServiceAvailable") !== "false");
    const update = () => setUniversityAvailable(window.localStorage.getItem("verifigate.universityServiceAvailable") !== "false");
    window.addEventListener("verifigate-service-change", update); return () => window.removeEventListener("verifigate-service-change", update);
  }, []);

  const verify = async () => {
    setChecked(false); setPassed(false); setError(""); setRecord(undefined); setPdf(undefined); setPayload(undefined);
    if (!reference.trim()) { setError("Enter the request reference from the recipient link."); setChecked(true); return; }
    try {
      const response = await fetch(`/api/relay?reference=${encodeURIComponent(reference.trim())}`);
      const body = await response.json() as { payload?: RelayPayload; error?: string };
      if (!response.ok || !body.payload) throw new Error(body.error ?? "The encrypted relay object could not be retrieved.");
      const relayPayload = body.payload;
      const requestedCredential = String(relayPayload.credentialId) as Hex;
      const client = configuredPublicClient();
      const chainState = await client.readContract({ address: configuredVault!, abi: vaultAbi, functionName: "credentialState", args: [requestedCredential] }) as CredentialStateRead;
      const chainDetails = await client.readContract({ address: configuredVault!, abi: vaultAbi, functionName: "credentialDetails", args: [requestedCredential] }) as CredentialDetailsRead;
      const importedCertified = deployment.mode === "local" && Boolean(await client.readContract({ address: configuredVault!, abi: vaultAbi, functionName: "certified", args: [requestedCredential] }));
      if ((stateNumber(chainState[0]) !== 7 && !importedCertified) || chainState[2] || chainDetails[4]) throw new Error("The credential is not currently certified or has been revoked.");
      if (String(chainDetails[0]).toLowerCase() !== String(relayPayload.documentHash).toLowerCase()) throw new Error("The relay document hash does not match the approved credential.");
      const registeredKey = await client.readContract({ address: configuredVault!, abi: vaultAbi, functionName: "recipientKeyId", args: [requestedCredential] }) as Hex;
      if (registeredKey.toLowerCase() !== String(relayPayload.recipientKeyId).toLowerCase()) throw new Error("This delivery is not bound to the registered recipient key.");
      const computedAuthorization = await client.readContract({ address: configuredVault!, abi: vaultAbi, functionName: "computeAuthorizationId", args: [requestedCredential, String(relayPayload.destination) as Hex, BigInt(String(relayPayload.deliveryNonce))] });
      if (String(computedAuthorization).toLowerCase() !== reference.trim().toLowerCase()) throw new Error("The request reference is not bound to this credential, recipient and destination.");
      const decrypted = await decryptDeliveryEnvelope(relayPayload);
      setPayload(relayPayload); setCredentialId(requestedCredential); setRecord(decrypted.record as AcademicRecord); setPdf(decrypted.pdfBytes); setPassed(true); setChecked(true);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Verification failed."); setChecked(true); }
  };

  const stateData = stateRead.data as CredentialStateRead | undefined;
  const detailsData = detailsRead.data as CredentialDetailsRead | undefined;
  const contractApproved = Boolean(stateData && (stateNumber(stateData[0]) === 7 || certifiedRead.data) && !stateData[2] && !detailsData?.[4]);
  const verified = checked && passed && Boolean(record && pdf && payload && !error);
  const transactionHash = typeof payload?.transactionHash === "string" ? payload.transactionHash : undefined;
  return <main className="verify-shell"><header className="verify-header"><Link className="brand-lockup" href="/"><span className="brand-symbol"><ShieldCheck size={18} aria-hidden="true" /></span>Transcripta</Link><Link className="text-link" href="/"><ArrowLeft size={15} aria-hidden="true" /> Back to Transcripta</Link></header><section className="verify-page"><div className="verify-intro"><div className="verify-icon"><Search size={22} aria-hidden="true" /></div><span className="section-label">Recipient verification</span><h1>Confirm an academic record.</h1><p>Retrieve the encrypted transcript, check its hash against the certified credential and verify the recipient-specific authorization.</p></div><section className="verify-card"><div className="verify-card-head"><div><span className="section-label">Independent lookup · {deployment.networkName}</span><h2>Delivery request</h2></div><LockKeyhole size={20} aria-hidden="true" /></div><label className="form-label" htmlFor="reference">Request reference</label><input className="form-input" id="reference" value={reference} onChange={(event) => { setReference(event.target.value); setChecked(false); }} placeholder="Paste the recipient link reference" /><div className="secure-identity-note"><LockKeyhole size={16} aria-hidden="true" /><span>This browser uses the enrolled recipient identity. The private key never enters the link or relay.</span></div><div className="verify-actions"><button className="button button-primary" disabled={!reference.trim()} onClick={() => void verify()}><Search size={16} aria-hidden="true" /> Verify and retrieve</button></div>{!universityAvailable && <div className="verify-message warning"><CircleAlert size={17} aria-hidden="true" /><span>University service unavailable. This lookup is continuing through encrypted storage and public CredentialVault state.</span></div>}{checked && <div className={`verify-result ${verified ? "success" : "failure"}`}>{verified ? <><div className="result-icon"><Check size={21} aria-hidden="true" /></div><div><span className="result-kicker">Verified request</span><h2>Integrity and authorization checks passed.</h2><p>The transcript was retrieved, decrypted with the supplied recipient key and matched to the certified on-chain credential.</p>{payload?.transactionHash && explorerTransactionUrl(String(payload.transactionHash)) && <a className="text-link" href={explorerTransactionUrl(String(payload.transactionHash))} target="_blank" rel="noreferrer">View public delivery confirmation</a>}</div></> : <><div className="result-icon"><CircleAlert size={21} aria-hidden="true" /></div><div><span className="result-kicker">Verification failed</span><h2>The transcript was not verified.</h2><p>{error || "One or more required checks did not pass."}</p></div></>}</div>}</section>{verified && record && pdf && <section className="verified-record"><div className="verified-header"><div className="university-mark">C</div><div><span className="section-label">Issuing university</span><h2>Cedarfield University</h2></div><span className="verified-pill"><BadgeCheck size={15} aria-hidden="true" /> Verified</span></div><div className="verified-details"><div><span>Graduate</span><strong>{record.studentName}</strong></div><div><span>Qualification</span><strong>{record.programme}</strong></div><div><span>Matriculation</span><strong>{record.matriculationNumber}</strong></div><div><span>Document hash</span><strong>{short(String(payload?.documentHash ?? ""))}</strong></div></div><div className="secure-access-note"><FileCheck2 size={17} aria-hidden="true" /><div><strong>Encrypted transcript retrieved independently.</strong><p>The relay returned ciphertext only; the browser decrypted it after the recipient key and on-chain checks passed.</p></div></div><button className="button button-primary" onClick={() => downloadBytes(pdf, `${record.studentName.replaceAll(" ", "-")}-transcript.pdf`)}><Download size={16} aria-hidden="true" /> Download transcript PDF</button></section>}{credentialId && !verified && stateRead.isLoading && <p className="verify-footnote">Checking CredentialVault…</p>}<div className="verify-footnote"><ShieldCheck size={15} aria-hidden="true" /> Verification does not prevent a recipient from copying an authorized document.</div></section></main>;
}
