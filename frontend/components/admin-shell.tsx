"use client";

import Link from "next/link";
import {
  Activity,
  BadgeCheck,
  Building2,
  Check,
  CircleAlert,
  CreditCard,
  FileCheck2,
  LayoutDashboard,
  LockKeyhole,
  ReceiptText,
  Search,
  Settings,
  ShieldCheck,
  Users,
  Wifi,
  WifiOff,
} from "lucide-react";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { deployment } from "../lib/deployment";
import { formatNgn, settlementLabel, TRANSCRIPT_FEE_NGN } from "../lib/currency";
import { loadDemoAwareRecords, loadDemoAwareRequests } from "../lib/demo-data";
import { loadRecords, type AcademicRecord } from "../lib/secure-record";
import {
  loadRequests,
  requestIssueLabel,
  requestStatusLabel,
  type TranscriptRequest,
} from "../lib/request-state";
import {
  createSaaSInstitution,
  loadSaaSInstitutions,
  saveSaaSInstitutions,
  type SaaSInstitution,
} from "../lib/saas-demo";

type ServiceStatus = { endpoint: string; available: boolean };
type AdminSection = "overview" | "institutions" | "operations" | "billing" | "support" | "settings";

const nav: { id: AdminSection; label: string; icon: typeof LayoutDashboard }[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "institutions", label: "Institutions", icon: Building2 },
  { id: "operations", label: "Operations", icon: Activity },
  { id: "billing", label: "Billing", icon: CreditCard },
  { id: "support", label: "Support", icon: Users },
  { id: "settings", label: "Settings", icon: Settings },
];

const titles: Record<AdminSection, [string, string]> = {
  overview: ["Service overview", "Monitor institutions, delivery activity and the services that keep Transcripta running."],
  institutions: ["Institutions", "Onboard universities progressively without requiring them to replace their existing academic systems."],
  operations: ["Operations", "Review processing queues, service health and delivery evidence from the local demonstration."],
  billing: ["Billing", "Separate university transcript revenue from platform pricing, network fees and operating costs."],
  support: ["Support", "Keep institutional issues visible without giving the platform operator academic authority."],
  settings: ["Settings", "Review platform configuration, access boundaries and the services connected to this environment."],
};

export default function AdminShell({ authorized = false }: { authorized?: boolean }) {
  const [section, setSection] = useState<AdminSection>("overview");
  const [records, setRecords] = useState<AcademicRecord[]>([]);
  const [requests, setRequests] = useState<TranscriptRequest[]>([]);
  const [institutions, setInstitutions] = useState<SaaSInstitution[]>([]);
  const [selectedInstitutionId, setSelectedInstitutionId] = useState("");
  const [relay, setRelay] = useState<{ available: boolean; replicas: ServiceStatus[] }>();
  const [chain, setChain] = useState<"checking" | "available" | "unavailable">("checking");
  const [processor, setProcessor] = useState<"checking" | "available" | "unavailable">("checking");
  const [lastChecked, setLastChecked] = useState<Date>();

  const refresh = async () => {
    setRecords(loadDemoAwareRecords(loadRecords()));
    setRequests(loadDemoAwareRequests(loadRequests()));
    setInstitutions(loadSaaSInstitutions());
    const rpcPayload = (method: string, params: unknown[] = []) => fetch(deployment.rpcUrl, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) }).then((response) => response.json() as Promise<{ result?: string }>);
    try {
      const response = await rpcPayload("eth_chainId");
      setChain(response.result?.toLowerCase() === `0x${deployment.chainId.toString(16)}` ? "available" : "unavailable");
    } catch {
      setChain("unavailable");
    }
    if (deployment.officialTapeOutProcessor) {
      try {
        const response = await rpcPayload("eth_getCode", [deployment.officialTapeOutProcessor, "latest"]);
        setProcessor(response.result && response.result !== "0x" ? "available" : "unavailable");
      } catch {
        setProcessor("unavailable");
      }
    } else {
      setProcessor("unavailable");
    }
    try {
      const response = await fetch("/api/relay?health=1");
      setRelay(await response.json() as { available: boolean; replicas: ServiceStatus[] });
    } catch {
      setRelay({ available: false, replicas: [] });
    }
    setLastChecked(new Date());
  };

  useEffect(() => {
    if (!authorized) return;
    void refresh();
    const timer = window.setInterval(() => void refresh(), 30_000);
    return () => window.clearInterval(timer);
  }, [authorized]);

  useEffect(() => {
    if (!selectedInstitutionId && institutions[0]) setSelectedInstitutionId(institutions[0].id);
  }, [institutions, selectedInstitutionId]);

  if (!authorized) return <AdminAccessGate />;

  const activeInstitutions = institutions.filter((item) => item.status === "active").length;
  const certifiedRecords = records.filter((item) => item.recordStatus === "certified" || item.certification?.status === "certified").length;
  const delivered = requests.filter((item) => item.status === "delivered").length;
  const institutionRevenue = requests.filter((item) => item.paymentStatus !== "unpaid").reduce((sum, item) => sum + (item.displayAmountNgn ?? TRANSCRIPT_FEE_NGN), 0);
  const platformRevenue = requests.reduce((sum, item) => sum + (String(item.settlement) === "platform-test" ? (item.displayAmountNgn ?? 0) : 0), 0);
  const openIssues = requests.filter((item) => item.status === "action_required");
  const processing = requests.filter((item) => item.status === "processing" || item.status === "processing_delivery");
  const failed = requests.filter((item) => item.lastError || item.issue === "unresolved_delivery_failure");
  const gasUnits = records.flatMap((record) => record.deliveries).reduce((sum, delivery) => sum + Number(delivery.gasUsed ?? 0), 0);
  const selectedInstitution = institutions.find((item) => item.id === selectedInstitutionId);
  const scopedRecords = selectedInstitution ? records.filter((item) => item.institutionId === selectedInstitution.id) : records;
  const scopedRequests = selectedInstitution ? requests.filter((item) => item.credentialId && scopedRecords.some((record) => record.credentialId === item.credentialId)) : requests;

  let content: ReactNode;
  if (section === "institutions") {
    content = <InstitutionsPage institutions={institutions} records={records} selectedId={selectedInstitutionId} onSelect={setSelectedInstitutionId} onChange={(next) => { setInstitutions(next); saveSaaSInstitutions(next); }} />;
  } else if (section === "operations") {
    content = <OperationsPage processing={processing} failed={failed} openIssues={openIssues} gasUnits={gasUnits} chain={chain} processor={processor} relay={relay} lastChecked={lastChecked} />;
  } else if (section === "billing") {
    content = <BillingPage institutions={institutions} requests={requests} institutionRevenue={institutionRevenue} platformRevenue={platformRevenue} gasUnits={gasUnits} />;
  } else if (section === "support") {
    content = <SupportPage openIssues={openIssues} />;
  } else if (section === "settings") {
    content = <SettingsPage chain={chain} processor={processor} relay={relay} />;
  } else {
    content = <OverviewPage activeInstitutions={activeInstitutions} certifiedRecords={certifiedRecords} delivered={delivered} platformRevenue={platformRevenue} institutionRevenue={institutionRevenue} openIssues={openIssues} processing={processing} chain={chain} processor={processor} relay={relay} selectedInstitution={selectedInstitution} scopedRecords={scopedRecords} scopedRequests={scopedRequests} />;
  }

  return <main className="admin-shell"><aside className="admin-sidebar"><Link className="brand-lockup" href="/"><span className="brand-symbol"><ShieldCheck size={18} aria-hidden="true" /></span>Transcripta</Link><span className="admin-kicker">Platform administration</span><nav aria-label="Platform administration">{nav.map((item) => { const Icon = item.icon; return <button className={section === item.id ? "active" : ""} key={item.id} onClick={() => setSection(item.id)}><Icon size={16} aria-hidden="true" /> {item.label}</button>; })}</nav><div className="admin-sidebar-note"><LockKeyhole size={15} aria-hidden="true" /> Restricted operator access<br /><small>Academic records remain under institutional authority.</small></div></aside><section className="admin-main"><header className="admin-header"><div><span className="section-label">Operator console</span><h1>{titles[section][0]}</h1><p>{titles[section][1]}</p></div><Link className="button button-secondary" href="/institution">Open institution portal</Link></header><div className="demo-note">Local control-room demonstration · fictional records · no external billing or provisioning</div>{content}</section></main>;
}

function OverviewPage({ activeInstitutions, certifiedRecords, delivered, platformRevenue, institutionRevenue, openIssues, processing, chain, processor, relay, selectedInstitution, scopedRecords, scopedRequests }: { activeInstitutions: number; certifiedRecords: number; delivered: number; platformRevenue: number; institutionRevenue: number; openIssues: TranscriptRequest[]; processing: TranscriptRequest[]; chain: string; processor: string; relay?: { available: boolean; replicas: ServiceStatus[] }; selectedInstitution?: SaaSInstitution; scopedRecords: AcademicRecord[]; scopedRequests: TranscriptRequest[] }) {
  const scopedRevenue = scopedRequests.filter((item) => item.paymentStatus !== "unpaid").reduce((sum, item) => sum + (item.displayAmountNgn ?? TRANSCRIPT_FEE_NGN), 0);
  return <><section className="metric-grid four"><AdminMetric value={String(activeInstitutions)} label="Active institutions" icon={<Building2 size={16} aria-hidden="true" />} /><AdminMetric value={String(certifiedRecords)} label="Certified academic records" icon={<FileCheck2 size={16} aria-hidden="true" />} /><AdminMetric value={String(delivered)} label="Transcript deliveries" icon={<ReceiptText size={16} aria-hidden="true" />} /><AdminMetric value={formatNgn(platformRevenue)} label="Platform revenue" icon={<CreditCard size={16} aria-hidden="true" />} note="No platform fee recorded" /></section><div className="admin-grid"><section className="content-card"><div className="card-title"><div><span className="section-label">Service health</span><h2>Measured checks</h2></div><Badge good={chain === "available" && Boolean(relay?.available)}>{chain === "available" && relay?.available ? "Available" : "Review"}</Badge></div><AdminStatus label="Configured chain RPC" status={chain === "available" ? "Available" : chain === "checking" ? "Checking" : "Unavailable"} /><AdminStatus label="Official TapeOut processor" status={processor === "available" ? "Bytecode found" : processor === "checking" ? "Checking" : "Unavailable"} /><AdminStatus label="Encrypted storage replicas" status={relay ? `${relay.replicas.filter((item) => item.available).length} of ${relay.replicas.length} available` : "Checking"} /><AdminStatus label="External settlement" status="Not connected" /></section><section className="content-card"><div className="card-title"><div><span className="section-label">Work queue</span><h2>Requires attention</h2></div><Badge warning={openIssues.length > 0}>{openIssues.length} open</Badge></div>{openIssues.slice(0, 5).map((request) => <div className="admin-request" key={request.requestId}><div><strong>{request.studentName}</strong><small>{requestIssueLabel(request.issue)} · {request.recipientInstitution}</small></div><span className="status-badge warning">{requestStatusLabel(request.status)}</span></div>)}{!openIssues.length && <p className="admin-empty">No open operational exceptions.</p>}{processing.length > 0 && <p className="admin-inline-note">{processing.length} request{processing.length === 1 ? " is" : "s are"} still processing.</p>}</section></div><section className="content-card admin-scope-card"><div className="card-title"><div><span className="section-label">Tenant scope</span><h2>{selectedInstitution?.name ?? "All institutions"}</h2></div><span className="status-badge neutral">Scoped view</span></div><p>Institution records and requests are counted by institution identity. The platform operator can configure a tenant but cannot certify, correct or withdraw its academic records.</p><div className="admin-scope-stats"><span><strong>{scopedRecords.length}</strong> records</span><span><strong>{scopedRequests.length}</strong> requests</span><span><strong>{formatNgn(scopedRevenue)}</strong> institution revenue</span></div></section></>;
}

function InstitutionsPage({ institutions, records, selectedId, onSelect, onChange }: { institutions: SaaSInstitution[]; records: AcademicRecord[]; selectedId: string; onSelect: (id: string) => void; onChange: (institutions: SaaSInstitution[]) => void }) {
  const [showForm, setShowForm] = useState(false);
  const [query, setQuery] = useState("");
  const filtered = institutions.filter((item) => item.name.toLowerCase().includes(query.trim().toLowerCase()));
  return <><div className="admin-section-actions"><label className="search-field"><Search size={16} aria-hidden="true" /><span className="sr-only">Search institutions</span><input className="form-input" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search institutions" /></label><button className="button button-primary" onClick={() => setShowForm((value) => !value)}>{showForm ? "Close onboarding" : "Onboard institution"}</button></div>{showForm && <OnboardingForm onCreated={(institution) => { onChange([...institutions, institution]); onSelect(institution.id); setShowForm(false); }} />}<section className="content-card"><div className="card-title"><div><span className="section-label">Tenant directory</span><h2>Institution accounts</h2></div><span className="status-badge neutral">{institutions.length} configured</span></div><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Institution</th><th>Administrator</th><th>Pricing</th><th>Records</th><th>Status</th><th /></tr></thead><tbody>{filtered.map((institution) => <tr key={institution.id}><td><strong>{institution.name}</strong><small>{institution.country} · {institution.hostedPortal}</small></td><td><strong>{institution.administratorName}</strong><small>{institution.administratorEmail}</small></td><td><strong>{formatNgn(institution.transcriptFeeNgn)}</strong><small>{institution.pricingModel === "per-delivery" ? "Per delivery" : "Subscription"}</small></td><td><strong>{records.filter((item) => item.institutionId === institution.id).length}</strong><small>Academic records</small></td><td><Badge good={institution.status === "active"} warning={institution.status !== "active"}>{institution.status === "active" ? "Active" : institution.status === "pending-verification" ? "Pending verification" : "Draft"}</Badge></td><td><button className="button button-secondary button-small" onClick={() => onSelect(institution.id)}>{selectedId === institution.id ? "Selected" : "View"}</button></td></tr>)}</tbody></table></div><p className="admin-inline-note">Local onboarding stores fictional configuration in this browser only. DNS, SSO, sender verification, banking settlement and external provisioning remain manual production steps.</p></section></>;
}

function OnboardingForm({ onCreated }: { onCreated: (institution: SaaSInstitution) => void }) {
  const [form, setForm] = useState({ name: "", country: "Nigeria", administratorName: "", administratorEmail: "", logoReference: "", brandColor: "#1769e0", hostedPortal: "", customDomain: "", senderEmail: "", transcriptFeeNgn: "15000", platformFeeNgn: "0", pricingModel: "per-delivery" as "per-delivery" | "subscription", settlementProvider: "Local demonstration configuration" });
  const [error, setError] = useState("");
  const set = (key: keyof typeof form, value: string) => setForm((old) => ({ ...old, [key]: value }));
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!form.name.trim() || !form.administratorName.trim() || !form.administratorEmail.includes("@") || !form.senderEmail.includes("@")) { setError("Enter the institution, administrator and sender details before saving."); return; }
    onCreated(createSaaSInstitution({ ...form, name: form.name.trim(), logoReference: form.logoReference.trim() || form.name.trim().slice(0, 1).toUpperCase(), hostedPortal: form.hostedPortal.trim() || `${form.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.transcripta.local`, transcriptFeeNgn: Number(form.transcriptFeeNgn) || TRANSCRIPT_FEE_NGN, platformFeeNgn: Number(form.platformFeeNgn) || 0 }));
  };
  return <section className="content-card onboarding-card"><div className="card-title"><div><span className="section-label">Institutional onboarding</span><h2>Configure a new university</h2></div><span className="status-badge neutral">Pending verification</span></div><p className="admin-inline-note">This records the configuration a university would review. It does not create DNS records, send email, connect a bank or deploy infrastructure.</p><form onSubmit={submit}><div className="form-grid two"><Field label="Institution name" value={form.name} onChange={(value) => set("name", value)} placeholder="Northbridge University" /><Field label="Country" value={form.country} onChange={(value) => set("country", value)} placeholder="Nigeria" /><Field label="Administrator name" value={form.administratorName} onChange={(value) => set("administratorName", value)} placeholder="Registrar name" /><Field label="Administrator email" value={form.administratorEmail} onChange={(value) => set("administratorEmail", value)} placeholder="registrar@example.edu" type="email" /><Field label="Logo or brand reference" value={form.logoReference} onChange={(value) => set("logoReference", value)} placeholder="N" required={false} /><Field label="Brand colour" value={form.brandColor} onChange={(value) => set("brandColor", value)} placeholder="#1769e0" /><Field label="Hosted portal address" value={form.hostedPortal} onChange={(value) => set("hostedPortal", value)} placeholder="northbridge.transcripta.local" required={false} /><Field label="Custom domain (optional)" value={form.customDomain} onChange={(value) => set("customDomain", value)} placeholder="records.example.edu" required={false} /><Field label="Official sender email" value={form.senderEmail} onChange={(value) => set("senderEmail", value)} placeholder="registrar@example.edu" type="email" /><Field label="Transcript fee (NGN)" value={form.transcriptFeeNgn} onChange={(value) => set("transcriptFeeNgn", value)} placeholder="15000" type="number" /><Field label="Illustrative platform fee (NGN)" value={form.platformFeeNgn} onChange={(value) => set("platformFeeNgn", value)} placeholder="0" type="number" required={false} /><label className="field-group"><span className="form-label">Pricing model</span><select className="form-input" value={form.pricingModel} onChange={(event) => set("pricingModel", event.target.value)}><option value="per-delivery">Per delivery</option><option value="subscription">Subscription</option></select></label></div>{error && <p className="inline-error" role="alert">{error}</p>}<button className="button button-primary" type="submit">Save onboarding configuration</button></form></section>;
}

function OperationsPage({ processing, failed, openIssues, gasUnits, chain, processor, relay, lastChecked }: { processing: TranscriptRequest[]; failed: TranscriptRequest[]; openIssues: TranscriptRequest[]; gasUnits: number; chain: string; processor: string; relay?: { available: boolean; replicas: ServiceStatus[] }; lastChecked?: Date }) {
  return <><section className="metric-grid four"><AdminMetric value={String(processing.length)} label="Processing queue" icon={<Activity size={16} aria-hidden="true" />} /><AdminMetric value={String(failed.length)} label="Failed or retrying" icon={<CircleAlert size={16} aria-hidden="true" />} /><AdminMetric value={String(openIssues.length)} label="Institution exceptions" icon={<BadgeCheck size={16} aria-hidden="true" />} /><AdminMetric value={gasUnits ? gasUnits.toLocaleString() : "Not measured"} label="Measured gas units" icon={<Activity size={16} aria-hidden="true" />} note={gasUnits ? "Recorded delivery evidence" : "No local receipt evidence"} /></section><div className="admin-grid"><section className="content-card"><div className="card-title"><div><span className="section-label">Infrastructure</span><h2>Current service checks</h2></div><span className="status-badge neutral">{lastChecked ? `Checked ${lastChecked.toLocaleTimeString()}` : "Checking"}</span></div><AdminStatus label="Chain RPC" status={chain === "available" ? "Available" : chain === "checking" ? "Checking" : "Unavailable"} /><AdminStatus label="Official TapeOut processor bytecode" status={processor === "available" ? "Bytecode found" : processor === "checking" ? "Checking" : "Unavailable"} /><AdminStatus label="Storage replica health" status={relay ? `${relay.replicas.filter((item) => item.available).length} of ${relay.replicas.length} available` : "Checking"} /><AdminStatus label="Notification transport" status={relay ? relay.available ? "Available" : "Unavailable" : "Checking"} /></section><section className="content-card"><div className="card-title"><div><span className="section-label">Queue policy</span><h2>Fail-closed processing</h2></div><Badge good>Enforced</Badge></div><p className="admin-paragraph">A delivery remains pending or enters Requires attention when its record, authorization or storage step is unavailable. The operator can retry infrastructure work but cannot approve an academic record or bypass the official delivery check.</p><div className="admin-policy-list"><span><Check size={14} aria-hidden="true" /> Duplicate requests are retained</span><span><Check size={14} aria-hidden="true" /> Failed dispatches remain attributable</span><span><Check size={14} aria-hidden="true" /> Academic approvals remain institution-owned</span></div></section></div><RequestTable title="Processing and failed requests" requests={[...failed, ...processing]} /> </>;
}

function BillingPage({ institutions, requests, institutionRevenue, platformRevenue, gasUnits }: { institutions: SaaSInstitution[]; requests: TranscriptRequest[]; institutionRevenue: number; platformRevenue: number; gasUnits: number }) {
  return <><section className="metric-grid four"><AdminMetric value={formatNgn(institutionRevenue)} label="Institution transcript revenue" icon={<ReceiptText size={16} aria-hidden="true" />} note="Seeded/local receipts" /><AdminMetric value={formatNgn(platformRevenue)} label="Platform revenue" icon={<CreditCard size={16} aria-hidden="true" />} note="No platform fee recorded" /><AdminMetric value={gasUnits ? gasUnits.toLocaleString() : "Not measured"} label="Network usage" icon={<Activity size={16} aria-hidden="true" />} note="Gas units, not OKB revenue" /><AdminMetric value="Not configured" label="Infrastructure cost" icon={<Settings size={16} aria-hidden="true" />} note="No external billing connected" /></section><section className="content-card"><div className="card-title"><div><span className="section-label">Commercial reporting</span><h2>Separation of funds and obligations</h2></div><span className="status-badge neutral">Demonstration only</span></div><div className="billing-list"><BillingRow label="Institution settlement obligation" value={formatNgn(institutionRevenue)} detail="Transcript fees belong to the configured institution; no bank settlement is connected." /><BillingRow label="Transcripta platform revenue" value={formatNgn(platformRevenue)} detail="Zero recorded because no platform fee is charged in this environment." /><BillingRow label="X Layer network fees" value={gasUnits ? `${gasUnits.toLocaleString()} gas units` : "Not measured"} detail="Network usage is evidence, not platform revenue or TapeOut protocol income." /><BillingRow label="Infrastructure operating cost" value="Not configured" detail="No paid storage, email or cloud cost is represented here." /></div></section><section className="content-card"><div className="card-title"><div><span className="section-label">Configured pricing</span><h2>Institution pricing models</h2></div></div><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Institution</th><th>Transcript fee</th><th>Platform fee</th><th>Model</th><th>Settlement</th></tr></thead><tbody>{institutions.map((institution) => <tr key={institution.id}><td><strong>{institution.name}</strong><small>{institution.status}</small></td><td>{formatNgn(institution.transcriptFeeNgn)}</td><td>{formatNgn(institution.platformFeeNgn)}</td><td>{institution.pricingModel === "per-delivery" ? "Per delivery" : "Subscription"}</td><td>{institution.settlementProvider}</td></tr>)}</tbody></table></div><p className="admin-inline-note">Pricing is configurable demonstration data. No charges, invoices or settlement transfers are created by this dashboard.</p></section><RequestTable title="Recent payment records" requests={requests.slice(0, 10)} /> </>;
}

function SupportPage({ openIssues }: { openIssues: TranscriptRequest[] }) {
  return <><section className="metric-grid three"><AdminMetric value={String(openIssues.length)} label="Open institution issues" icon={<CircleAlert size={16} aria-hidden="true" />} /><AdminMetric value="24/7" label="Service evidence" icon={<Wifi size={16} aria-hidden="true" />} note="Checks run while the console is open" /><AdminMetric value="Restricted" label="Academic authority" icon={<LockKeyhole size={16} aria-hidden="true" />} note="Remains with the institution" /></section><section className="content-card"><div className="card-title"><div><span className="section-label">Support queue</span><h2>Institution issues</h2></div><span className="status-badge neutral">No messaging system connected</span></div>{openIssues.length ? openIssues.map((request) => <div className="admin-request" key={request.requestId}><div><strong>{request.studentName}</strong><small>{requestIssueLabel(request.issue)} · {request.recipientInstitution}</small></div><span className="status-badge warning">Review in institution portal</span></div>) : <p className="admin-empty">No institution issues require platform support.</p>}<p className="admin-inline-note">Support staff can identify service failures and direct an institution to its portal. Academic corrections, certification and revocation remain institution-owned actions.</p></section></>;
}

function SettingsPage({ chain, processor, relay }: { chain: string; processor: string; relay?: { available: boolean; replicas: ServiceStatus[] } }) {
  return <section className="content-card settings-list"><div className="setting-row"><span className="setting-icon"><ShieldCheck size={18} aria-hidden="true" /></span><div><strong>Administrator authentication</strong><p>Server-side administrator session required. No administrator token is exposed to browser storage or public routes.</p></div><Badge good>Protected</Badge></div><div className="setting-row"><span className="setting-icon"><Activity size={18} aria-hidden="true" /></span><div><strong>Execution environment</strong><p>{deployment.networkName} · chain ID {deployment.chainId} · {deployment.mode === "local" ? "disposable local execution" : "public configuration"}</p></div><Badge>{chain === "available" ? "Available" : "Review"}</Badge></div><div className="setting-row"><span className="setting-icon"><BadgeCheck size={18} aria-hidden="true" /></span><div><strong>Official delivery authorization</strong><p>Configured processor bytecode and circuit settings are checked separately from institutional academic authority.</p></div><Badge good={processor === "available"}>{processor === "available" ? "Configured" : "Review"}</Badge></div><div className="setting-row"><span className="setting-icon">{relay?.available ? <Wifi size={18} aria-hidden="true" /> : <WifiOff size={18} aria-hidden="true" />}</span><div><strong>Document storage</strong><p>{relay ? `${relay.replicas.filter((item) => item.available).length} of ${relay.replicas.length} local storage replicas available.` : "Storage health is being checked."}</p></div><Badge good={Boolean(relay?.available)}>{relay?.available ? "Available" : "Review"}</Badge></div><div className="setting-row"><span className="setting-icon"><Building2 size={18} aria-hidden="true" /></span><div><strong>Production onboarding boundary</strong><p>DNS, SSO, sender authorization, banking settlement and external email require a separate institutional onboarding process.</p></div><Badge>Manual</Badge></div></section>;
}

function RequestTable({ title, requests }: { title: string; requests: TranscriptRequest[] }) {
  return <section className="content-card"><div className="card-title"><div><span className="section-label">Operational records</span><h2>{title}</h2></div></div>{requests.length ? <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Graduate</th><th>Destination</th><th>Status</th><th>Payment</th><th>Reference</th></tr></thead><tbody>{requests.map((request) => <tr key={request.requestId}><td><strong>{request.studentName}</strong><small>{request.matriculationNumber}</small></td><td><strong>{request.recipientInstitution}</strong><small>{request.recipientDepartment}</small></td><td><Badge good={request.status === "delivered"} warning={request.status === "action_required"}>{requestStatusLabel(request.status)}</Badge><small>{request.lastError ?? requestIssueLabel(request.issue)}</small></td><td>{request.paymentStatus === "unpaid" ? "Unpaid" : formatNgn(request.displayAmountNgn ?? TRANSCRIPT_FEE_NGN)}<small>{settlementLabel(request.settlement, request.paymentStatus)}</small></td><td><small>{request.institutionReference ?? request.requestId.slice(0, 12)}</small></td></tr>)}</tbody></table></div> : <p className="admin-empty">No matching requests.</p>}</section>;
}

function Field({ label, value, onChange, placeholder, type = "text", required = true }: { label: string; value: string; onChange: (value: string) => void; placeholder: string; type?: string; required?: boolean }) {
  return <label className="field-group"><span className="form-label">{label}{required && <span aria-hidden="true"> *</span>}</span><input className="form-input" type={type} value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} required={required} /></label>;
}

function BillingRow({ label, value, detail }: { label: string; value: string; detail: string }) {
  return <div className="billing-row"><div><strong>{label}</strong><p>{detail}</p></div><strong>{value}</strong></div>;
}

function Badge({ children, good = false, warning = false }: { children: ReactNode; good?: boolean; warning?: boolean }) {
  return <span className={`status-badge ${good ? "success" : warning ? "warning" : "neutral"}`}><span className="status-dot" />{children}</span>;
}

function AdminMetric({ value, label, icon, note = "Actual local data" }: { value: string; label: string; icon: ReactNode; note?: string }) {
  return <section className="metric-card"><span className="metric-icon">{icon}</span><span className="metric-label">{label}</span><strong>{value}</strong><small>{note}</small></section>;
}

function AdminStatus({ label, status }: { label: string; status: string }) {
  const good = status === "Available" || status === "Bytecode found" || status.includes("available");
  return <div className="admin-status"><span className={`status-dot ${good ? "green" : "amber"}`} /><span><strong>{label}</strong><small>{status}</small></span></div>;
}

function AdminAccessGate() {
  const [token, setToken] = useState("");
  const [error, setError] = useState("");
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    const response = await fetch("/api/admin/session", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token }) });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) { setError(String(body.error ?? "Administrator authentication failed.")); return; }
    window.location.reload();
  };
  return <main className="admin-shell"><section className="admin-main"><div className="admin-access-gate content-card"><span className="section-label">Restricted workspace</span><h1>Administrator access required</h1><p>This route is reserved for authorized platform administrators. It does not expose university records or demonstration identities until a server-side administrator session is established.</p><form onSubmit={submit}><label className="field-group" htmlFor="admin-token"><span className="form-label">Administrator token</span><input id="admin-token" className="form-input" type="password" autoComplete="current-password" value={token} onChange={(event) => setToken(event.target.value)} /></label><button className="button button-primary" type="submit">Authenticate</button>{error && <p className="inline-error" role="alert">{error}</p>}</form><Link className="text-link" href="/institution">Return to institution portal</Link></div></section></main>;
}
