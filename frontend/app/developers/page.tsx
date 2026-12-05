"use client";

import Link from "next/link";
import {
  ArrowLeft,
  Check,
  CircleAlert,
  Code2,
  ExternalLink,
  FileCode2,
  GitBranch,
  ShieldCheck,
  Terminal,
  TestTube2,
  Wifi,
  WifiOff,
} from "lucide-react";
import { useEffect, useState } from "react";
import { deployment } from "../../lib/deployment";

const configuredVault = deployment.vaultAddress ?? "Not configured";
const configuredCredential = deployment.demoCredentialId ?? "Not configured";

export default function DevelopersPage() {
  const [serviceAvailable, setServiceAvailable] = useState(true);
  const [reference, setReference] = useState("");
  const [tamperStatus, setTamperStatus] = useState("");

  useEffect(() => {
    setServiceAvailable(window.localStorage.getItem("verifigate.universityServiceAvailable") !== "false");
  }, []);

  const toggleService = () => {
    const next = !serviceAvailable;
    setServiceAvailable(next);
    window.localStorage.setItem("verifigate.universityServiceAvailable", String(next));
    window.dispatchEvent(new Event("verifigate-service-change"));
  };

  const tamperRelay = async () => {
    setTamperStatus("Tampering…");
    const response = await fetch("/api/relay", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "tamper", reference }),
    });
    setTamperStatus(response.ok ? "Relay object tampered. Verification should now fail." : "No relay object found for that reference.");
  };

  return (
    <main className="developer-shell">
      <header className="developer-header">
        <Link className="brand-lockup" href="/"><span className="brand-symbol"><ShieldCheck size={18} aria-hidden="true" /></span>Transcripta</Link>
        <div className="developer-nav"><span className="developer-chip"><Code2 size={14} aria-hidden="true" /> Developer workspace</span><Link className="text-link" href="/demo">Explore product <ExternalLink size={14} aria-hidden="true" /></Link></div>
      </header>
      <div className="developer-container">
        <div className="developer-intro"><Link className="back-link" href="/"><ArrowLeft size={15} aria-hidden="true" /> Back to product</Link><span className="section-label">Technical demonstration</span><h1>Proof behind the product.</h1><p>This route keeps implementation evidence visible for builders and judges without putting protocol details in front of academic users.</p></div>
        <div className="developer-banner"><CircleAlert size={18} aria-hidden="true" /><div><strong>{deployment.submissionPreview ? "Public read-only product tour" : deployment.mode === "public" ? "Public deployment boundary" : "Local processor boundary"}</strong><p>{deployment.submissionPreview ? "Product screens show fictional browser data. The linked X Layer receipts below are genuine historical transactions from the earlier vault. The refined write workflow runs against the newer vault architecture in a local fork." : deployment.mode === "public" ? "This technical proof of concept supports public X Layer reads and injected-wallet transactions. The intended managed SaaS signing model for authenticated institutional users is not implemented here." : "The earlier academic approval netlist runs through an independently implemented TAP-02-compatible processor in a local Anvil fork. The official X Layer processor remains a separate read-only fork reference for delivery policy circuit 47; no public Transcripta deployment is represented here."}</p></div></div>
        {deployment.submissionPreview && <div className="developer-banner"><FileCode2 size={18} aria-hidden="true" /><div><strong>Inspectable X Layer and TapeOut evidence</strong><p><a className="text-link" href="https://www.oklink.com/x-layer/evm/tx/0x64097928b10e6de59df0387bf9da33eb88aca178d44910043834685cfd369ef5" target="_blank" rel="noreferrer">OKLink delivery lookup</a> · <a className="text-link" href="https://github.com/dalamaa/Transcripta/blob/main/docs/TECHNICAL_EVIDENCE.md" target="_blank" rel="noreferrer">Transaction and circuit evidence</a> · <a className="text-link" href="https://github.com/dalamaa/Transcripta/blob/main/docs/ECOSYSTEM_VALUE.md" target="_blank" rel="noreferrer">Ecosystem economics</a></p><p>The delivery is confirmed by an X Layer RPC receipt; OKLink may not display it. CredentialVault requires the official TapeOut circuit 47 policy. A denied or unavailable policy reverts delivery; it cannot create a successful authorization. Network gas, circuit execution and Transcripta service revenue are separate.</p></div></div>}
        <div className="developer-grid">
          <section className="developer-card"><div className="developer-card-head"><div className="developer-icon"><GitBranch size={19} aria-hidden="true" /></div><div><span className="section-label">Architecture</span><h2>{deployment.mode === "public" ? "Public hybrid deployment" : "Hybrid local proof"}</h2></div></div><dl className="technical-list"><div><dt>CredentialVault</dt><dd><code>{configuredVault}</code><span>Application-owned approval state</span></dd></div><div><dt>Demo credential</dt><dd><code>{configuredCredential}</code><span>Fictional record reference</span></dd></div><div><dt>Approval processor</dt><dd><code>{deployment.compatibleProcessor ?? "TAP-02-compatible deployment"}</code><span>Circuit {deployment.compatibleCircuitId.toString()} · registered NAND/LATCH/REF netlists</span></dd></div><div><dt>Delivery policy</dt><dd><code>{deployment.officialTapeOutProcessor ?? "Official processor configured after deployment"}</code><span>Official circuit {deployment.officialTapeOutCircuitId.toString()} · composed delivery policy</span></dd></div><div><dt>Document storage</dt><dd><code>encrypted storage abstraction</code><span>Encrypted payload only; no TapeRelay claim</span></dd></div></dl></section>
          <section className="developer-card"><div className="developer-card-head"><div className="developer-icon"><TestTube2 size={19} aria-hidden="true" /></div><div><span className="section-label">Validation</span><h2>What has passed</h2></div></div><ul className="proof-list"><li><Check size={16} aria-hidden="true" /><span>52 Solidity tests pass, including all 16 fact-derived delivery input combinations, TAP-02 execution, role authentication, order, payment, replay, revocation and processor failure checks.</span></li><li><Check size={16} aria-hidden="true" /><span>Native X Layer fork tests pass for official circuit 47 and the existing stateful processor read.</span></li><li><Check size={16} aria-hidden="true" /><span>Recipient verification reads ciphertext and checks the configured chain independently.</span></li></ul></section>
          {!deployment.submissionPreview && <section className="developer-card wide"><div className="developer-card-head"><div className="developer-icon">{serviceAvailable ? <Wifi size={19} aria-hidden="true" /> : <WifiOff size={19} aria-hidden="true" />}</div><div><span className="section-label">Outage demonstration</span><h2>University service availability</h2></div><span className={`developer-service-status ${serviceAvailable ? "up" : "down"}`}>{serviceAvailable ? "Available" : "Unavailable"}</span></div><p className="developer-muted">This flag represents the optional local university-record service at http://127.0.0.1:3010. Stop experiments/local-university-record-service.mjs to make that process unavailable. Recipient verification does not use it for the encrypted relay or CredentialVault checks, so an already authorized request can still be retrieved.</p><button className="button button-secondary" onClick={toggleService}>{serviceAvailable ? "Simulate university outage" : "Restore university service"}</button></section>}
          {!deployment.submissionPreview && <section className="developer-card wide"><div className="developer-card-head"><div className="developer-icon"><FileCode2 size={19} aria-hidden="true" /></div><div><span className="section-label">Tamper test</span><h2>Corrupt a local relay object</h2></div></div><p className="developer-muted">Enter a request reference from a completed delivery. This changes only the local encrypted object and gives the verifier a real integrity failure to detect.</p><div className="developer-test-row"><input className="form-input" value={reference} onChange={(event) => setReference(event.target.value)} placeholder="Delivery request reference" /><button className="button button-secondary" disabled={!reference.trim()} onClick={() => void tamperRelay()}>Tamper object</button></div>{tamperStatus && <p className="developer-muted" role="status">{tamperStatus}</p>}</section>}
          <section className="developer-card wide"><div className="developer-card-head"><div className="developer-icon"><Terminal size={19} aria-hidden="true" /></div><div><span className="section-label">Reproduction</span><h2>Run the local demonstration</h2></div></div><div className="code-block"><div><span className="code-comment"># Start an X Layer mainnet fork</span><code>anvil --fork-url https://xlayerrpc.okx.com --chain-id 31337</code></div><div><span className="code-comment"># Build contracts</span><code>forge build</code></div><div><span className="code-comment"># Run issue → approve → deliver through the compatible processor</span><code>node frontend/scripts/local-anvil-demo.mjs</code></div></div></section>
        </div>
        <footer className="developer-footer"><span>Transcripta technical workspace · {deployment.networkName}</span><Link href="/institution">Return to institution portal <ExternalLink size={14} aria-hidden="true" /></Link></footer>
      </div>
    </main>
  );
}
