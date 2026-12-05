"use client";

import { ArrowRight, CircleAlert, ExternalLink, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { EXPLORER_TX_BASE } from "../lib/mainnet-audit";

const facts = [
  { label: "Approved academic record", explanation: "The university has already approved or certified the record." },
  { label: "Correct payment", explanation: "The request meets the configured transcript fee." },
  { label: "Right recipient and destination", explanation: "The requester and destination match the record." },
  { label: "Current, active version", explanation: "The record is not withdrawn and its version is current." },
];

type Result = { input: string; outputs: { firstPair: number; secondPair: number; combined: number }; allowed: boolean; processor: string; circuitId: number; execution: string; transactionHash: null; networkFee: string };

export default function TapeOutEvaluator({ onEvaluated }: { onEvaluated?: () => void }) {
  const [conditions, setConditions] = useState([true, true, true, true]);
  const [result, setResult] = useState<Result>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const packed = conditions.reduce((value, enabled, index) => value | (enabled ? 1 << index : 0), 0);
  const input = `0x${packed.toString(16).padStart(2, "0")}`;

  const evaluate = async () => {
    if (busy) return;
    setBusy(true);
    setError("");
    setResult(undefined);
    try {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 16_000);
      try {
        const response = await fetch(`/api/tapeout-evaluate?input=${input}`, { cache: "no-store", signal: controller.signal });
        const body = await response.json() as Result & { error?: string };
        if (!response.ok) throw new Error(body.error || "Live evaluation is unavailable.");
        if (body.input !== input || !body.outputs || body.execution !== "read-only eth_call") throw new Error("The live result could not be validated.");
        setResult(body);
        onEvaluated?.();
      } finally { window.clearTimeout(timeout); }
    } catch { setError("Live TapeOut evaluation is unavailable. No result was substituted. Try again later."); }
    finally { setBusy(false); }
  };

  return <div className="tapeout-evaluator">
    <p className="tapeout-intro">Choose the conditions, then ask the official TapeOut processor on X Layer to evaluate them. This is a live read-only check.</p>
    <div className="tapeout-facts">{facts.map((fact, index) => <label key={fact.label} className={conditions[index] ? "enabled" : ""}><input type="checkbox" checked={conditions[index]} onChange={(event) => { setConditions((current) => current.map((value, item) => item === index ? event.target.checked : value)); setResult(undefined); setError(""); }} /><span><strong>{fact.label}</strong><small>{fact.explanation}</small></span></label>)}</div>
    <div className="tapeout-action"><button className="button button-primary" disabled={busy} onClick={() => void evaluate()}>{busy ? "Evaluating on X Layer…" : "Evaluate on X Layer"} <ArrowRight size={16} /></button><span>Read-only · no payment, receipt or network fee</span></div>
    {error && <div className="guided-result failure" role="alert"><CircleAlert size={19} /><div><strong>Live result unavailable</strong><span>{error}</span></div></div>}
    {result && <div className={`guided-result ${result.allowed ? "success" : "failure"}`} role="status"><ShieldCheck size={19} /><div><strong>{result.allowed ? "Delivery eligible" : "Delivery not eligible"}</strong><span>Official processor returned {result.outputs.firstPair}, {result.outputs.secondPair}, then {result.outputs.combined} for input {result.input}. This was a live read-only evaluation, not a delivery request.</span></div></div>}
    <div className="tapeout-historical"><strong>Historical vault-enforced delivery</strong><p>On December 1, the deployed vault submitted all four true conditions (`0x0f`), emitted a successful policy event, and authorized one paid delivery. The X Layer RPC receipt confirms this transaction; OKLink may not display it. This transaction is separate from your interactive checks.</p><a href={`${EXPLORER_TX_BASE}0x64097928b10e6de59df0387bf9da33eb88aca178d44910043834685cfd369ef5`} target="_blank" rel="noreferrer">Open OKLink lookup <ExternalLink size={14} /></a></div>
  </div>;
}
