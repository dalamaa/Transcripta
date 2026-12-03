"use client";

import Link from "next/link";
import { Activity, Building2, CircleAlert, CreditCard, FileCheck2, LayoutDashboard, LockKeyhole, ReceiptText, Settings, ShieldCheck, Users } from "lucide-react";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { deployment } from "../lib/deployment";
import { formatNgn, settlementLabel, TRANSCRIPT_FEE_NGN } from "../lib/currency";
import { loadDemoAwareRecords, loadDemoAwareRequests } from "../lib/demo-data";
import { loadRecords } from "../lib/secure-record";
import { loadRequests, requestStatusLabel } from "../lib/request-state";

type ServiceStatus = { endpoint: string; available: boolean };

export default function AdminShell({ authorized = false }: { authorized?: boolean }) {
  const [records, setRecords] = useState(authorized ? loadRecords() : []);
  const [requests, setRequests] = useState(authorized ? loadRequests() : []);
  const [authError, setAuthError] = useState("");
  const [relay, setRelay] = useState<{ available: boolean; replicas: ServiceStatus[] }>();
  const [chain, setChain] = useState<"checking" | "available" | "unavailable">("checking");
  useEffect(() => {
    if (!authorized) return;
    setRecords(loadDemoAwareRecords(loadRecords())); setRequests(loadDemoAwareRequests(loadRequests()));
    void fetch("/api/relay?health=1").then((response) => response.json()).then((value) => setRelay(value)).catch(() => setRelay({ available: false, replicas: [] }));
    fetch(deployment.rpcUrl, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_chainId", params: [] }) }).then((response) => { setChain(response.ok ? "available" : "unavailable"); }).catch(() => setChain("unavailable"));
  }, [authorized]);
  if (!authorized) return <AdminAccessGate />;
  const delivered = requests.filter((item) => item.status === "delivered").length;
  const outstanding = requests.filter((item) => item.status === "action_required").length;
  const payments = requests.filter((item) => item.paymentStatus !== "unpaid").reduce((sum, item) => sum + (item.displayAmountNgn ?? TRANSCRIPT_FEE_NGN), 0);
  const nav = ["Overview", "Institutions", "Operations", "Billing", "Support", "Settings"];
  return <main className="admin-shell"><aside className="admin-sidebar"><Link className="brand-lockup" href="/"><span className="brand-symbol"><ShieldCheck size={18} aria-hidden="true" /></span>Transcripta</Link><span className="admin-kicker">Platform administration</span><nav>{nav.map((item, index) => <button className={index === 0 ? "active" : ""} key={item}>{index === 0 ? <LayoutDashboard size={16} aria-hidden="true" /> : index === 1 ? <Building2 size={16} aria-hidden="true" /> : index === 2 ? <Activity size={16} aria-hidden="true" /> : index === 3 ? <CreditCard size={16} aria-hidden="true" /> : index === 4 ? <Users size={16} aria-hidden="true" /> : <Settings size={16} aria-hidden="true" />}{item}</button>)}</nav><div className="admin-sidebar-note"><LockKeyhole size={15} aria-hidden="true" /> Restricted operator access<br /><small>Academic records remain under institutional authority.</small></div></aside><section className="admin-main"><header className="admin-header"><div><span className="section-label">Operator console</span><h1>Service overview</h1><p>Actual local activity and service checks for the Transcripta demonstration.</p></div><Link className="button button-secondary" href="/institution">Open institution portal</Link></header><div className="demo-note">Seeded local history · fictional activity · no Naira settlement is connected</div><div className="metric-grid four"><AdminMetric value="1" label="Active institutions" icon={<Building2 size={16} aria-hidden="true" />} /><AdminMetric value={String(records.filter((item) => item.recordStatus === "certified" || item.certification?.status === "certified").length)} label="Certified records" icon={<FileCheck2 size={16} aria-hidden="true" />} /><AdminMetric value={String(delivered)} label="Transcripts delivered" icon={<ReceiptText size={16} aria-hidden="true" />} /><AdminMetric value={formatNgn(payments)} label="Recorded payments · NGN" icon={<CreditCard size={16} aria-hidden="true" />} /></div><div className="admin-grid"><section className="content-card"><div className="card-title"><div><span className="section-label">Operations</span><h2>Live service checks</h2></div><span className="status-badge neutral">{outstanding} open issues</span></div><AdminStatus label="X Layer / local chain RPC" status={chain === "available" ? "Available" : chain === "checking" ? "Checking" : "Unavailable"} /><AdminStatus label="Encrypted storage transport" status={relay?.available ? "Available" : relay ? "Unavailable" : "Checking"} /><AdminStatus label="Official TapeOut delivery gate" status={deployment.officialTapeOutProcessor ? "Configured" : "Not configured"} /><AdminStatus label="External email delivery" status="Not configured · local transport only" /></section><section className="content-card"><div className="card-title"><div><span className="section-label">Work queue</span><h2>Recent requests</h2></div></div>{requests.length ? requests.slice(0, 6).map((request) => <div className="admin-request" key={request.requestId}><div><strong>{request.studentName}</strong><small>{request.recipientInstitution} · {settlementLabel(request.settlement, request.paymentStatus)}</small></div><span className={`status-badge ${request.status === "delivered" ? "success" : request.status === "action_required" ? "warning" : "neutral"}`}>{requestStatusLabel(request.status)}</span></div>) : <p className="admin-empty">No request activity recorded yet.</p>}</section></div><section className="admin-disclosure"><CircleAlert size={17} aria-hidden="true" /><p>This local operator route reports browser and service activity only. It does not grant the platform operator authority to alter academic grades, certify records or impersonate university officers.</p></section></section></main>;
}

function AdminAccessGate() {
  const [token, setToken] = useState("");
  const [error, setError] = useState("");
  const submit = async (event: FormEvent) => { event.preventDefault(); setError(""); const response = await fetch("/api/admin/session", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token }) }); const body = await response.json().catch(() => ({})); if (!response.ok) { setError(String(body.error ?? "Administrator authentication failed.")); return; } window.location.reload(); };
  return <main className="admin-shell"><section className="admin-main"><div className="admin-access-gate content-card"><span className="section-label">Restricted workspace</span><h1>Administrator access required</h1><p>This route is reserved for authorized platform administrators. It does not expose university records or demo identities until a server-side administrator session is established.</p><form onSubmit={submit}><label className="field-group" htmlFor="admin-token"><span className="form-label">Administrator token</span><input id="admin-token" className="form-input" type="password" autoComplete="current-password" value={token} onChange={(event) => setToken(event.target.value)} /></label><button className="button button-primary" type="submit">Authenticate</button>{error && <p className="inline-error" role="alert">{error}</p>}</form><Link className="text-link" href="/institution">Return to institution portal</Link></div></section></main>;
}

function AdminMetric({ value, label, icon }: { value: string; label: string; icon: ReactNode }) { return <section className="metric-card"><span className="metric-icon">{icon}</span><span className="metric-label">{label}</span><strong>{value}</strong><small>Actual local data</small></section>; }
function AdminStatus({ label, status }: { label: string; status: string }) { const good = status === "Available" || status === "Configured"; return <div className="admin-status"><span className={`status-dot ${good ? "green" : "amber"}`} /><span><strong>{label}</strong><small>{status}</small></span></div>; }
