"use client";

import {
  Activity,
  BadgeCheck,
  Building2,
  Check,
  ChevronLeft,
  ChevronRight,
  CirclePause,
  CirclePlay,
  Database,
  Expand,
  FileText,
  GraduationCap,
  KeyRound,
  Landmark,
  LockKeyhole,
  RotateCcw,
  Server,
  ShieldCheck,
  WalletCards,
  Zap,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from "react";
import {
  canonicalContinuityManifest,
} from "../lib/presentation-continuity";

type SceneId =
  | "promise"
  | "problem"
  | "transformation"
  | "scenario-a-request"
  | "scenario-a-destination"
  | "scenario-a-payment"
  | "scenario-a-lookup"
  | "scenario-a-tapeout"
  | "scenario-a-recipient"
  | "phase3-value"
  | "phase3-reuse"
  | "phase3-policy"
  | "phase3-integrity"
  | "phase3-continuity"
  | "phase3-adoption"
  | "phase3-evidence"
  | "phase4-adoption"
  | "phase4-commercial"
  | "phase4-ecosystem"
  | "phase4-closing";

type PhaseId = "Phase 1" | "Phase 2" | "Phase 3" | "Phase 4";

type Scene = {
  id: SceneId;
  label: string;
  start: number;
  end: number;
  phase: PhaseId;
};

const PHASE2_START = 25;
const RECORDING_DURATION = 49.72;
const RECORDING_PLAYBACK_RATE = 1.1;
const PHASE2_DURATION = RECORDING_DURATION / RECORDING_PLAYBACK_RATE;
const PHASE3_START = PHASE2_START + PHASE2_DURATION;
const PHASE3_DURATION = 37.2;
const PHASE3_END = PHASE3_START + PHASE3_DURATION;
const PHASE4_START = PHASE3_END;
const PHASE4_ADOPTION_DURATION = 15;
const PHASE4_COMMERCIAL_DURATION = 17;
const PHASE4_ECOSYSTEM_DURATION = 11;
const PHASE4_CLOSING_DURATION = 7;
const PHASE4_DURATION = PHASE4_ADOPTION_DURATION + PHASE4_COMMERCIAL_DURATION + PHASE4_ECOSYSTEM_DURATION + PHASE4_CLOSING_DURATION;
const TOTAL_DURATION = PHASE4_START + PHASE4_DURATION;
const RECORDING_SRC = "/demo/private-assets/phase2-recording?format=mp4";

const scenes: Scene[] = [
  { id: "promise", label: "Product promise", start: 0, end: 5, phase: "Phase 1" },
  { id: "problem", label: "The problem", start: 5, end: 19, phase: "Phase 1" },
  { id: "transformation", label: "Transformation", start: 19, end: PHASE2_START, phase: "Phase 1" },
  { id: "scenario-a-request", label: "Scenario A · Request", start: PHASE2_START, end: 30.45, phase: "Phase 2" },
  { id: "scenario-a-destination", label: "Scenario A · Destination", start: 30.45, end: 38.64, phase: "Phase 2" },
  { id: "scenario-a-payment", label: "Scenario A · Review and pay", start: 38.64, end: 50.45, phase: "Phase 2" },
  { id: "scenario-a-lookup", label: "Scenario A · Request received", start: 50.45, end: 55.91, phase: "Phase 2" },
  { id: "scenario-a-tapeout", label: "Scenario A · Delivery", start: 55.91, end: 61.82, phase: "Phase 2" },
  { id: "scenario-a-recipient", label: "Scenario A · Recipient verifies", start: 61.82, end: PHASE3_START, phase: "Phase 2" },
  { id: "phase3-value", label: "Phase 3 · Five problems, one layer", start: PHASE3_START, end: 75, phase: "Phase 3" },
  { id: "phase3-reuse", label: "Phase 3 · Reuse certified records", start: 75, end: 80.2, phase: "Phase 3" },
  { id: "phase3-policy", label: "Phase 3 · TapeOut authorization", start: 80.2, end: 86.1, phase: "Phase 3" },
  { id: "phase3-integrity", label: "Phase 3 · Integrity and accountability", start: 86.1, end: 91.8, phase: "Phase 3" },
  { id: "phase3-continuity", label: "Phase 3 · Service continuity", start: 91.8, end: 97.2, phase: "Phase 3" },
  { id: "phase3-adoption", label: "Phase 3 · Institutional adoption", start: 97.2, end: 102.5, phase: "Phase 3" },
  { id: "phase3-evidence", label: "Phase 3 · Historical evidence", start: 102.5, end: PHASE3_END, phase: "Phase 3" },
  { id: "phase4-adoption", label: "Phase 4 · Institutional adoption", start: PHASE4_START, end: PHASE4_START + PHASE4_ADOPTION_DURATION, phase: "Phase 4" },
  { id: "phase4-commercial", label: "Phase 4 · Commercial potential", start: PHASE4_START + PHASE4_ADOPTION_DURATION, end: PHASE4_START + PHASE4_ADOPTION_DURATION + PHASE4_COMMERCIAL_DURATION, phase: "Phase 4" },
  { id: "phase4-ecosystem", label: "Phase 4 · Ecosystem value", start: PHASE4_START + PHASE4_ADOPTION_DURATION + PHASE4_COMMERCIAL_DURATION, end: PHASE4_START + PHASE4_ADOPTION_DURATION + PHASE4_COMMERCIAL_DURATION + PHASE4_ECOSYSTEM_DURATION, phase: "Phase 4" },
  { id: "phase4-closing", label: "Phase 4 · Closing", start: TOTAL_DURATION - PHASE4_CLOSING_DURATION, end: TOTAL_DURATION, phase: "Phase 4" },
];

const problemItems = [
  {
    title: "Lost opportunities",
    description: "Scholarships, admissions and careers delayed.",
    src: "/demo/private-assets/problems/lost-opportunities",
  },
  {
    title: "Repetitive processing and human errors",
    description: "Approved academic records processed repeatedly.",
    src: "/demo/private-assets/problems/repetitive-processing",
  },
  {
    title: "Corruption and revenue leakage",
    description: "Unofficial payments undermine transparency and institutional revenue.",
    src: "/demo/private-assets/problems/corruption-revenue-leakage",
  },
  {
    title: "Academic record manipulation",
    description: "Academic integrity and institutional reputation at risk.",
    src: "/demo/private-assets/problems/record-manipulation",
  },
  {
    title: "Infrastructure interruptions",
    description: "Strikes, outages and unavailable systems disrupt transcript processing.",
    src: "/demo/private-assets/problems/infrastructure-interruptions",
  },
];

const clamp = (value: number, min = 0, max = 1) =>
  Math.min(max, Math.max(min, value));

const easeInOut = (value: number) =>
  value < 0.5
    ? 2 * value * value
    : 1 - Math.pow(-2 * value + 2, 2) / 2;

const movement = (
  from: number,
  to: number,
  progress: number,
  start: number,
  end: number,
) => from + (to - from) * easeInOut(clamp((progress - start) / (end - start)));

const formatTime = (value: number) => {
  const seconds = Math.max(0, Math.floor(value));
  return `00:${String(seconds).padStart(2, "0")}`;
};

const getScene = (time: number) =>
  scenes.find((scene) => time >= scene.start && time < scene.end) ?? scenes[scenes.length - 1];

const sceneProgress = (time: number, scene: Scene) =>
  clamp((time - scene.start) / (scene.end - scene.start));

function ProblemFrame({
  item,
  index,
  visible,
}: {
  item: (typeof problemItems)[number];
  index: number;
  visible: boolean;
}) {
  const [loaded, setLoaded] = useState(false);
  const [missing, setMissing] = useState(false);

  return (
    <article
      className={`problem-frame ${visible ? "is-visible" : ""} ${missing ? "is-missing" : ""}`}
      style={{ "--problem-index": index } as CSSProperties}
    >
      <div className="problem-photo-wrap">
        {!missing && (
          <img
            className={`problem-photo ${loaded ? "is-loaded" : ""}`}
            src={item.src}
            alt=""
            onLoad={() => setLoaded(true)}
            onError={() => setMissing(true)}
          />
        )}
        <div className="problem-photo-pending">
          <span>Approved photograph pending</span>
          <small>{item.src.replace("/demo/private-assets/problems/", "")}</small>
        </div>
      </div>
      <div className="problem-copy-block">
        <h3>{item.title}</h3>
        <p>{item.description}</p>
      </div>
    </article>
  );
}

function PromiseScene() {
  return (
    <section className="presentation-scene promise-scene" aria-label="Product promise">
      <div className="promise-copy">
        <span className="scene-kicker">Phase 1 · Opening promise</span>
        <h1>Transcripta</h1>
        <p className="promise-title">Your transcript. Without the wait.</p>
        <p className="promise-subtitle">Approve once. Deliver on demand. Verify independently.</p>
        <div className="promise-underline" aria-hidden="true" />
      </div>
      <div className="promise-aside">
        <div className="promise-aside-mark">
          <ShieldCheck size={18} aria-hidden="true" />
        </div>
        <div>
          <strong>Built for the handoff after graduation</strong>
          <span>One approved record, ready for the next institution.</span>
        </div>
      </div>
    </section>
  );
}

function ProblemScene({ progress }: { progress: number }) {
  const visibleCount = Math.min(5, Math.max(1, Math.floor(progress * 5) + 1));

  return (
    <section className="presentation-scene problem-scene" aria-label="The problem">
      <div className="problem-intro">
        <span className="scene-kicker">The cost of the wait</span>
        <h2>Every delay compounds.</h2>
        <p>Five familiar points of failure can stand between a graduate and the next opportunity.</p>
      </div>
      <div className="problem-gallery" aria-label="Five transcript processing problems">
        {problemItems.map((item, index) => (
          <ProblemFrame
            key={item.title}
            item={item}
            index={index}
            visible={index < visibleCount}
          />
        ))}
      </div>
    </section>
  );
}

function TransformationScene({ progress }: { progress: number }) {
  const localProgress = clamp(progress);
  // Bring the dedicated identity on screen early enough to carry a deliberate
  // spoken reveal while the solution transition is still uncluttered.
  const brandProgress = clamp((localProgress - 0.15) / 0.28);
  const questionOpacity = 1 - brandProgress;
  const brandOpacity = brandProgress;

  return (
    <section className="presentation-scene transformation-scene" aria-label="Transformation">
      <div
        className="transformation-copy transformation-question"
        style={{ opacity: questionOpacity, transform: `translateY(${(1 - questionOpacity) * -12}px)` }}
        aria-hidden={brandProgress > 0.6}
      >
        <span className="scene-kicker">A different starting point</span>
        <h2>Why repeatedly process an academic record that has already been approved?</h2>
        <div className="transformation-rule" aria-hidden="true" />
      </div>
      <div
        className="transformation-brand-reveal"
        style={{ opacity: brandOpacity, transform: `translateY(${(1 - brandOpacity) * 18}px)` }}
        aria-hidden={brandProgress < 0.4}
      >
        <div className="transformation-brand-wordmark">
          <span className="transformation-brand-mark"><ShieldCheck size={20} aria-hidden="true" /></span>
          <strong>Transcripta</strong>
        </div>
        <p className="transformation-brand-promise">Your transcript. Without the wait.</p>
        <div className="transformation-brand-usp" aria-label="Transcripta value proposition">
          <span>Approve once.</span>
          <span>Deliver on demand.</span>
          <span>Verify independently.</span>
        </div>
      </div>
    </section>
  );
}

function TechnicalEvidence({ scene, progress }: { scene: SceneId; progress: number }) {
  if (scene === "problem") {
    return <div className="technical-quiet" aria-label="No technical event" />;
  }

  if (scene === "transformation") {
    return (
      <div className="technical-next">
        <span>Next scene</span>
        <strong>Graduate portal</strong>
        <p>The working product demonstration begins in Phase 2.</p>
      </div>
    );
  }

  const phase2Evidence: Partial<Record<SceneId, { label: string; title: string; detail: string }>> = {
    "scenario-a-request": {
      label: "Graduate event",
      title: "Request opened",
      detail: "Selene Okoro starts with zero requests and enters the certified identity.",
    },
    "scenario-a-destination": {
      label: "Graduate event",
      title: "Destination captured",
      detail: "Northbridge Graduate School receives the transcript request details.",
    },
    "scenario-a-payment": {
      label: "Local test event",
      title: "Payment confirmed",
      detail: "The local test payment creates request CFU/TR/2026/0392.",
    },
    "scenario-a-lookup": {
      label: "Institution event",
      title: "Request received",
      detail: "The same request reference is visible while delivery is still processing.",
    },
    "scenario-a-tapeout": {
      label: "Protocol event",
      title: "Delivery authorized",
      detail: "The institution portal shows Selene's transcript as Delivered.",
    },
    "scenario-a-recipient": {
      label: "Independent event",
      title: "Recipient verifies",
      detail: "The recipient verifies the same authorization and transcript reference. Missing records remain a brief secondary exception path.",
    },
  };
  const evidence = phase2Evidence[scene];
  const synchronizedEvidence = evidence
    ? scene === "scenario-a-destination" && progress <= 0.45
      ? { ...evidence, title: "Destination entry", detail: "Selene enters the recipient and destination details." }
      : scene === "scenario-a-payment" && progress <= 0.68
        ? { ...evidence, title: "Review and pay", detail: "The graduate reviews the destination before the local test payment." }
        : scene === "scenario-a-tapeout" && progress <= 0.78
          ? { ...evidence, title: "Delivery processing", detail: "The request is moving through the institution workflow before delivery is authorized." }
        : scene === "scenario-a-recipient" && progress > 0.55
          ? { ...evidence, title: "Graduate status confirmed", detail: "Selene's My requests view reflects the delivered request and its reference." }
          : scene === "scenario-a-recipient" && progress <= 0.12
            ? { ...evidence, title: "Delivery received", detail: "The institution delivery is complete; independent recipient verification follows." }
            : evidence
    : null;
  if (synchronizedEvidence) {
    return (
      <div className="technical-evidence-content phase2-technical-evidence">
        <span className="technical-label">{synchronizedEvidence.label}</span>
        <h2>{synchronizedEvidence.title}</h2>
        <p className="technical-disclosure">{synchronizedEvidence.detail}</p>
      </div>
    );
  }

  const phase3Evidence: Partial<Record<SceneId, { label: string; title: string; detail: string }>> = {
    "phase3-value": {
      label: "Architecture value",
      title: "Five problems. One integrated solution.",
      detail: "Five manual failure points map to record reuse, policy, integrity and continuity.",
    },
    "phase3-reuse": {
      label: "Application automation",
      title: "Reuse the record",
      detail: "Certification separates one academic review from repeated destination delivery.",
    },
    "phase3-policy": {
      label: "TapeOut dependency",
      title: "Every delivery must pass TapeOut.",
      detail: "Four conditions pass through the official processor; denial or an unavailable evaluation fails closed.",
    },
    "phase3-integrity": {
      label: "X Layer evidence",
      title: "Detect unauthorized record changes.",
      detail: "Hash, state version and authorization stay tied to the released transcript. Corrections are accountable; the chain does not prove that the university's original data was correct.",
    },
    "phase3-continuity": {
      label: "Encrypted delivery",
      title: "Transcript access beyond university outages.",
      detail: "Previously authorized content can remain reachable when the university service is unavailable, subject to required services.",
    },
    "phase3-adoption": {
      label: "Institutional adoption",
      title: "Progressive path",
      detail: "Keep the academic system of record and add automated delivery where it creates value.",
    },
    "phase3-evidence": {
      label: "Historical mainnet",
      title: "Real execution on X Layer mainnet.",
      detail: "Product walkthrough validated locally. Smart contract execution demonstrated on X Layer mainnet.",
    },
  };
  const phase3Context = phase3Evidence[scene];
  if (phase3Context) {
    return (
      <div className="technical-evidence-content phase3-technical-evidence">
        <span className="technical-label">{phase3Context.label}</span>
        <h2>{phase3Context.title}</h2>
        <p className="technical-disclosure">{phase3Context.detail}</p>
      </div>
    );
  }

  const phase4Evidence: Partial<Record<SceneId, { label: string; title: string; detail: string }>> = {
    "phase4-adoption": {
      label: "Managed SaaS model",
      title: "Adopt around the system",
      detail: "Tenant configuration, a branded portal and pricing controls are demonstrated locally; SSO, DNS, banking and email remain onboarding work.",
    },
    "phase4-commercial": {
      label: "Illustrative scenario",
      title: "₦1.5 billion in demand",
      detail: "10 universities × 5,000 graduates × 2 requests × ₦15,000. The platform fee is modeled separately.",
    },
    "phase4-ecosystem": {
      label: "Modeled utility",
      title: "Activity follows demand",
      detail: "50,000 certifications → 100,000 requests → 100,000 authorizations; modeled, not historical network activity.",
    },
    "phase4-closing": {
      label: "Closing promise",
      title: "Nigeria first. World next.",
      detail: "Universities keep authority while verified delivery becomes easier to repeat.",
    },
  };
  const phase4Context = phase4Evidence[scene];
  const synchronizedPhase4Context = phase4Context && scene === "phase4-commercial" && progress < 0.62
    ? {
        ...phase4Context,
        title: "Illustrative adoption model",
        detail: "The calculator is building demand before showing the full 10-university scenario.",
      }
    : phase4Context;
  if (synchronizedPhase4Context) {
    return (
      <div className="technical-evidence-content phase4-technical-evidence">
        <span className="technical-label">{synchronizedPhase4Context.label}</span>
        <h2>{synchronizedPhase4Context.title}</h2>
        <p className="technical-disclosure">{synchronizedPhase4Context.detail}</p>
      </div>
    );
  }

  if (scene.startsWith("scenario-")) {
    return <div className="technical-quiet" aria-label="Ordinary product navigation" />;
  }

  return (
    <div className="technical-evidence-content">
      <span className="technical-label">Technical context</span>
      <h2>Protocol support</h2>
      <div className="technical-stack">
        <div>
          <strong>TapeOut</strong>
          <span>Policy execution layer</span>
        </div>
        <div>
          <strong>X Layer</strong>
          <span>Public chain anchor</span>
        </div>
      </div>
      <p className="technical-disclosure">Illustrative workflow. No transaction is shown.</p>
    </div>
  );
}

function Phase2Scene({
  scene,
  progress,
  recordingRef,
  onRecordingReady,
  onRecordingEnded,
}: {
  scene: SceneId;
  progress: number;
  recordingRef: RefObject<HTMLVideoElement | null>;
  onRecordingReady: () => void;
  onRecordingEnded: () => void;
}) {
  const scenario = canonicalContinuityManifest.scenarioA;
  const labels: Partial<Record<SceneId, string>> = {
    "scenario-a-request": `Cedarfield University · ${scenario.graduate.name}`,
    "scenario-a-destination": `Destination · ${scenario.destination.institution}`,
    "scenario-a-payment": "Review and pay · Local test settlement",
    "scenario-a-lookup": `Request received · ${scenario.institutionReference}`,
    "scenario-a-tapeout": "TapeOut · Delivery evidence",
    "scenario-a-recipient": "Recipient access · Independent verification",
  };
  const label = labels[scene] ?? "Cedarfield University · Product workflow";
  const proof = scene === "scenario-a-tapeout" && progress > 0.82
    ? {
        label: "Same request · delivery history",
        value: `${scenario.institutionReference} · Delivered`,
      }
    : scene === "scenario-a-recipient" && progress > 0.55
      ? {
          label: "Final graduate status",
          value: `${scenario.institutionReference} · Sent`,
        }
      : scene === "scenario-a-recipient" && progress > 0.12
        ? {
            label: "Independent verification",
            value: `${scenario.institutionReference} · Verified`,
        }
      : null;

  return (
    <section className="presentation-scene phase2-scene" aria-label={label}>
      <div className="phase2-scene-heading">
        <span className="scene-kicker">Phase 2 · Working product demonstration</span>
        <strong>{label}</strong>
      </div>
      <div className="phase2-viewport">
        <video
          ref={recordingRef}
          className="phase2-recording"
          src={RECORDING_SRC}
          muted
          playsInline
          preload="auto"
          aria-label="Selene Okoro transcript request and delivery recording"
          onLoadedMetadata={onRecordingReady}
          onEnded={onRecordingEnded}
        />
        {proof && (
          <div className="phase2-proof-callout" aria-hidden="true">
            <span>{proof.label}</span>
            <strong>{proof.value}</strong>
          </div>
        )}
      </div>
    </section>
  );
}

const phase3ProblemCards = [
  { label: "Delay", item: problemItems[0] },
  { label: "Rework", item: problemItems[1] },
  { label: "Intervention", item: problemItems[2] },
  { label: "Integrity", item: problemItems[3] },
  { label: "Outage", item: problemItems[4] },
];

const phase3Conditions = [
  { bit: "0x01", title: "Certified academic record", detail: "credential state is approved", icon: BadgeCheck },
  { bit: "0x02", title: "Confirmed payment", detail: "exact request amount received", icon: WalletCards },
  { bit: "0x04", title: "Authorized recipient + destination", detail: "key and destination match", icon: KeyRound },
  { bit: "0x08", title: "Current, non-revoked record", detail: "version matches live state", icon: Activity },
];

function Phase3Frame({
  title,
  summary,
  children,
  className = "",
}: {
  title: string;
  summary: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`presentation-scene phase3-scene ${className}`} aria-label={title}>
      <div className="phase3-heading">
        <span className="scene-kicker">Phase 3 · Architecture value</span>
        <h2>{title}</h2>
        <p>{summary}</p>
      </div>
      {children}
    </section>
  );
}

function Phase3Photo({
  item,
  className = "",
}: {
  item: (typeof problemItems)[number];
  className?: string;
}) {
  return (
    <div className={`phase3-photo ${className}`}>
      <img src={item.src} alt="" />
      <span>{item.title}</span>
    </div>
  );
}

function Phase3Scene({
  scene,
  progress,
}: {
  scene: SceneId;
  progress: number;
}) {
  const localProgress = clamp(progress);

  if (scene === "phase3-value") {
    return (
      <Phase3Frame
        title="Five failure points. One continuity layer."
        summary="The value is not “blockchain” in isolation. It is a shorter path from an approved record to an accountable delivery."
        className="phase3-value-scene"
      >
        <div className="phase3-photo-strip" aria-label="The five Phase 1 problems">
          {phase3ProblemCards.map(({ label, item }, index) => (
            <figure key={item.title} style={{ "--phase3-delay": `${index * 70}ms` } as CSSProperties}>
              <img src={item.src} alt="" />
              <figcaption><span>{label}</span>{item.title}</figcaption>
            </figure>
          ))}
        </div>
        <div className="phase3-value-line">
          <span>Reuse</span><i aria-hidden="true" />
          <span>Authorize</span><i aria-hidden="true" />
          <span>Anchor</span><i aria-hidden="true" />
          <span>Deliver</span>
        </div>
      </Phase3Frame>
    );
  }

  if (scene === "phase3-reuse") {
    return (
      <Phase3Frame
        title="Reuse the record, not the queue."
        summary="Certification turns one reviewed academic record into a reusable delivery source. The university keeps its system of record."
        className="phase3-reuse-scene"
      >
        <div className="phase3-reuse-grid">
          <Phase3Photo item={problemItems[0]} className="phase3-reuse-photo" />
          <div className="phase3-flow-compare">
            <div className="phase3-flow-row is-muted">
              <span>Manual path</span>
              <strong>Find → retype → review</strong>
              <small>Repeated for every destination and deadline.</small>
            </div>
            <div className="phase3-flow-row is-active">
              <span>Transcripta path</span>
              <strong>Certify once → deliver again</strong>
              <small>Application automation carries the paid request forward.</small>
            </div>
          </div>
        </div>
      </Phase3Frame>
    );
  }

  if (scene === "phase3-policy") {
    const litCount = Math.min(4, Math.max(0, Math.floor(localProgress * 5)));
    const allowed = localProgress > 0.78;
    return (
      <Phase3Frame
        title="Every delivery must pass TapeOut."
        summary="The adapter sends four authenticated conditions to the configured processor. A denial or unavailable evaluation fails closed."
        className="phase3-policy-scene"
      >
        <div className="phase3-policy-layout">
          <div className="phase3-condition-grid" aria-label="Four delivery policy conditions">
            {phase3Conditions.map(({ bit, title, detail, icon: Icon }, index) => (
              <div className={`phase3-condition ${index < litCount ? "is-lit" : ""}`} key={bit}>
                <span className="phase3-condition-bit">{bit}</span>
                <Icon size={16} aria-hidden="true" />
                <strong>{title}</strong>
                <small>{detail}</small>
              </div>
            ))}
          </div>
          <div className="phase3-policy-rail">
            <div className="phase3-adapter-card">
              <span>Application adapter</span>
              <strong>Composed AND</strong>
              <small>3 read-only calls · exact 0x01 output</small>
            </div>
            <div className="phase3-policy-arrow" aria-hidden="true"><i /><span>eval</span><i /></div>
            <div className="phase3-processor-card">
              <span>Official processor</span>
              <strong>TapeOut · circuit 47</strong>
              <small>Historical public wiring</small>
            </div>
          </div>
          <div className="phase3-policy-outcomes" aria-label="Validated TapeOut outcomes">
            <div className={`phase3-policy-outcome is-success ${allowed ? "is-active" : ""}`}>
              <span>Success path</span>
              <strong>0x0f <i>→</i> 0x01</strong>
              <small>All four conditions pass · delivery authorized</small>
            </div>
            <div className="phase3-policy-outcome is-fail-closed">
              <span>Fail-closed path</span>
              <strong>Any missing input <i>→</i> 0x00</strong>
              <small>Denied or unavailable evaluation · no delivery</small>
            </div>
          </div>
          <div className={`phase3-policy-result ${allowed ? "is-allowed" : ""}`}>
            <span>policy input</span>
            <strong>0x0f <i>→</i> 0x01</strong>
            <small>{allowed ? "Validated success · delivery may proceed" : "Evaluation in progress · adapter remains closed"}</small>
          </div>
        </div>
      </Phase3Frame>
    );
  }

  if (scene === "phase3-integrity") {
    return (
      <Phase3Frame
        title="Detect unauthorized record changes."
        summary="X Layer anchors the certified content, version and authorization. Independent verification can detect a change before release, while the university remains responsible for the original certification."
        className="phase3-integrity-scene"
      >
        <div className="phase3-integrity-grid">
          <Phase3Photo item={problemItems[3]} className="phase3-integrity-photo" />
          <div className="phase3-integrity-track">
            <div className="phase3-integrity-node is-active"><KeyRound size={15} aria-hidden="true" /><div><strong>Certified record hash</strong><small>content commitment</small></div></div>
            <div className="phase3-integrity-line" aria-hidden="true" />
            <div className="phase3-integrity-node is-active"><LockKeyhole size={15} aria-hidden="true" /><div><strong>X Layer · version 8</strong><small>state + history anchor</small></div></div>
            <div className="phase3-integrity-line" aria-hidden="true" />
            <div className="phase3-integrity-node"><ShieldCheck size={15} aria-hidden="true" /><div><strong>Independent verify</strong><small>same content, same authorization</small></div></div>
          </div>
          <div className="phase3-integrity-note"><span>Responsibility boundary</span><strong>Records can be corrected. History cannot simply be erased.</strong><small>Changing the university database does not remove previously confirmed X Layer audit evidence. TapeOut enforces release conditions; the university remains responsible for the original certification.</small></div>
        </div>
      </Phase3Frame>
    );
  }

  if (scene === "phase3-continuity") {
    return (
      <Phase3Frame
        title="Transcript access beyond university outages."
        summary="A previously authorized transcript can remain reachable through separate encrypted delivery infrastructure when the university service is unavailable."
        className="phase3-continuity-scene"
      >
        <div className="phase3-continuity-layout">
          <Phase3Photo item={problemItems[4]} className="phase3-continuity-photo" />
          <div className="phase3-continuity-flow">
            <div className="phase3-service-card is-unavailable"><Server size={17} aria-hidden="true" /><strong>University record service</strong><span>Unavailable</span></div>
            <div className="phase3-continuity-bridge"><span>authorized envelope</span><i aria-hidden="true" /></div>
            <div className="phase3-service-card is-available"><Database size={17} aria-hidden="true" /><strong>Encrypted delivery</strong><span>Separate application infrastructure</span></div>
          </div>
          <p className="phase3-continuity-constraint">Continuity is conditional on the required chain, relay and recipient services being available.</p>
        </div>
      </Phase3Frame>
    );
  }

  if (scene === "phase3-adoption") {
    return (
      <Phase3Frame
        title="Adopt progressively, without a rewrite."
        summary="Transcripta can be the primary delivery infrastructure—or a complementary continuity layer beside the university’s existing academic system."
        className="phase3-adoption-scene"
      >
        <div className="phase3-adoption-grid">
          <div className="phase3-adoption-option is-primary">
            <span>Primary infrastructure</span>
            <strong>Automate routine delivery</strong>
            <small>Certify records progressively, preserve institutional approvals and scale repeat requests.</small>
          </div>
          <div className="phase3-adoption-option">
            <span>Complementary continuity layer</span>
            <strong>Keep the existing system</strong>
            <small>Anchor approved records and serve authorized copies when the record service is interrupted.</small>
          </div>
        </div>
        <div className="phase3-adoption-boundary"><Zap size={15} aria-hidden="true" /><span>Application automation coordinates the handoff.</span><i aria-hidden="true" /><span>Universities keep academic authority.</span></div>
      </Phase3Frame>
    );
  }

  return (
    <Phase3Frame
      title="Real execution on X Layer mainnet."
      summary="The product walkthrough was validated locally; this successful smart contract execution is historical public evidence, not a production promise."
      className="phase3-evidence-scene"
    >
      <div className="phase3-evidence-layout">
        <div className="phase3-evidence-hero">
          <span>Historical public mainnet · chain 196</span>
          <strong>DeliveryPolicyEvaluated</strong>
          <code>inputs 0x0f · allowed true · version 8</code>
          <small>tx 0x64097928…cfd369ef5 · official circuit 47</small>
        </div>
        <div className="phase3-evidence-stats">
          <div><strong>8,803,145</strong><span>aggregate gas · public workflow</span></div>
          <div><strong>0.000176062908803145 OKB</strong><span>aggregate network fee at 20,000,001 wei</span></div>
          <div><strong>0.0001 OKB</strong><span>separate application payment</span></div>
        </div>
        <p className="phase3-evidence-boundary">The public total includes four funding transfers and a correction. The separately verified delivery receipt used <strong>167,038 gas</strong>; the application payment is not a network fee.</p>
        <a className="phase3-evidence-link" href="https://www.oklink.com/x-layer/evm/tx/0x64097928b10e6de59df0387bf9da33eb88aca178d44910043834685cfd369ef5" target="_blank" rel="noreferrer">Open OKLink lookup · receipt confirmed by X Layer RPC</a>
      </div>
    </Phase3Frame>
  );
}

const phase4AdoptionRows = [
  { number: "01", title: "Keep the system", detail: "Academic records, approvals and pricing stay institution-owned." },
  { number: "02", title: "Add the channel", detail: "A university-branded portal gives graduates a familiar request path." },
  { number: "03", title: "Certify progressively", detail: "Transcripta manages automation around the records ready to move." },
];

const phase4Benefits = [
  { title: "Graduates", detail: "Faster access to official records" },
  { title: "Universities", detail: "Less rework, accountable delivery" },
  { title: "Receivers", detail: "Independent verification" },
  { title: "Transcripta", detail: "Recurring SaaS opportunity" },
  { title: "X Layer", detail: "Meaningful network activity" },
  { title: "TapeOut", detail: "Circuit utilization, not protocol revenue" },
];

const formatNumber = (value: number) => new Intl.NumberFormat("en-US").format(value);
const formatNaira = (value: number) => `₦${formatNumber(value)}`;

function Phase4Frame({
  title,
  summary,
  children,
  className = "",
}: {
  title: string;
  summary: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`presentation-scene phase4-scene ${className}`} aria-label={title}>
      <div className="phase4-heading">
        <span className="scene-kicker">Phase 4 · Adoption and ecosystem value</span>
        <h2>{title}</h2>
        <p>{summary}</p>
      </div>
      {children}
    </section>
  );
}

function Phase4AdoptionScene() {
  return (
    <Phase4Frame
      title="Minimal disruption. Maximum automation."
      summary="Powered by TapeOut and X Layer. Without the complexity. Transcripta's managed SaaS model coordinates the underlying infrastructure while the university keeps its academic authority, existing systems and pricing controls."
      className="phase4-adoption-scene"
    >
      <div className="phase4-adoption-layout">
        <div className="phase4-portal-preview">
          <div className="phase4-portal-topline">
            <span className="phase4-portal-mark">C</span>
            <strong>Cedarfield University</strong>
            <span className="phase4-portal-status"><i /> University-branded transcript portal</span>
          </div>
          <div className="phase4-portal-body">
            <span>Transcript service</span>
            <strong>Request an official record</strong>
            <small>Familiar institutional channel · ₦15,000 per delivery</small>
            <div className="phase4-portal-button"><WalletCards size={13} aria-hidden="true" /> Request transcript</div>
          </div>
        </div>
        <div className="phase4-adoption-steps">
          {phase4AdoptionRows.map((row) => (
            <div className="phase4-adoption-step" key={row.number}>
              <span>{row.number}</span>
              <div><strong>{row.title}</strong><small>{row.detail}</small></div>
              <Check size={15} aria-hidden="true" />
            </div>
          ))}
          <div className="phase4-adoption-note">
            <strong>Powered by TapeOut and X Layer. Without the complexity.</strong>
            <span>Managed SaaS for Registrars and university ICT directorates — no crypto knowledge or direct wallet management required.</span>
            <small>Start with institutional pilots. Expand across faculties and historical records. Intended production model; current integrations remain local demonstrations.</small>
          </div>
        </div>
      </div>
      <div className="phase4-adoption-boundary">
        <span><Landmark size={14} aria-hidden="true" /> University controls academic authority and pricing</span>
        <i aria-hidden="true" />
        <span><Zap size={14} aria-hidden="true" /> Transcripta coordinates automation, proof and delivery</span>
      </div>
    </Phase4Frame>
  );
}

function Phase4CommercialScene({ progress }: { progress: number }) {
  const [manualScenario, setManualScenario] = useState(false);
  const [scenarioUniversities, setScenarioUniversities] = useState(10);
  const animatedUniversities = Math.min(10, Math.max(1, Math.round(1 + 9 * easeInOut(clamp((progress - 0.04) / 0.58)))));
  const universities = manualScenario ? scenarioUniversities : animatedUniversities;
  const graduates = universities * 5_000;
  const requests = graduates * 2;
  const grossPayments = requests * 15_000;
  const platformRevenue = requests * 150;

  return (
    <Phase4Frame
      title="Every transcript request creates value."
      summary="An illustrative adoption scenario shows how institutional demand can become repeatable delivery activity and a sustainable platform model."
      className="phase4-commercial-scene"
    >
      <div className="phase4-commercial-layout">
        <div className="phase4-calculator">
          <div className="phase4-calculator-header">
            <span>Illustrative adoption scenario</span>
            <strong>Model the network</strong>
          </div>
          <label className="phase4-university-slider">
            <span>Universities in the network <strong>{universities}</strong></span>
            <input
              type="range"
              min="1"
              max="10"
              step="1"
              value={universities}
              aria-label="Universities in the illustrative adoption scenario"
              onChange={(event) => {
                setManualScenario(true);
                setScenarioUniversities(Number(event.target.value));
              }}
            />
            <small>Drag to explore · recording uses the full 10-university scenario</small>
          </label>
          <div className="phase4-formula" aria-label="Adoption scenario assumptions">
            <span><strong>{universities}</strong><small>universities</small></span><i>×</i>
            <span><strong>5,000</strong><small>graduates / university</small></span><i>×</i>
            <span><strong>2</strong><small>requests / graduate</small></span>
          </div>
          <div className="phase4-price-line">
            <span><WalletCards size={14} aria-hidden="true" /> ₦15,000 transcript payment</span>
            <span><Zap size={14} aria-hidden="true" /> ₦150 illustrative platform fee</span>
          </div>
        </div>
        <div className="phase4-commercial-results">
          <div className="phase4-result-main">
            <strong>{formatNaira(grossPayments)}</strong>
            <span>potential gross transcript payments</span>
            <small>{formatNumber(requests)} annual requests · university payment pool, not platform revenue</small>
          </div>
          <div className="phase4-result-secondary">
            <strong>{formatNaira(platformRevenue)}</strong>
            <span>potential Transcripta platform revenue</span>
            <small>Illustrative fee model, not profit or committed revenue</small>
          </div>
          <div className="phase4-result-count"><strong>{formatNumber(graduates)}</strong><span>graduates reached annually</span></div>
          <div className="phase4-result-count"><strong>{formatNumber(requests)}</strong><span>paid requests annually</span></div>
        </div>
      </div>
      <p className="phase4-commercial-disclaimer">Illustrative adoption scenario only · 10 universities · 50,000 graduates · 100,000 requests · not actual revenue, customers or a financial forecast.</p>
    </Phase4Frame>
  );
}

function Phase4EcosystemScene({ progress }: { progress: number }) {
  const localProgress = clamp(progress);
  const reveal = (target: number, start: number, end: number) => Math.round(target * easeInOut(clamp((localProgress - start) / (end - start))));
  const modeledMetrics = [
    { value: reveal(50_000, 0.04, 0.32), label: "Academic record certifications", detail: "Anchor certified records and institutional authority." },
    { value: reveal(100_000, 0.22, 0.5), label: "Paid request registrations", detail: "Register paid demand and establish traceable authorization." },
    { value: reveal(100_000, 0.38, 0.66), label: "Delivery authorizations", detail: "Execute mandatory TapeOut policies before transcript release." },
  ];
  const annualTransactions = localProgress >= 0.82 ? 250_000 : reveal(250_000, 0.52, 0.82);
  const annualEvaluations = localProgress >= 0.82 ? 300_000 : reveal(300_000, 0.68, 0.82);
  const activeStep = localProgress < 0.24 ? 0 : localProgress < 0.46 ? 1 : localProgress < 0.68 ? 2 : localProgress < 0.86 ? 3 : 4;
  const utilitySteps = ["University adoption", "Transcript demand", "TapeOut policy execution", "X Layer transactions", "Recurring utilization"];

  return (
    <Phase4Frame
      title="Demand becomes ecosystem utility."
      summary="A real transcript need creates a repeatable path from institutional adoption to policy execution, chain activity and future circuit demand."
      className="phase4-ecosystem-scene"
    >
      <div className="phase4-utility-chain" aria-label="Utility relationship">
        {utilitySteps.map((step, index) => (
          <div className={`phase4-utility-step ${index <= activeStep ? "is-active" : ""}`} key={step}>
            <span>{String(index + 1).padStart(2, "0")}</span>
            <strong>{step}</strong>
            {index < utilitySteps.length - 1 && <i aria-hidden="true" />}
          </div>
        ))}
      </div>
      <div className="phase4-ecosystem-layout">
        <div className="phase4-modeled-activity">
          <div className="phase4-activity-heading"><span>Modeled annual activity at 10 universities</span><strong>Utility compounds with demand</strong></div>
          <div className="phase4-activity-rows">
            {modeledMetrics.map((metric, index) => (
              <div className={`phase4-activity-row ${index <= activeStep ? "is-active" : ""}`} key={metric.label}>
                <strong>{formatNumber(metric.value)}</strong>
                <span>{metric.label}</span>
                <small>{metric.detail}</small>
              </div>
            ))}
          </div>
          <div className="phase4-activity-totals">
            <div><strong>{formatNumber(annualTransactions)}</strong><span>potential X Layer transactions annually</span></div>
            <div><strong>{formatNumber(annualEvaluations)}</strong><span>potential official TapeOut circuit evaluations annually</span></div>
          </div>
          <p className="phase4-activity-note">Illustrative, unbatched architecture projections assuming full fulfillment. Corrections, revocations, destination corrections and authority changes add activity without unsupported counts. TapeOut evaluations occur within delivery authorization transactions — not as extra transactions.</p>
          <div className="phase4-gas-reference"><Activity size={13} aria-hidden="true" /><span>Historical single-operation network fee reference</span><strong><code>requestDelivery</code> · 167,038 gas · 0.000003340760167038 OKB</strong><small>at 20,000,001 wei; separate from platform revenue and TapeOut circuit utilization</small></div>
        </div>
        <div className="phase4-benefits">
          <span className="phase4-benefits-label">Who benefits</span>
          {phase4Benefits.map((benefit) => (
            <div key={benefit.title}><strong>{benefit.title}</strong><span>{benefit.detail}</span></div>
          ))}
        </div>
      </div>
      <p className="phase4-ecosystem-disclaimer">Modeled architecture activity, not historical usage. TapeOut utilization is not direct protocol revenue; X Layer network fees are not OKX corporate revenue.</p>
    </Phase4Frame>
  );
}

function Phase4ClosingScene() {
  return (
    <section className="presentation-scene phase4-closing-scene" aria-label="Closing message">
      <div className="phase4-closing-mark"><ShieldCheck size={22} aria-hidden="true" /></div>
      <span className="scene-kicker">Transcripta</span>
      <h2>Your transcript. Without the wait.</h2>
      <p>Approve once. Deliver on demand. Verify independently.</p>
      <strong>Starting with Nigeria. Built for the world.</strong>
      <div className="phase4-closing-tech"><span>Powered by TapeOut.</span><i aria-hidden="true" /><span>Built on X Layer.</span></div>
    </section>
  );
}

function EcosystemNode({
  className,
  icon: Icon,
  label,
  detail,
}: {
  className: string;
  icon: typeof GraduationCap;
  label: string;
  detail: string;
}) {
  return (
    <div className={`ecosystem-node ${className}`}>
      <div className="ecosystem-node-icon">
        <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
      </div>
      <div>
        <strong>{label}</strong>
        <span>{detail}</span>
      </div>
    </div>
  );
}

function Packet({
  className,
  label,
  x,
  y,
  opacity,
}: {
  className: string;
  label: string;
  x: number;
  y: string;
  opacity: number;
}) {
  return (
    <div
      className={`ecosystem-packet ${className}`}
      style={{ left: `${x}%`, top: y, opacity }}
      aria-hidden="true"
    >
      {className.includes("payment") ? (
        <WalletCards size={12} strokeWidth={2} />
      ) : className.includes("confirmation") ? (
        <Check size={12} strokeWidth={2.4} />
      ) : (
        <FileText size={12} strokeWidth={2} />
      )}
      <span>{label}</span>
    </div>
  );
}

function Ecosystem({
  progress,
  scene,
  subdued,
}: {
  progress: number;
  scene: SceneId;
  subdued: boolean;
}) {
  const requestX = movement(13, 38, progress, 0.06, 0.36);
  const transcriptX = movement(52, 82, progress, 0.45, 0.72);
  const confirmationX = movement(82, 14, progress, 0.79, 1);
  const phase2 = scene.startsWith("scenario-");
  const phase3 = scene.startsWith("phase3-");
  const phase4 = scene.startsWith("phase4-");
  const paymentVisible = !phase2 || !["scenario-a-request", "scenario-a-destination"].includes(scene);
  const transcriptVisible = !phase2 || [
    "scenario-a-tapeout",
    "scenario-a-recipient",
  ].includes(scene);
  const confirmationVisible = !phase2 || scene === "scenario-a-recipient" || (phase3 && progress > 0.5);
  const activeProcess = phase2
    ? ["scenario-a-tapeout", "scenario-a-recipient"].includes(scene)
      ? 2
      : scene === "scenario-a-lookup"
        ? 0
        : 0
    : phase3
      ? scene === "phase3-policy" || scene === "phase3-integrity"
        ? 1
        : scene === "phase3-continuity" || scene === "phase3-evidence"
          ? 2
          : 0
    : phase4
      ? scene === "phase4-adoption"
        ? 0
        : scene === "phase4-commercial"
          ? 1
          : 2
      : progress < 0.28
        ? 0
        : progress < 0.48
          ? 1
          : 2;
  const processLabels = phase4
    ? ["Configure institution", "Automate requests", "Scale verified delivery"]
    : phase3
      ? ["Reuse certified record", "Evaluate delivery policy", "Release encrypted copy"]
      : ["Locate certified record", "Authorize delivery", "Prepare official transcript"];
  const phase3RequestLabel = scene === "phase3-policy" ? "0x0f" : "CERTIFIED";
  const phase3PaymentLabel = scene === "phase3-policy" ? "POLICY" : "AUTOMATION";
  const phase3TranscriptLabel = scene === "phase3-integrity" ? "HASH" : "TRANSCRIPT";
  const phase3ConfirmationLabel = scene === "phase3-continuity" ? "RELAY" : "VERIFIED";
  const phase4RequestLabel = scene === "phase4-adoption" ? "ONBOARD" : scene === "phase4-ecosystem" ? "EVAL" : scene === "phase4-closing" ? "READY" : "REQUEST";
  const phase4PaymentLabel = scene === "phase4-commercial" ? "VALUE" : scene === "phase4-ecosystem" ? "POLICY" : "CONTROL";
  const phase4TranscriptLabel = scene === "phase4-adoption" ? "PORTAL" : scene === "phase4-ecosystem" ? "X LAYER" : "TRANSCRIPT";
  const phase4ConfirmationLabel = scene === "phase4-ecosystem" ? "REPEAT" : scene === "phase4-closing" ? "READY" : "VERIFIED";

  return (
    <section
      className={`ecosystem ${subdued ? "is-subdued" : ""}`}
      aria-label="Illustrative transcript delivery ecosystem"
    >
      <div className="ecosystem-route request-route" aria-hidden="true" />
      <div className="ecosystem-route transcript-route" aria-hidden="true" />
      <div className="ecosystem-route confirmation-route" aria-hidden="true" />

      <EcosystemNode
        className="graduate-node"
        icon={GraduationCap}
        label="Graduate"
        detail={phase4 ? "Institutional channel" : phase3 ? "Authorized record" : "Request + payment"}
      />

      <div className="issuer-node">
        <div className="issuer-heading">
          <div className="issuer-icon">
            <Landmark size={18} strokeWidth={1.8} aria-hidden="true" />
          </div>
          <div>
            <strong>Issuing university</strong>
            <span>{phase4 ? "Managed SaaS layer" : phase3 ? "Existing system + continuity" : "Transcripta infrastructure"}</span>
          </div>
        </div>
        <div className="issuer-processes">
          {processLabels.map(
            (label, index) => (
              <div
                key={label}
                className={`issuer-process ${activeProcess === index ? "is-active" : ""} ${
                  activeProcess > index ? "is-complete" : ""
                }`}
              >
                <span className="issuer-process-dot">
                  {activeProcess > index ? <Check size={9} aria-hidden="true" /> : index + 1}
                </span>
                <span>{label}</span>
              </div>
            ),
          )}
        </div>
        <div className="infra-support" aria-label="Transcripta architecture responsibilities">
          {phase4 ? (
            <>
              <span><Landmark size={10} aria-hidden="true" /> Tenant config</span>
              <span><WalletCards size={10} aria-hidden="true" /> Pricing control</span>
              <span><ShieldCheck size={10} aria-hidden="true" /> Policy + proof</span>
              <span><Database size={10} aria-hidden="true" /> Encrypted delivery</span>
            </>
          ) : phase3 ? (
            <>
              <span><Zap size={10} aria-hidden="true" /> Automation</span>
              <span><ShieldCheck size={10} aria-hidden="true" /> TapeOut gate</span>
              <span><LockKeyhole size={10} aria-hidden="true" /> X Layer anchor</span>
              <span><Database size={10} aria-hidden="true" /> Encrypted copy</span>
            </>
          ) : (
            <>
              <span><ShieldCheck size={10} aria-hidden="true" /> TapeOut</span>
              <span><LockKeyhole size={10} aria-hidden="true" /> X Layer</span>
            </>
          )}
        </div>
      </div>

      <EcosystemNode
        className="receiver-node"
        icon={Building2}
        label="Receiving institution"
        detail={phase4 ? "Verified record" : phase3 ? "Verified copy" : "Official transcript"}
      />

      <Packet className={`request-packet ${phase3 ? "phase3-packet" : phase4 ? "phase4-packet" : ""}`} label={phase4 ? phase4RequestLabel : phase3 ? phase3RequestLabel : "REQUEST"} x={requestX} y="22%" opacity={phase2 || phase3 || phase4 ? 1 : clamp(progress * 8)} />
      <Packet className={`payment-packet ${phase3 ? "phase3-packet" : phase4 ? "phase4-packet" : ""}`} label={phase4 ? phase4PaymentLabel : phase3 ? phase3PaymentLabel : "PAYMENT"} x={requestX - 1.5} y="67%" opacity={paymentVisible ? (phase2 || phase3 || phase4 ? 1 : clamp((progress - 0.1) * 8)) : 0} />
      <Packet className={`transcript-packet ${phase3 ? "phase3-packet" : phase4 ? "phase4-packet" : ""}`} label={phase4 ? phase4TranscriptLabel : phase3 ? phase3TranscriptLabel : "TRANSCRIPT"} x={transcriptX} y="22%" opacity={transcriptVisible || phase3 || phase4 ? (phase2 || phase3 || phase4 ? 1 : clamp((progress - 0.42) * 8)) : 0} />
      <Packet className={`confirmation-packet ${phase3 ? "phase3-packet" : phase4 ? "phase4-packet" : ""}`} label={phase4 ? phase4ConfirmationLabel : phase3 ? phase3ConfirmationLabel : "CONFIRMED"} x={confirmationX} y="67%" opacity={confirmationVisible ? (phase2 || phase3 || phase4 ? 1 : clamp((progress - 0.76) * 9)) : 0} />

      <div className="ecosystem-caption">
        <span>{phase4 ? "Keep authority" : phase3 ? "Reuse certified" : "Approved once"}</span>
        <span>{phase4 ? "Demand compounds" : phase3 ? "Policy evaluated" : "Delivered on demand"}</span>
        <span>{phase4 ? "Utilization repeats" : phase3 ? "Verify independently" : "Verified independently"}</span>
      </div>
    </section>
  );
}

function PresentationControls({
  elapsed,
  isPlaying,
  recording,
  scene,
  onTogglePlay,
  onRestart,
  onPrevious,
  onNext,
  onSeek,
  onToggleRecording,
  onToggleFullscreen,
  totalDuration,
}: {
  elapsed: number;
  isPlaying: boolean;
  recording: boolean;
  scene: Scene;
  onTogglePlay: () => void;
  onRestart: () => void;
  onPrevious: () => void;
  onNext: () => void;
  onSeek: (value: number) => void;
  onToggleRecording: () => void;
  onToggleFullscreen: () => void;
  totalDuration: number;
}) {
  if (recording) return null;

  return (
    <div className="presentation-controls" aria-label="Presentation playback controls">
      <div className="control-status">
        <span className="control-phase">{scene.phase} · Silent presentation</span>
        <span className="control-scene">{scene.label}</span>
      </div>
      <div className="control-main">
        <button className="control-icon" type="button" onClick={onPrevious} aria-label="Previous scene" title="Previous scene">
          <ChevronLeft size={18} aria-hidden="true" />
        </button>
        <button className="control-icon" type="button" onClick={onRestart} aria-label="Restart presentation" title="Restart presentation">
          <RotateCcw size={16} aria-hidden="true" />
        </button>
        <button className="control-play" type="button" onClick={onTogglePlay} aria-label={isPlaying ? "Pause presentation" : "Play presentation"} title={isPlaying ? "Pause" : "Play"}>
          {isPlaying ? <CirclePause size={23} aria-hidden="true" /> : <CirclePlay size={23} aria-hidden="true" />}
        </button>
        <button className="control-icon" type="button" onClick={onNext} aria-label="Next scene" title="Next scene">
          <ChevronRight size={18} aria-hidden="true" />
        </button>
        <span className="control-time" aria-live="polite">{formatTime(elapsed)} / {formatTime(totalDuration)}</span>
      </div>
      <div className="control-actions">
        <button className="control-text-button" type="button" onClick={onToggleRecording}>
          <CirclePlay size={14} aria-hidden="true" /> Recording mode
        </button>
        <button className="control-icon" type="button" onClick={onToggleFullscreen} aria-label="Toggle fullscreen" title="Toggle fullscreen">
          <Expand size={16} aria-hidden="true" />
        </button>
      </div>
      <label className="timeline-label">
        <span className="sr-only">Seek presentation timeline</span>
        <input
          type="range"
          min="0"
          max={TOTAL_DURATION}
          step="0.01"
          value={elapsed}
          onChange={(event) => onSeek(Number(event.target.value))}
          aria-valuetext={`${formatTime(elapsed)}, ${scene.label}`}
        />
      </label>
    </div>
  );
}

export default function PresentationExperience() {
  const [elapsed, setElapsed] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [recording, setRecording] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const frameRef = useRef<number | null>(null);
  const startedAtRef = useRef(0);
  const baseTimeRef = useRef(0);
  const elapsedRef = useRef(0);
  const isPlayingRef = useRef(false);
  const recordingRef = useRef<HTMLVideoElement | null>(null);

  elapsedRef.current = elapsed;
  isPlayingRef.current = isPlaying;

  const scene = useMemo(() => getScene(elapsed), [elapsed]);
  const progress = useMemo(() => sceneProgress(elapsed, scene), [elapsed, scene]);

  const syncRecording = useCallback((value: number) => {
    const video = recordingRef.current;
    if (!video) return;
    const target = value <= PHASE2_START
      ? 0
      : Math.min(RECORDING_DURATION, (value - PHASE2_START) * RECORDING_PLAYBACK_RATE);
    if (Math.abs(video.currentTime - target) > 0.12) video.currentTime = target;
  }, []);

  const handleRecordingReady = useCallback(() => {
    const video = recordingRef.current;
    if (!video) return;
    video.playbackRate = RECORDING_PLAYBACK_RATE;
    syncRecording(elapsedRef.current);
    if (isPlayingRef.current && elapsedRef.current >= PHASE2_START) void video.play();
  }, [syncRecording]);

  const setPosition = useCallback((value: number) => {
    const next = clamp(value, 0, TOTAL_DURATION);
    elapsedRef.current = next;
    baseTimeRef.current = next;
    startedAtRef.current = performance.now();
    setElapsed(next);
  }, []);

  const finishRecording = useCallback(() => {
    setPosition(TOTAL_DURATION);
    setIsPlaying(false);
  }, [setPosition]);

  const togglePlay = useCallback(() => {
    if (elapsedRef.current >= TOTAL_DURATION) setPosition(0);
    setIsPlaying((current) => !current);
  }, [setPosition]);

  const restart = useCallback(() => {
    const wasPlaying = isPlayingRef.current;
    setPosition(0);
    setIsPlaying(wasPlaying);
  }, [setPosition]);

  const toggleFullscreen = useCallback(async () => {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen?.();
    } else {
      await document.exitFullscreen?.();
    }
  }, []);

  useEffect(() => {
    if (!isPlaying) return;

    startedAtRef.current = performance.now();
    baseTimeRef.current = elapsed;

    const tick = (now: number) => {
      const next = Math.min(
        TOTAL_DURATION,
        baseTimeRef.current + (now - startedAtRef.current) / 1000,
      );
      setElapsed(next);
      if (next >= TOTAL_DURATION) {
        setIsPlaying(false);
        return;
      }
      frameRef.current = requestAnimationFrame(tick);
    };

    frameRef.current = requestAnimationFrame(tick);
    return () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    };
  }, [isPlaying]);

  useEffect(() => {
    const video = recordingRef.current;
    if (!video) return;
    video.playbackRate = RECORDING_PLAYBACK_RATE;
    syncRecording(elapsed);
    if (isPlaying && elapsed >= PHASE2_START) {
      void video.play().catch(() => undefined);
    } else {
      video.pause();
    }
  }, [elapsed, isPlaying, syncRecording]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onFullscreenChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && recording) setRecording(false);
      const target = event.target as HTMLElement | null;
      const isTypingTarget = Boolean(
        target &&
          (["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(target.tagName) ||
            target.isContentEditable),
      );
      if (isTypingTarget) return;
      if (event.code === "Space") {
        event.preventDefault();
        togglePlay();
      } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        const direction = event.key === "ArrowLeft" ? -1 : 1;
        const step = event.shiftKey ? 5 : 1;
        setPosition(elapsedRef.current + direction * step);
      } else if (event.key.toLowerCase() === "f") {
        event.preventDefault();
        void toggleFullscreen();
      } else if (event.key.toLowerCase() === "r") {
        event.preventDefault();
        restart();
      }
    };
    document.addEventListener("fullscreenchange", onFullscreenChange);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("fullscreenchange", onFullscreenChange);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [recording, restart, setPosition, toggleFullscreen, togglePlay]);

  const moveScene = (direction: -1 | 1) => {
    const currentIndex = scenes.findIndex((item) => item.id === scene.id);
    const nextIndex = Math.min(scenes.length - 1, Math.max(0, currentIndex + direction));
    setPosition(scenes[nextIndex].start);
  };

  return (
    <main className={`presentation-shell ${recording ? "is-recording" : ""} ${isFullscreen ? "is-fullscreen" : ""}`}>
      <div className="presentation-canvas-frame">
        <div className="presentation-canvas">
          <div className="presentation-upper">
            <div className="presentation-main">
              {scene.phase === "Phase 1" && (
                <div className="presentation-brand" aria-label="Transcripta">
                  <span className="presentation-brand-mark"><ShieldCheck size={15} aria-hidden="true" /></span>
                  <span>Transcripta</span>
                </div>
              )}
              <div className="scene-progress-indicator" aria-hidden="true">
                {scenes.map((item) => (
                  <span key={item.id} className={item.id === scene.id ? "is-current" : item.end <= elapsed ? "is-complete" : ""} />
                ))}
              </div>
              {scene.id === "promise" && <PromiseScene />}
              {scene.id === "problem" && <ProblemScene progress={progress} />}
              {scene.id === "transformation" && <TransformationScene progress={progress} />}
              {scene.phase === "Phase 2" && (
                <Phase2Scene
                  scene={scene.id}
                  progress={progress}
                  recordingRef={recordingRef}
                  onRecordingReady={handleRecordingReady}
                  onRecordingEnded={finishRecording}
                />
              )}
              {scene.phase === "Phase 3" && <Phase3Scene scene={scene.id} progress={progress} />}
              {scene.phase === "Phase 4" && (
                scene.id === "phase4-adoption"
                  ? <Phase4AdoptionScene />
                  : scene.id === "phase4-commercial"
                    ? <Phase4CommercialScene progress={progress} />
                    : scene.id === "phase4-ecosystem"
                      ? <Phase4EcosystemScene progress={progress} />
                      : <Phase4ClosingScene />
              )}
            </div>
            <aside className="technical-panel" aria-label="Contextual technical evidence">
              <div className="technical-panel-heading">
                <span>Context</span>
                <span className="technical-live-dot" aria-hidden="true" />
              </div>
              <TechnicalEvidence scene={scene.id} progress={progress} />
            </aside>
          </div>
          <Ecosystem
            progress={scene.phase === "Phase 1"
              ? clamp(elapsed / PHASE2_START)
              : scene.phase === "Phase 2"
                ? clamp((elapsed - PHASE2_START) / PHASE2_DURATION)
                : scene.phase === "Phase 3"
                  ? clamp((elapsed - PHASE3_START) / PHASE3_DURATION)
                  : clamp((elapsed - PHASE4_START) / PHASE4_DURATION)}
            scene={scene.id}
            subdued={scene.id === "problem"}
          />
        </div>
      </div>

      {!recording && (
        <PresentationControls
          elapsed={elapsed}
          isPlaying={isPlaying}
          recording={recording}
          scene={scene}
          onTogglePlay={togglePlay}
          onRestart={restart}
          onPrevious={() => moveScene(-1)}
          onNext={() => moveScene(1)}
          onSeek={setPosition}
          onToggleRecording={() => setRecording((value) => !value)}
          onToggleFullscreen={toggleFullscreen}
          totalDuration={TOTAL_DURATION}
        />
      )}

      {recording && (
        <div className="recording-indicator" role="status">
          <span className="recording-dot" aria-hidden="true" /> Recording mode · Esc to exit
        </div>
      )}
      <div className="sr-only" aria-live="polite">{scene.label}, {formatTime(elapsed)}</div>
    </main>
  );
}
