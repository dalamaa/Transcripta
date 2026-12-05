"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, BadgeCheck, Building2, Check, CircleAlert, Download, FileCheck2, GraduationCap, Inbox, LockKeyhole, RotateCcw, Search, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { DEMO_STORAGE_KEY, digest, guide, initialGuidedState, loadGuidedState, samplePdf, saveGuidedState, type GuidedState } from "../lib/guided-demo";
import { downloadBytes } from "../lib/secure-record";
import MainnetHistory from "./mainnet-history";
import TapeOutEvaluator from "./tapeout-evaluator";

const labels = ["Graduate", "Destination", "Review and pay", "Issuing university", "Receiving institution", "Verify and download", "Integrity check", "Mainnet history", "TapeOut evaluation"];

export default function GuidedExperience() {
  const [state, setState] = useState<GuidedState>(initialGuidedState);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void (async () => {
      const loaded = loadGuidedState();
      const actualDigest = await digest(samplePdf());
      if (!active) return;
      if (loaded.originalDigest && loaded.originalDigest !== actualDigest) {
        setState(initialGuidedState());
      } else setState({ ...loaded, originalDigest: actualDigest });
      setReady(true);
    })();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (ready) saveGuidedState(state);
  }, [ready, state]);

  const patch = (update: Partial<GuidedState>) => setState((current) => ({ ...current, ...update }));
  const next = (update: Partial<GuidedState> = {}) => {
    setError("");
    setState((current) => ({ ...current, ...update, step: Math.min(current.step + 1, labels.length - 1), highestStep: Math.max(current.highestStep, Math.min(current.step + 1, labels.length - 1)) }));
  };
  const back = () => { setError(""); patch({ step: Math.max(0, state.step - 1) }); };
  const reset = () => { window.sessionStorage.removeItem(DEMO_STORAGE_KEY); setError(""); setState({ ...initialGuidedState(), originalDigest: state.originalDigest }); };

  const verifyOriginal = async () => {
    setBusy(true);
    try {
      const actual = await digest(samplePdf());
      if (actual !== state.originalDigest) throw new Error("The original document no longer matches its saved fingerprint.");
      patch({ verified: true });
      setError("");
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Verification failed."); }
    finally { setBusy(false); }
  };

  const verifyAltered = async () => {
    setBusy(true);
    try {
      const actual = await digest(samplePdf(true));
      patch({ alteredRejected: actual !== state.originalDigest, integrityCompleted: actual !== state.originalDigest });
      setError(actual === state.originalDigest ? "The modified document unexpectedly matched. Please reset the demo." : "");
    } catch { setError("The altered document could not be checked."); }
    finally { setBusy(false); }
  };

  const download = () => {
    if (!state.verified) return;
    downloadBytes(samplePdf(), "selene-okoro-demonstration-transcript.pdf");
    patch({ downloaded: true });
  };

  return <main className="guided-shell">
    <header className="guided-header">
      <Link className="brand-lockup" href="/"><span className="brand-symbol"><ShieldCheck size={19} aria-hidden="true" /></span>Transcripta</Link>
      <span className="guided-demo-tag">Interactive demonstration</span>
      <div className="guided-header-actions"><button className="button button-quiet" onClick={reset}><RotateCcw size={15} /> Reset</button><Link className="button button-secondary" href="/">Exit</Link></div>
    </header>
    <div className="guided-layout">
      <aside className="guided-rail" aria-label="Demo progress">
        <p className="guided-rail-heading">Selene&apos;s transcript</p>
        <ol>{labels.map((label, index) => <li key={label} className={index === state.step ? "current" : index < state.step ? "complete" : ""}><span>{index < state.step ? <Check size={13} /> : index + 1}</span><strong>{label}</strong></li>)}</ol>
        <div className="guided-rail-foot"><LockKeyhole size={15} /> Your actions stay in this browser tab.</div>
      </aside>
      <div className="guided-main">
        <div className="guided-topline"><span>{state.step + 1} of {labels.length}</span><span>{state.step <= 2 ? "Graduate portal" : state.step === 3 ? "University portal" : state.step <= 5 ? "Receiving institution" : state.step === 6 ? "Integrity exercise" : state.step === 7 ? "Historical evidence" : "Live policy check"}</span></div>
        {!ready ? <p role="status">Preparing the demonstration…</p> : <>
          {state.step === 0 && <section className="guided-panel">
            <div className="guided-role"><GraduationCap size={18} /> Graduate portal</div>
            <h1>Request Selene&apos;s transcript</h1>
            <p className="guided-instruction">Review the preloaded academic record, then choose it for this request.</p>
            <div className="guided-record"><div className="guided-record-head"><span className="guided-crest">C</span><span>Cedarfield University</span><BadgeCheck size={18} /></div><div className="guided-record-body"><span className="guided-kicker">Academic record</span><h2>{guide.graduate.name}</h2><p>{guide.graduate.programme}</p><dl><div><dt>Matriculation</dt><dd>{guide.graduate.matriculationNumber}</dd></div><div><dt>Graduated</dt><dd>{guide.graduate.graduationYear}</dd></div><div><dt>Record status</dt><dd>Ready for eligible requests</dd></div></dl></div></div>
            <button className="button button-primary guided-primary" onClick={() => next({ recordSelected: true })}>Use this record <ArrowRight size={16} /></button>
          </section>}
          {state.step === 1 && <section className="guided-panel">
            <div className="guided-role"><GraduationCap size={18} /> Graduate portal</div><h1>Where should it go?</h1><p className="guided-instruction">Select the receiving institution for Selene&apos;s request.</p>
            <label className="guided-field"><span>Receiving institution</span><select className="form-input" value={state.destination} onChange={(event) => patch({ destination: event.target.value })}><option value="">Choose an institution</option><option value={guide.destination.institution}>{guide.destination.institution}</option></select></label>
            {state.destination && <div className="guided-destination"><Building2 size={19} /><div><strong>{guide.destination.institution}</strong><span>{guide.destination.department} · {guide.destination.country}<br />{guide.destination.email}</span></div></div>}
            <button className="button button-primary guided-primary" disabled={!state.destination} onClick={() => next()}>Continue to review <ArrowRight size={16} /></button>
          </section>}
          {state.step === 2 && <section className="guided-panel">
            <div className="guided-role"><GraduationCap size={18} /> Graduate portal</div><h1>Review your request</h1><p className="guided-instruction">Confirm the record and destination before completing the demonstration payment.</p>
            <div className="guided-summary"><div><span>Graduate</span><strong>{guide.graduate.name}</strong></div><div><span>Transcript</span><strong>{guide.graduate.programme}</strong></div><div><span>Receiving institution</span><strong>{state.destination}</strong></div><div><span>Receiving office</span><strong>{guide.destination.department}</strong></div><div><span>Transcript fee</span><strong>₦15,000</strong></div></div>
            <p className="guided-payment-note">Demonstration payment — no real funds charged.</p>
            <button className="button button-primary guided-primary" onClick={() => next({ paymentConfirmed: true })}>Confirm demonstration payment <ArrowRight size={16} /></button>
          </section>}
          {state.step === 3 && <section className="guided-panel">
            <div className="guided-role"><Building2 size={18} /> Issuing university</div><h1>The same request, already moving</h1><p className="guided-instruction">Open Selene&apos;s request to see how an eligible transcript is processed.</p>
            <div className="guided-queue-row"><span className="guided-queue-icon"><FileCheck2 size={21} /></span><div><strong>{guide.graduate.name}</strong><span>{guide.institutionReference} · {state.destination}</span></div><span className="guided-status">Delivered</span><button className="button button-secondary" onClick={() => patch({ requestOpened: true })}>{state.requestOpened ? "Opened" : "Open request"}</button></div>
            {state.requestOpened && <div className="guided-process"><div><Check size={15} /><span>Payment confirmed</span></div><div><Check size={15} /><span>Approved record found</span></div><div><Check size={15} /><span>Eligibility checked automatically</span></div><div><Check size={15} /><span>Delivery made available to {state.destination}</span></div><p>Routine eligible deliveries continue without another staff approval or manual dispatch.</p></div>}
            <button className="button button-primary guided-primary" disabled={!state.requestOpened} onClick={() => next()}>View receiving institution <ArrowRight size={16} /></button>
          </section>}
          {state.step === 4 && <section className="guided-panel">
            <div className="guided-role"><Inbox size={18} /> Receiving institution</div><h1>A transcript is waiting</h1><p className="guided-instruction">Open the notification addressed to Northbridge Graduate School.</p>
            <div className="guided-mail"><div><span className="guided-crest">C</span><div><strong>Cedarfield University Registry</strong><span>Transcript delivery for {guide.graduate.name}</span></div><span className="guided-status">New</span></div><dl><div><dt>Reference</dt><dd>{guide.institutionReference}</dd></div><div><dt>Destination</dt><dd>{state.destination}</dd></div></dl><button className="button button-primary" onClick={() => { patch({ notificationOpened: true }); next({ notificationOpened: true }); }}>Open transcript <ArrowRight size={16} /></button></div>
          </section>}
          {state.step === 5 && <section className="guided-panel">
            <div className="guided-role"><Search size={18} /> Receiving institution</div><h1>Verify Selene&apos;s transcript</h1><p className="guided-instruction">Check the generated PDF against the original document fingerprint before downloading.</p>
            <div className="guided-document"><div className="guided-document-icon"><FileCheck2 size={30} /></div><div><strong>{guide.graduate.name} — academic transcript.pdf</strong><span>Cedarfield University · {guide.institutionReference}</span></div></div>
            {state.verified ? <div className="guided-result success" role="status"><BadgeCheck size={19} /><div><strong>Document integrity verified</strong><span>The PDF matches the original fingerprint saved for this browser session.</span></div></div> : <button className="button button-primary guided-primary" disabled={busy} onClick={() => void verifyOriginal()}>{busy ? "Checking document…" : "Verify transcript"} <ArrowRight size={16} /></button>}
            {state.verified && <div className="guided-inline-actions"><button className="button button-primary" onClick={download}><Download size={16} /> Download verified PDF</button><button className="button button-secondary" disabled={!state.downloaded} onClick={() => next()}>Try an integrity check <ArrowRight size={16} /></button></div>}
            <p className="guided-fineprint">This is a browser-local integrity demonstration for a fictional record. It does not certify Selene&apos;s transcript against the deployed blockchain vault.</p>
          </section>}
          {state.step === 6 && <section className="guided-panel">
            <div className="guided-role"><ShieldCheck size={18} /> Integrity exercise</div><h1>What if a grade changes?</h1><p className="guided-instruction">Change one grade in a copy, then check that copy against the original fingerprint.</p>
            <div className="guided-grade"><div><strong>CSC401 · Advanced Software Engineering</strong><span>Original grade</span></div><strong>A</strong><ArrowRight size={17} /><strong className={state.altered ? "altered" : ""}>{state.altered ? "B" : "A"}</strong></div>
            {!state.altered && <button className="button button-secondary guided-primary" onClick={() => patch({ altered: true })}>Change grade from A to B</button>}
            {state.altered && !state.alteredRejected && <button className="button button-primary guided-primary" disabled={busy} onClick={() => void verifyAltered()}>{busy ? "Checking modified PDF…" : "Verify modified PDF"} <ArrowRight size={16} /></button>}
            {state.alteredRejected && <div className="guided-result failure" role="status"><CircleAlert size={19} /><div><strong>Verification failed as expected</strong><span>The modified PDF has a different fingerprint. The original verified PDF remains available.</span></div></div>}
            {state.alteredRejected && <button className="button button-secondary guided-primary" onClick={() => { patch({ altered: false, alteredRejected: false }); }}>Restore original copy</button>}
            {state.alteredRejected && <button className="button button-primary guided-primary guided-next-evidence" onClick={() => next()}>Explore mainnet history <ArrowRight size={16} /></button>}
            <p className="guided-fineprint">Both checks compute SHA-256 from the actual PDF bytes in this tab.</p>
          </section>}
          {state.step === 7 && <section className="guided-panel guided-audit-panel">
            <div className="guided-role"><ShieldCheck size={18} /> Historical blockchain evidence</div><h1>What the chain actually recorded</h1><p className="guided-instruction">Open any event to see the actor, record version and exact values in its receipt.</p>
            <MainnetHistory onCorrectionExplored={() => patch({ correctionExplored: true })} />
            <button className="button button-primary guided-primary" disabled={!state.correctionExplored} onClick={() => next({ historyViewed: true })}>Evaluate TapeOut conditions <ArrowRight size={16} /></button>
          </section>}
          {state.step === 8 && <section className="guided-panel guided-audit-panel">
            <div className="guided-role"><ShieldCheck size={18} /> Live X Layer evaluation</div><h1>What makes a delivery eligible?</h1>
            <TapeOutEvaluator onEvaluated={() => patch({ tapeoutEvaluated: true })} />
            {state.tapeoutEvaluated && <div className="guided-complete"><strong>You&apos;ve completed Selene&apos;s journey.</strong><span>Use Back to revisit a step, Reset to begin again, or Exit to return to Transcripta.</span></div>}
          </section>}
          {error && <p className="guided-error" role="alert">{error}</p>}
          <div className="guided-bottom"><button className="button button-quiet" disabled={state.step === 0} onClick={back}><ArrowLeft size={15} /> Back</button><span>Fictional academic record · no real payment or delivery</span></div>
        </>}
      </div>
    </div>
  </main>;
}
