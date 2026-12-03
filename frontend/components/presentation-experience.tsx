"use client";

import {
  Building2,
  Check,
  ChevronLeft,
  ChevronRight,
  CirclePause,
  CirclePlay,
  Expand,
  FileText,
  GraduationCap,
  Landmark,
  LockKeyhole,
  RotateCcw,
  ShieldCheck,
  WalletCards,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import {
  canonicalContinuityManifest,
  loadPresentationContinuity,
  type ContinuityManifest,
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
  | "scenario-b-attention"
  | "scenario-b-register"
  | "scenario-b-resumed"
  | "scenario-b-history";

type PhaseId = "Phase 1" | "Phase 2";

type Scene = {
  id: SceneId;
  label: string;
  start: number;
  end: number;
  phase: PhaseId;
};

const scenes: Scene[] = [
  { id: "promise", label: "Product promise", start: 0, end: 6, phase: "Phase 1" },
  { id: "problem", label: "The problem", start: 6, end: 20, phase: "Phase 1" },
  { id: "transformation", label: "Transformation", start: 20, end: 25, phase: "Phase 1" },
  { id: "scenario-a-request", label: "Scenario A · Request", start: 25, end: 31, phase: "Phase 2" },
  { id: "scenario-a-destination", label: "Scenario A · Destination", start: 31, end: 36, phase: "Phase 2" },
  { id: "scenario-a-payment", label: "Scenario A · Review and pay", start: 36, end: 42, phase: "Phase 2" },
  { id: "scenario-a-lookup", label: "Scenario A · Record located", start: 42, end: 47, phase: "Phase 2" },
  { id: "scenario-a-tapeout", label: "Scenario A · Delivery", start: 47, end: 53, phase: "Phase 2" },
  { id: "scenario-a-recipient", label: "Scenario A · Recipient verifies", start: 53, end: 59, phase: "Phase 2" },
  { id: "scenario-b-attention", label: "Scenario B · Requires attention", start: 59, end: 64, phase: "Phase 2" },
  { id: "scenario-b-register", label: "Scenario B · Register record", start: 64, end: 71, phase: "Phase 2" },
  { id: "scenario-b-resumed", label: "Scenario B · Original request resumes", start: 71, end: 77, phase: "Phase 2" },
  { id: "scenario-b-history", label: "Scenario B · Delivery history", start: 77, end: 82, phase: "Phase 2" },
];

const TOTAL_DURATION = 82;

const phase2Route = (scene: SceneId, continuity: ContinuityManifest) => {
  const a = continuity.scenarioA;
  const b = continuity.scenarioB;
  const graduate = (scenario: typeof a, step: number) =>
    `/demo?workspace=graduate&section=overview-request&matriculation=${encodeURIComponent(scenario.graduate.matriculationNumber)}&focus=${encodeURIComponent(scenario.requestId)}&requestStep=${step}`;
  switch (scene) {
    case "scenario-a-request": return graduate(a, 1);
    case "scenario-a-destination": return graduate(a, 2);
    case "scenario-a-payment": return graduate(a, 3);
    case "scenario-a-lookup": return `/demo?workspace=institution&section=records&record=${encodeURIComponent(a.graduate.matriculationNumber)}`;
    case "scenario-a-tapeout": return `/demo?workspace=institution&section=deliveries&focus=${encodeURIComponent(a.requestId)}`;
    case "scenario-a-recipient": return `/verify?reference=${encodeURIComponent(a.authorizationId)}`;
    case "scenario-b-attention": return `/demo?workspace=institution&section=attention&issue=academic_record_not_found&request=${encodeURIComponent(b.requestId)}&replay=missing-record`;
    case "scenario-b-register": return `/demo?workspace=institution&section=records&record=${encodeURIComponent(b.graduate.matriculationNumber)}`;
    case "scenario-b-resumed": return `/demo?workspace=institution&section=deliveries&focus=${encodeURIComponent(b.requestId)}`;
    case "scenario-b-history": return `/demo?workspace=institution&section=deliveries&focus=${encodeURIComponent(b.requestId)}`;
    default: return "/demo";
  }
};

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

function TransformationScene() {
  return (
    <section className="presentation-scene transformation-scene" aria-label="Transformation">
      <div className="transformation-copy">
        <span className="scene-kicker">A different starting point</span>
        <h2>Why repeatedly process an academic record that has already been approved?</h2>
        <div className="transformation-rule" aria-hidden="true" />
        <p>Next: the graduate portal.</p>
      </div>
    </section>
  );
}

function TechnicalEvidence({ scene }: { scene: SceneId }) {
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
    "scenario-a-payment": {
      label: "Local test event",
      title: "Payment confirmed",
      detail: "The paid request is durable even when a record needs attention.",
    },
    "scenario-a-lookup": {
      label: "Institution event",
      title: "Record located",
      detail: "The Registry resolves the request against Cedarfield's record system.",
    },
    "scenario-a-tapeout": {
      label: "Protocol event",
      title: "TapeOut policy",
      detail: "The local fork evaluates delivery authorization from request facts.",
    },
    "scenario-a-recipient": {
      label: "Independent event",
      title: "Recipient verifies",
      detail: "The recipient checks authorization and downloads the PDF.",
    },
    "scenario-b-attention": {
      label: "Exception event",
      title: "Requires attention",
      detail: "The original paid request stays open while the Registry finds the record.",
    },
    "scenario-b-resumed": {
      label: "Workflow event",
      title: "Original request resumes",
      detail: "Certification releases the existing paid request without a duplicate payment.",
    },
    "scenario-b-history": {
      label: "Delivery evidence",
      title: "History reconciled",
      detail: "The same identity, destination and request reference remain traceable end to end.",
    },
  };
  const evidence = phase2Evidence[scene];
  if (evidence) {
    return (
      <div className="technical-evidence-content phase2-technical-evidence">
        <span className="technical-label">{evidence.label}</span>
        <h2>{evidence.title}</h2>
        <p className="technical-disclosure">{evidence.detail}</p>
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

function Phase2Scene({ scene, progress }: { scene: SceneId; progress: number }) {
  const [continuity, setContinuity] = useState(canonicalContinuityManifest);
  useEffect(() => setContinuity(loadPresentationContinuity()), [scene]);
  const route = phase2Route(scene, continuity);
  const labels: Partial<Record<SceneId, string>> = {
    "scenario-a-request": `Cedarfield University · ${continuity.scenarioA.graduate.name}`,
    "scenario-a-destination": `Destination · ${continuity.scenarioA.destination.institution}`,
    "scenario-a-payment": "Review and pay · Local test settlement",
    "scenario-a-lookup": `Registry · ${continuity.scenarioA.graduate.matriculationNumber}`,
    "scenario-a-tapeout": "TapeOut · Delivery evidence",
    "scenario-a-recipient": "Recipient access · Independent verification",
    "scenario-b-attention": `Requires attention · ${continuity.scenarioB.graduate.name}`,
    "scenario-b-register": `Registry · ${continuity.scenarioB.graduate.name} · Certified record`,
    "scenario-b-resumed": "Original request · Resumed delivery",
    "scenario-b-history": "Delivery history · End-to-end continuity",
  };
  const label = labels[scene] ?? "Cedarfield University · Product workflow";
  const cursorPositions: Partial<Record<SceneId, { left: number; top: number; text: string }>> = {
    "scenario-a-request": { left: movement(23, 39, progress, 0.1, 0.8), top: 52, text: "Type identity" },
    "scenario-a-destination": { left: movement(58, 73, progress, 0.1, 0.8), top: 58, text: "Enter destination" },
    "scenario-a-payment": { left: movement(73, 83, progress, 0.15, 0.8), top: 76, text: "Review and pay" },
    "scenario-a-lookup": { left: 76, top: 38, text: "Automatic lookup" },
    "scenario-a-tapeout": { left: movement(46, 77, progress, 0.15, 0.8), top: 68, text: "Authorize delivery" },
    "scenario-a-recipient": { left: movement(42, 78, progress, 0.1, 0.8), top: 64, text: "Verify transcript" },
    "scenario-b-attention": { left: 71, top: 52, text: "Review exception" },
    "scenario-b-register": { left: movement(25, 68, progress, 0.1, 0.8), top: 48, text: "Record registered" },
    "scenario-b-resumed": { left: 75, top: 69, text: "Resume original request" },
    "scenario-b-history": { left: 81, top: 42, text: "Confirm delivery" },
  };
  const cursor = cursorPositions[scene];

  return (
    <section className="presentation-scene phase2-scene" aria-label={label}>
      <div className="phase2-scene-heading">
        <span className="scene-kicker">Phase 2 · Working product demonstration</span>
        <strong>{label}</strong>
      </div>
      <div className="phase2-viewport">
        <iframe key={route} src={route} title={label} />
        {cursor && (
          <div
            className="phase2-cursor-layer"
            style={{ left: `${cursor.left}%`, top: `${cursor.top}%` }}
            aria-hidden="true"
          >
            <span className="phase2-cursor" />
            <span className="phase2-action-chip">{cursor.text}</span>
          </div>
        )}
      </div>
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
  const paymentVisible = !phase2 || ![
    "scenario-a-request",
    "scenario-a-destination",
    "scenario-b-attention",
    "scenario-b-register",
  ].includes(scene);
  const transcriptVisible = !phase2 || [
    "scenario-a-tapeout",
    "scenario-a-recipient",
    "scenario-b-resumed",
    "scenario-b-history",
  ].includes(scene);
  const confirmationVisible = !phase2 || [
    "scenario-a-recipient",
    "scenario-b-history",
  ].includes(scene);
  const activeProcess = phase2
    ? ["scenario-a-tapeout", "scenario-a-recipient", "scenario-b-resumed", "scenario-b-history"].includes(scene)
      ? 2
      : scene === "scenario-a-lookup"
        ? 0
        : 0
    : progress < 0.28
      ? 0
      : progress < 0.48
        ? 1
        : 2;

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
        detail="Request + payment"
      />

      <div className="issuer-node">
        <div className="issuer-heading">
          <div className="issuer-icon">
            <Landmark size={18} strokeWidth={1.8} aria-hidden="true" />
          </div>
          <div>
            <strong>Issuing university</strong>
            <span>Transcripta infrastructure</span>
          </div>
        </div>
        <div className="issuer-processes">
          {["Locate certified record", "Authorize delivery", "Prepare official transcript"].map(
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
        <div className="infra-support" aria-label="TapeOut and X Layer support">
          <span><ShieldCheck size={10} aria-hidden="true" /> TapeOut</span>
          <span><LockKeyhole size={10} aria-hidden="true" /> X Layer</span>
        </div>
      </div>

      <EcosystemNode
        className="receiver-node"
        icon={Building2}
        label="Receiving institution"
        detail="Official transcript"
      />

      <Packet className="request-packet" label="REQUEST" x={requestX} y="22%" opacity={phase2 ? 1 : clamp(progress * 8)} />
      <Packet className="payment-packet" label="PAYMENT" x={requestX - 1.5} y="67%" opacity={paymentVisible ? (phase2 ? 1 : clamp((progress - 0.1) * 8)) : 0} />
      <Packet className="transcript-packet" label="TRANSCRIPT" x={transcriptX} y="22%" opacity={transcriptVisible ? (phase2 ? 1 : clamp((progress - 0.42) * 8)) : 0} />
      <Packet className="confirmation-packet" label="CONFIRMED" x={confirmationX} y="67%" opacity={confirmationVisible ? (phase2 ? 1 : clamp((progress - 0.76) * 9)) : 0} />

      <div className="ecosystem-caption">
        <span>{scene.startsWith("scenario-b") ? "One paid request" : "Approved once"}</span>
        <span>{scene === "scenario-b-attention" ? "Record attention" : "Delivered on demand"}</span>
        <span>{scene === "scenario-b-register" ? "Resume after certification" : "Verified independently"}</span>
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
        <span className="control-time" aria-live="polite">{formatTime(elapsed)} / 01:22</span>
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

  elapsedRef.current = elapsed;
  isPlayingRef.current = isPlaying;

  const scene = useMemo(() => getScene(elapsed), [elapsed]);
  const progress = useMemo(() => sceneProgress(elapsed, scene), [elapsed, scene]);

  const setPosition = useCallback((value: number) => {
    const next = clamp(value, 0, TOTAL_DURATION);
    elapsedRef.current = next;
    baseTimeRef.current = next;
    startedAtRef.current = performance.now();
    setElapsed(next);
  }, []);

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
              {scene.id === "transformation" && <TransformationScene />}
              {scene.phase === "Phase 2" && <Phase2Scene scene={scene.id} progress={progress} />}
            </div>
            <aside className="technical-panel" aria-label="Contextual technical evidence">
              <div className="technical-panel-heading">
                <span>Context</span>
                <span className="technical-live-dot" aria-hidden="true" />
              </div>
              <TechnicalEvidence scene={scene.id} />
            </aside>
          </div>
          <Ecosystem
            progress={scene.phase === "Phase 1" ? clamp(elapsed / 25) : clamp((elapsed - 25) / 57)}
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
