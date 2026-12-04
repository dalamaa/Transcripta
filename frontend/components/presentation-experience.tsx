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
  | "scenario-a-recipient";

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
  { id: "scenario-a-request", label: "Scenario A · Request", start: 25, end: 30.45, phase: "Phase 2" },
  { id: "scenario-a-destination", label: "Scenario A · Destination", start: 30.45, end: 38.64, phase: "Phase 2" },
  { id: "scenario-a-payment", label: "Scenario A · Review and pay", start: 38.64, end: 50.45, phase: "Phase 2" },
  { id: "scenario-a-lookup", label: "Scenario A · Request received", start: 50.45, end: 55.91, phase: "Phase 2" },
  { id: "scenario-a-tapeout", label: "Scenario A · Delivery", start: 55.91, end: 61.82, phase: "Phase 2" },
  { id: "scenario-a-recipient", label: "Scenario A · Recipient verifies", start: 61.82, end: 70.2, phase: "Phase 2" },
];

const PHASE2_START = 25;
const RECORDING_DURATION = 49.72;
const RECORDING_PLAYBACK_RATE = 1.1;
const TOTAL_DURATION = PHASE2_START + RECORDING_DURATION / RECORDING_PLAYBACK_RATE;
const RECORDING_SRC = "/demo/private-assets/phase2-recording?format=mp4";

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
      detail: "The graduate sees the same request reference and delivery status.",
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

function Phase2Scene({
  scene,
  recordingRef,
  onRecordingReady,
  onRecordingEnded,
}: {
  scene: SceneId;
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
  const paymentVisible = !phase2 || !["scenario-a-request", "scenario-a-destination"].includes(scene);
  const transcriptVisible = !phase2 || [
    "scenario-a-tapeout",
    "scenario-a-recipient",
  ].includes(scene);
  const confirmationVisible = !phase2 || scene === "scenario-a-recipient";
  const activeProcess = phase2
    ? ["scenario-a-tapeout", "scenario-a-recipient"].includes(scene)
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
        <span>Approved once</span>
        <span>Delivered on demand</span>
        <span>Verified independently</span>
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
              {scene.id === "transformation" && <TransformationScene />}
              {scene.phase === "Phase 2" && (
                <Phase2Scene
                  scene={scene.id}
                  recordingRef={recordingRef}
                  onRecordingReady={handleRecordingReady}
                  onRecordingEnded={finishRecording}
                />
              )}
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
            progress={scene.phase === "Phase 1" ? clamp(elapsed / PHASE2_START) : clamp((elapsed - PHASE2_START) / (TOTAL_DURATION - PHASE2_START))}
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
