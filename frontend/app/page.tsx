import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  Check,
  FileCheck2,
  GraduationCap,
  LockKeyhole,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

const audiences = [
  { icon: Building2, title: "For universities", copy: "Issue trusted records once and give your team a clear, accountable review workflow.", href: "/portal?workspace=institution", action: "Open institution portal" },
  { icon: GraduationCap, title: "For graduates", copy: "Keep your transcript ready to share with the people who need it, when you need it.", href: "/portal?workspace=graduate", action: "Open graduate portal" },
  { icon: Search, title: "For recipients", copy: "Confirm a transcript’s authenticity through a focused verification experience.", href: "/verify", action: "Verify a transcript" },
];

export default function Home() {
  return (
    <main className="marketing-shell">
      <header className="marketing-header">
        <Link className="brand-lockup" href="/" aria-label="Transcripta home"><span className="brand-symbol"><ShieldCheck size={19} strokeWidth={2.4} aria-hidden="true" /></span><span>Transcripta</span></Link>
        <nav className="marketing-nav" aria-label="Main navigation"><Link href="#how-it-works">How it works</Link><Link href="#for-your-team">For universities</Link><Link href="/developers">Developer notes</Link></nav>
        <div className="marketing-actions"><Link className="text-link" href="/verify">Verify a record</Link><Link className="button button-primary" href="/portal?workspace=institution">Institution portal <ArrowRight size={16} aria-hidden="true" /></Link></div>
      </header>

      <section className="hero-section marketing-container">
        <div className="hero-copy"><div className="eyebrow-pill"><span className="eyebrow-dot" /> Built for universities</div><h1>Your transcript. <span>Without the wait.</span></h1><p className="hero-lead"><strong className="hero-usp"><span>Approve once.</span>{" "}<span>Deliver on demand.</span>{" "}<span>Verify independently.</span></strong> Starting with Nigeria, Transcripta helps universities reduce administrative overhead, protect transcript revenue and deliver approved academic records faster, with accountable approvals and recipient-specific verification.</p><div className="hero-actions"><Link className="button button-primary button-large" href="/portal?workspace=institution">Explore the institution portal <ArrowRight size={17} aria-hidden="true" /></Link><Link className="button button-secondary button-large" href="/portal?workspace=graduate">Explore the graduate portal</Link></div><div className="hero-note"><Check size={15} aria-hidden="true" /> Powered by TapeOut · Built on X Layer</div></div>
        <div className="hero-visual" aria-label="Example verified academic transcript"><div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" /><div className="record-preview"><div className="record-preview-top"><span className="mini-mark">N</span><span>Northbridge University</span><span className="record-status"><BadgeCheck size={14} aria-hidden="true" /> Verified</span></div><div className="record-preview-body"><span className="record-overline">Official academic record</span><h2>Alice Example</h2><p>BSc Computer Science</p><div className="record-rule" /><div className="record-details"><span>Graduated</span><strong>June 2026</strong><span>Availability</span><strong>Ready to share</strong></div></div><div className="record-preview-footer"><LockKeyhole size={14} aria-hidden="true" /> Protected record <span>Version 1</span></div></div><div className="floating-proof proof-top"><span className="proof-icon"><Check size={13} aria-hidden="true" /></span><span><strong>Approval complete</strong><small>Institutional review finished</small></span></div><div className="floating-proof proof-bottom"><span className="proof-icon blue"><FileCheck2 size={13} aria-hidden="true" /></span><span><strong>Ready to send</strong><small>Recipient details can be added</small></span></div></div>
      </section>

      <section className="trust-strip"><div className="marketing-container trust-inner"><span>Designed for the moments that matter after graduation</span><span className="trust-line" /><span className="trust-item"><ShieldCheck size={16} aria-hidden="true" /> Clear chain of custody</span><span className="trust-item"><LockKeyhole size={16} aria-hidden="true" /> Secure by design</span><span className="trust-item"><BadgeCheck size={16} aria-hidden="true" /> Easy to verify</span></div></section>

      <section className="audience-section marketing-container" id="for-your-team"><div className="section-intro"><div><span className="section-label">One record, three better experiences</span><h2>Everything people need.<br />Nothing they don’t.</h2></div><p>Transcripta keeps the academic workflow recognizable for every person involved: the graduate, the university team and the receiving institution.</p></div><div className="audience-grid">{audiences.map(({ icon: Icon, title, copy, href, action }) => <article className="audience-card" key={title}><div className="audience-icon"><Icon size={20} aria-hidden="true" /></div><h3>{title}</h3><p>{copy}</p><Link className="card-link" href={href}>{action} <ArrowRight size={15} aria-hidden="true" /></Link></article>)}</div></section>

      <section className="how-section" id="how-it-works"><div className="marketing-container"><div className="section-intro centered"><div><span className="section-label">How it works</span><h2>One clear path to a trusted record.</h2></div><p>From institutional review to recipient confirmation, every step has a clear owner and a useful next action.</p></div><div className="step-grid"><div className="step-card"><span className="step-number">01</span><div className="step-icon"><Building2 size={20} aria-hidden="true" /></div><h3>University issues</h3><p>The university creates the official transcript record and routes it through the right reviewers.</p></div><div className="step-card"><span className="step-number">02</span><div className="step-icon"><BadgeCheck size={20} aria-hidden="true" /></div><h3>Reviewers approve</h3><p>Department, faculty and registrar teams review the same record in a transparent sequence.</p></div><div className="step-card"><span className="step-number">03</span><div className="step-icon"><Search size={20} aria-hidden="true" /></div><h3>Recipients verify</h3><p>Graduates send the record to a destination, and recipients can confirm its status independently.</p></div></div></div></section>

      <section className="cta-section marketing-container"><div className="cta-panel"><div><Sparkles size={20} aria-hidden="true" /><span className="section-label">Start with the demonstration</span><h2>Make the next transcript request feel simple.</h2><p>Explore the customer journey with a fictional academic record. The public evidence and technical boundaries are available for judges and builders.</p></div><Link className="button button-light button-large" href="/portal?workspace=institution">Open the institution portal <ArrowRight size={17} aria-hidden="true" /></Link></div></section>

      <footer className="marketing-footer marketing-container"><Link className="brand-lockup" href="/"><span className="brand-symbol small"><ShieldCheck size={16} aria-hidden="true" /></span><span>Transcripta</span></Link><span>Your transcript. Without the wait.</span><div className="footer-links"><Link href="/verify">Verify</Link><Link href="/developers">Developer notes</Link></div></footer>
    </main>
  );
}
