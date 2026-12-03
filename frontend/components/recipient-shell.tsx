"use client";

import Link from "next/link";
import { ArrowRight, Search, ShieldCheck } from "lucide-react";
import { useState } from "react";

export default function RecipientShell() {
  const [reference, setReference] = useState("");

  return (
    <main className="recipient-shell">
      <header className="recipient-header">
        <Link className="brand-lockup" href="/"><span className="brand-symbol"><ShieldCheck size={18} aria-hidden="true" /></span>Transcripta</Link>
        <span className="recipient-chip">Receiving institution</span>
      </header>
      <section className="recipient-card content-card">
        <span className="section-label">Recipient verification</span>
        <h1>Check an academic record.</h1>
        <p>Enter the delivery reference supplied by the graduate. Verification checks the public credential state and the encrypted delivery package.</p>
        <form onSubmit={(event) => { event.preventDefault(); if (reference.trim()) window.location.assign(`/verify?reference=${encodeURIComponent(reference.trim())}`); }}>
          <label className="field-group" htmlFor="recipient-reference"><span className="form-label">Delivery reference</span><input id="recipient-reference" className="form-input" value={reference} onChange={(event) => setReference(event.target.value)} placeholder="Paste the delivery reference" /></label>
          <button className="button button-primary" type="submit" disabled={!reference.trim()}>Verify record <ArrowRight size={16} aria-hidden="true" /></button>
        </form>
        <Link className="text-link recipient-secondary-link" href="/verify"><Search size={15} aria-hidden="true" /> Open the full verification page</Link>
      </section>
    </main>
  );
}
