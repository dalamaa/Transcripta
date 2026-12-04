"use client";

import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  BadgeCheck,
  Building2,
  Check,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  CreditCard,
  FileCheck2,
  FileText,
  GraduationCap,
  HelpCircle,
  LayoutDashboard,
  Menu,
  Plus,
  ReceiptText,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Download,
  Upload,
  Users,
  WalletCards,
  X,
} from "lucide-react";
import {
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import type { Hex } from "viem";
import {
  encodeAbiParameters,
  keccak256,
  parseEventLogs,
  stringToHex,
} from "viem";
import {
  useAccount,
  useConnect,
  useDisconnect,
  usePublicClient,
  useReadContract,
  useSwitchChain,
  useWalletClient,
} from "wagmi";
import { deployment, explorerTransactionUrl } from "../lib/deployment";
import {
  formatNgn,
  settlementLabel,
  TRANSCRIPT_FEE_NGN,
} from "../lib/currency";
import {
  DEMO_GRADUATE_MATRICULATION,
  loadDemoAwareRecords,
  loadDemoAwareRequests,
  updateAnyRequest,
} from "../lib/demo-data";
import {
  DEMO_INSTITUTION_ID,
  academicRecordCredentialId,
} from "../lib/academic-identity";
import {
  loadPresentationContinuity,
  type ContinuityManifest,
} from "../lib/presentation-continuity";
import {
  configuredCredential,
  configuredDeliveryFee,
  configuredVault,
  localDemoAddress,
  localDemoPublicClient,
  localDemoRoles,
  readCredentialHistory,
  type CredentialHistoryItem,
  type LocalDemoRole,
  stateNumber,
  type CredentialDetailsRead,
  type CredentialStateRead,
  vaultAbi,
} from "../lib/vault";
import {
  calculateAcademicTotals,
  createDeliveryEnvelope,
  createSecureDocument,
  demoRecordFromConfig,
  recordsWithIdentity,
  getRecipientKeyId,
  loadRecords as loadLiveRecords,
  saveRecord,
  selectCredential,
  type AcademicRecord,
  type CourseRow,
  type DeliveryRecord,
  type HistoricalApprovalEvidence,
} from "../lib/secure-record";
import {
  loadRequests as loadLiveRequests,
  removeRequest,
  requestIssueDescription,
  requestIssueLabel,
  requestStatusLabel,
  saveRequest,
  updateRequest as updateLiveRequest,
  type RequestIssue,
  type TranscriptRequest,
} from "../lib/request-state";
import { validateAcademicRecord } from "../lib/academic-validation";
import {
  validateTranscriptRequest,
  type TranscriptRequestInput,
} from "../lib/request-validation";

type Workspace = "institution" | "graduate";
type PortalMode = "demo" | Workspace;
type RecordDraft = Omit<
  AcademicRecord,
  | "institutionId"
  | "credentialId"
  | "transcriptHash"
  | "secureDocument"
  | "deliveries"
> & { institutionId?: string };
type DeliveryDetails = {
  institution: string;
  department: string;
  email: string;
  reference: string;
  referenceNotApplicable: boolean;
  country: string;
  destinationType: string;
  purpose: string;
  method: "secure-link" | "local-test-transport";
};
const roles = [
  { name: "Head of Department", bit: 1 },
  { name: "Dean of Faculty", bit: 2 },
  { name: "University Registrar", bit: 4 },
];
const institutionNav = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "records", label: "Academic records", icon: Users },
  { id: "deliveries", label: "Transcript deliveries", icon: Send },
  { id: "attention", label: "Requires attention", icon: AlertCircle },
  { id: "revenue", label: "Revenue", icon: ReceiptText },
  { id: "settings", label: "Settings", icon: Settings },
];
const graduateNav = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "requests", label: "My requests", icon: Send },
  { id: "receipts", label: "Receipts", icon: ReceiptText },
  { id: "profile", label: "Profile", icon: Settings },
];
let localRoleAddressSet: Set<string> | undefined;
const localQueueInFlight = new Set<string>();
const shortAddress = (value?: string) => {
  if (!localRoleAddressSet)
    localRoleAddressSet = new Set(
      localDemoRoles.map((item) => localDemoAddress(item.id).toLowerCase()),
    );
  const isLocalRoleAddress =
    value && localRoleAddressSet.has(value.toLowerCase());
  return isLocalRoleAddress
    ? "Demonstration role"
    : value && !/^0x0{40}$/i.test(value)
      ? `${value.slice(0, 6)}…${value.slice(-4)}`
      : "Not connected";
};
const errorText = (error: unknown) =>
  error instanceof Error
    ? error.message.split("\n")[0]
    : "The action could not be completed.";
const initials = (value: string) =>
  value
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase() || "TR";
const zeroHash = `0x${"0".repeat(64)}`;
const dateLabel = (value: string) =>
  new Date(value).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
const elapsed = (value: string) => {
  const minutes = Math.max(
    0,
    Math.floor((Date.now() - new Date(value).getTime()) / 60000),
  );
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  return hours < 24
    ? `${hours}h ${minutes % 60}m`
    : `${Math.floor(hours / 24)}d`;
};
type ListState = {
  page?: number;
  pageSize?: number;
  query?: string;
  filter?: string;
  sort?: string;
};
const readListState = (key: string): ListState => {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(window.sessionStorage.getItem(key) ?? "{}") as ListState;
  } catch {
    return {};
  }
};
const writeListState = (key: string, value: ListState) => {
  if (typeof window !== "undefined")
    window.sessionStorage.setItem(key, JSON.stringify(value));
};
const institutionalRequestReference = (request: TranscriptRequest) =>
  request.institutionReference ??
  (request.seeded
    ? `CFU/TR/${new Date(request.createdAt).getFullYear()}/${String(Number.parseInt(request.requestId.slice(-4), 16) % 10000).padStart(4, "0")}`
    : shortAddress(request.requestId));
const graduateStatusCopy = (request: TranscriptRequest) =>
  request.status === "delivered"
    ? "The transcript was sent to the requested destination."
    : "Your transcript request is being processed. You will be notified once your transcript has been sent to the requested destination.";

export default function PortalShell({
  portalMode = "demo",
}: {
  portalMode?: PortalMode;
}) {
  const loadRecords = () => loadDemoAwareRecords(loadLiveRecords());
  const loadRequests = () => loadDemoAwareRequests(loadLiveRequests());
  const updateRequest = (requestId: Hex, update: Partial<TranscriptRequest>) =>
    updateAnyRequest(requestId, update, updateLiveRequest);
  const demoEnvironment = portalMode === "demo";
  const [workspace, setWorkspace] = useState<Workspace>(
    portalMode === "graduate" ? "graduate" : "institution",
  );
  const [section, setSection] = useState("overview");
  const [role, setRole] = useState<LocalDemoRole>("registry");
  const [records, setRecords] = useState<AcademicRecord[]>([]);
  const [requests, setRequests] = useState<TranscriptRequest[]>([]);
  // A graduate route must not query an arbitrary configured credential before
  // the local graduate record has been selected. The previous eager read used
  // the seeded browser record ID against the fork and caused UnknownCredential
  // to surface during Review and pay.
  const [credentialId, setCredentialId] = useState<Hex | undefined>(
    portalMode === "graduate" ? undefined : configuredCredential,
  );
  const [notice, setNotice] = useState("");
  const [txEvidence, setTxEvidence] = useState<{ label: string; hash: Hex }>();
  const [busy, setBusy] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [history, setHistory] = useState<CredentialHistoryItem[]>([]);
  const [attentionIssue, setAttentionIssue] = useState<RequestIssue>();
  const [attentionRequestId, setAttentionRequestId] = useState<Hex>();
  const [requestFocusId, setRequestFocusId] = useState<Hex>();
  const [graduateMatriculation, setGraduateMatriculation] = useState("");
  const [presentationReplayRequest, setPresentationReplayRequest] =
    useState<TranscriptRequest>();
  const [recordSearch, setRecordSearch] = useState("");
  const [recordPrefill, setRecordPrefill] = useState<{
    studentName: string;
    matriculationNumber: string;
    programme: string;
    graduationYear: string;
  }>();
  const [sectionLoading, setSectionLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const publicMode = deployment.mode === "public";
  const submissionPreview = deployment.submissionPreview;
  const previewOnly = () => {
    if (!submissionPreview) return false;
    setNotice("This public tour uses fictional records. Actions run in the local demonstration.");
    return true;
  };
  const localMode =
    !publicMode &&
    Boolean(configuredVault && process.env.NEXT_PUBLIC_LOCAL_RPC_URL);
  const publicDeploymentReady =
    !publicMode ||
    Boolean(
      configuredVault &&
        deployment.compatibleProcessor &&
        deployment.compatibleCircuitId > 0n &&
        deployment.officialTapeOutProcessor,
    );
  const { address, isConnected, chainId: connectedChainId } = useAccount();
  const {
    connectors,
    connect,
    isPending: connecting,
    error: connectError,
  } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChainAsync } = useSwitchChain();
  const { data: walletClient } = useWalletClient();
  const publicClient = usePublicClient({ chainId: deployment.chainId });
  const recordReadsEnabled =
    !submissionPreview && (section === "records" ||
    (workspace === "graduate" &&
      (section === "overview" || section === "overview-request")));
  const stateRead = useReadContract({
    address: configuredVault,
    abi: vaultAbi,
    functionName: "credentialState",
    args: credentialId ? [credentialId] : undefined,
    chainId: deployment.chainId,
    query: {
      enabled: Boolean(configuredVault && credentialId && recordReadsEnabled),
    },
  });
  const detailsRead = useReadContract({
    address: configuredVault,
    abi: vaultAbi,
    functionName: "credentialDetails",
    args: credentialId ? [credentialId] : undefined,
    chainId: deployment.chainId,
    query: {
      enabled: Boolean(configuredVault && credentialId && recordReadsEnabled),
    },
  });
  const certifiedRead = useReadContract({
    address: configuredVault,
    abi: vaultAbi,
    functionName: "certified",
    args: credentialId ? [credentialId] : undefined,
    chainId: deployment.chainId,
    query: {
      enabled: Boolean(
        localMode && configuredVault && credentialId && recordReadsEnabled,
      ),
    },
  });
  const feeRead = useReadContract({
    address: configuredVault,
    abi: vaultAbi,
    functionName: "deliveryFee",
    chainId: deployment.chainId,
    query: {
      enabled: Boolean(
        !submissionPreview && configuredVault && (section === "revenue" || workspace === "graduate"),
      ),
    },
  });

  useEffect(() => {
    const loadedRecords = loadRecords();
    setRecords(loadedRecords);
    setRequests(loadRequests());
    const params = new URLSearchParams(window.location.search);
    const requestedMatriculation = params.get("matriculation") ?? "";
    const selected = window.localStorage.getItem(
      "verifigate.selectedCredential.v3",
    ) as Hex | null;
    const requestedRecord = params.get("record");
    const routedRecord = requestedRecord
      ? loadedRecords.find(
          (item) =>
            !item.seeded &&
            item.matriculationNumber.toLowerCase() ===
              requestedRecord.toLowerCase(),
        )
      : undefined;
    if (routedRecord) setCredentialId(routedRecord.credentialId);
    if (
      portalMode === "graduate" ||
      (demoEnvironment && params.get("workspace") === "graduate")
    && !routedRecord) {
      const localGraduate = loadedRecords.find(
        (item) =>
          !item.seeded &&
          item.matriculationNumber ===
            (requestedMatriculation || DEMO_GRADUATE_MATRICULATION),
      );
      setCredentialId(
        selected &&
          loadedRecords.some(
            (item) =>
              item.credentialId.toLowerCase() === selected.toLowerCase(),
          )
          ? selected
          : (localGraduate?.credentialId ?? configuredCredential),
      );
    } else if (selected && !routedRecord) setCredentialId(selected);
    if (demoEnvironment && params.get("workspace") === "graduate")
      setWorkspace("graduate");
    if (params.get("section")) setSection(params.get("section")!);
    if (params.get("issue"))
      setAttentionIssue(params.get("issue") as RequestIssue);
    if (params.get("request"))
      setAttentionRequestId(params.get("request") as Hex);
    if (params.get("focus")) setRequestFocusId(params.get("focus") as Hex);
    setGraduateMatriculation(requestedMatriculation);
    if (params.get("record")) setRecordSearch(params.get("record")!);
    if (params.get("register") === "1") {
      setRecordPrefill({
        studentName: params.get("studentName") ?? "",
        matriculationNumber: requestedMatriculation,
        programme: params.get("programme") ?? "",
        graduationYear: params.get("graduationYear") ?? "",
      });
    }
    if (params.get("replay") === "missing-record") {
      const continuity = loadPresentationContinuity() as ContinuityManifest;
      const snapshot = continuity.scenarioB.attentionSnapshot;
      if (snapshot) setPresentationReplayRequest(snapshot as TranscriptRequest);
    }
  }, [demoEnvironment, portalMode]);
  useEffect(() => {
    const onPopState = () => {
      const params = new URLSearchParams(window.location.search);
      if (demoEnvironment)
        setWorkspace(
          params.get("workspace") === "graduate" ? "graduate" : "institution",
        );
      setSection(params.get("section") ?? "overview");
      setAttentionIssue(params.get("issue") as RequestIssue | undefined);
      setAttentionRequestId(params.get("request") as Hex | undefined);
      setRequestFocusId(params.get("focus") as Hex | undefined);
      setGraduateMatriculation(params.get("matriculation") ?? "");
      setRecordSearch(params.get("record") ?? "");
      if (params.get("register") === "1") {
        setRecordPrefill({
          studentName: params.get("studentName") ?? "",
          matriculationNumber: params.get("matriculation") ?? "",
          programme: params.get("programme") ?? "",
          graduationYear: params.get("graduationYear") ?? "",
        });
      } else setRecordPrefill(undefined);
      if (params.get("replay") === "missing-record") {
        const snapshot = loadPresentationContinuity().scenarioB.attentionSnapshot;
        setPresentationReplayRequest(snapshot as TranscriptRequest | undefined);
      } else setPresentationReplayRequest(undefined);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [demoEnvironment]);
  useEffect(() => {
    document.body.dataset.transcriptaMode = publicMode ? "public" : "local";
    return () => {
      delete document.body.dataset.transcriptaMode;
    };
  }, [publicMode]);
  useEffect(() => {
    if (submissionPreview) {
      setHistory([]);
      setHistoryError("");
      return;
    }
    if (section !== "records" || workspace !== "institution") {
      setHistory([]);
      setHistoryError("");
      return;
    }
    const client = publicMode
      ? publicClient
      : localMode
        ? localDemoPublicClient()
        : undefined;
    if (!client || !configuredVault || !credentialId) {
      setHistory([]);
      return;
    }
    setHistoryError("");
    void readCredentialHistory(client, configuredVault, credentialId)
      .then(setHistory)
      .catch((error) => {
        setHistory([]);
        setHistoryError(errorText(error));
      });
  }, [credentialId, localMode, publicClient, publicMode, section, workspace]);
  useEffect(() => {
    if (!sectionLoading) return;
    const frame = window.requestAnimationFrame(() => setSectionLoading(false));
    return () => window.cancelAnimationFrame(frame);
  }, [section, sectionLoading]);

  const savedRecord = records.find(
    (item) => item.credentialId.toLowerCase() === credentialId?.toLowerCase(),
  );
  const fallbackRecord = configuredCredential
    ? demoRecordFromConfig(
        configuredCredential,
        deployment.demoRecipient ?? address ?? "",
      )
    : undefined;
  const record = savedRecord ?? fallbackRecord;
  const stateData = stateRead.data as CredentialStateRead | undefined;
  const detailsData = detailsRead.data as CredentialDetailsRead | undefined;
  const state = stateNumber(stateData?.[0]);
  const version = Number(stateData?.[1] ?? 0n);
  const revoked = Boolean(
    stateData?.[2] || detailsData?.[4] || record?.recordStatus === "revoked",
  );
  const certified =
    Boolean(certifiedRead.data) ||
    record?.certification?.status === "certified" ||
    state === 7;
  const eligible = certified && !revoked;
  const fee = (feeRead.data as bigint | undefined) ?? configuredDeliveryFee;
  const deliveryCount = Number(
    detailsData?.[3] ?? record?.deliveries.length ?? 0,
  );
  const allKnownRecords = useMemo(() => {
    const values = [...records];
    if (
      fallbackRecord &&
      !values.some(
        (item) =>
          item.credentialId.toLowerCase() ===
          fallbackRecord.credentialId.toLowerCase(),
      )
    )
      values.push(fallbackRecord);
    return values;
  }, [fallbackRecord, records]);
  const graduateRecords = useMemo(
    () =>
      allKnownRecords.filter(
        (item) =>
          item.matriculationNumber ===
          (graduateMatriculation || DEMO_GRADUATE_MATRICULATION),
      ),
    [allKnownRecords, graduateMatriculation],
  );
  const graduateRecord =
    graduateRecords.find(
      (item) =>
        !item.seeded &&
        item.credentialId.toLowerCase() === credentialId?.toLowerCase(),
    ) ??
    graduateRecords.find((item) => !item.seeded) ??
    graduateRecords.find(
      (item) => item.credentialId.toLowerCase() === credentialId?.toLowerCase(),
    ) ??
    graduateRecords[0];
  const refresh = async () => {
    await Promise.all([
      stateRead.refetch(),
      detailsRead.refetch(),
      certifiedRead.refetch(),
      feeRead.refetch(),
    ]);
    setRecords(loadRecords());
    setRequests(loadRequests());
    if (section === "records") {
      const client = publicMode
        ? publicClient
        : localMode
          ? localDemoPublicClient()
          : undefined;
      if (client && configuredVault && credentialId)
        setHistory(
          await readCredentialHistory(
            client,
            configuredVault,
            credentialId,
          ).catch(() => []),
        );
    }
  };
  const navigate = (
    next: string,
    nextIssue?: RequestIssue,
    nextRecordSearch?: string,
    nextWorkspace?: Workspace,
    nextRequestId?: Hex,
  ) => {
    const targetWorkspace = nextWorkspace ?? workspace;
    setSectionLoading(true);
    setWorkspace(targetWorkspace);
    setSection(next);
    setAttentionIssue(nextIssue);
    setAttentionRequestId(nextRequestId);
    setRecordSearch(nextRecordSearch ?? "");
    setMobileOpen(false);
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      params.delete("issue");
      params.delete("request");
      params.delete("record");
      params.set("section", next);
      if (demoEnvironment) params.set("workspace", targetWorkspace);
      else params.delete("workspace");
      if (nextIssue) params.set("issue", nextIssue);
      if (nextRequestId) params.set("request", nextRequestId);
      if (nextRecordSearch) params.set("record", nextRecordSearch);
      window.history.pushState(
        {},
        "",
        `${window.location.pathname}?${params.toString()}`,
      );
    }
  };
  const connectWallet = () => {
    const connector =
      connectors.find((item) => item.type === "injected") ?? connectors[0];
    if (connector) connect({ connector, chainId: deployment.chainId });
  };

  const transact = async (
    name: string,
    args: readonly unknown[] = [],
    value?: bigint,
    label = name,
    signerRole: LocalDemoRole = role,
  ) => {
    if (submissionPreview) throw new Error("This public tour is read-only. Run the local demonstration for transactions.");
    if (publicMode && !publicDeploymentReady)
      throw new Error(
        "Public service configuration is pending; no action was sent.",
      );
    if (!configuredVault)
      throw new Error("The CredentialVault address is not configured.");
    setBusy(true);
    try {
      let hash: Hex;
      let receipt;
      if (publicMode) {
        if (!address || !walletClient || !publicClient)
          throw new Error(
            "Sign in with the institutional or recipient account first.",
          );
        if (connectedChainId !== deployment.chainId)
          await switchChainAsync({ chainId: deployment.chainId });
        hash = await walletClient.writeContract({
          address: configuredVault,
          abi: vaultAbi,
          functionName: name as never,
          args: args as never,
          ...(value === undefined ? {} : { value }),
        } as never);
        receipt = await publicClient.waitForTransactionReceipt({ hash });
      } else {
        if (!localMode)
          throw new Error("Local CredentialVault configuration is missing.");
        const response = await fetch("/api/local-transactions", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            functionName: name,
            args,
            value: value?.toString(),
            role: signerRole,
          }),
        });
        const body = (await response.json().catch(() => ({}))) as {
          hash?: Hex;
          receipt?: { status: "success" | "reverted"; logs: never[] };
          error?: string;
        };
        if (!response.ok || !body.hash || !body.receipt)
          throw new Error(body.error ?? "The local transaction could not be completed.");
        hash = body.hash;
        receipt = body.receipt;
      }
      if (receipt.status !== "success")
        throw new Error("The action could not be completed.");
      setTxEvidence({ label, hash });
      return { hash, receipt };
    } finally {
      setBusy(false);
    }
  };

  const lookupRecord = (student: {
    studentName: string;
    matriculationNumber: string;
    programme: string;
    graduationYear: string;
  }) => {
    const matches = allKnownRecords.filter(
      (item) =>
        item.matriculationNumber.trim().toLowerCase() ===
          student.matriculationNumber.trim().toLowerCase() &&
        item.studentName.trim().toLowerCase() ===
          student.studentName.trim().toLowerCase() &&
        item.programme.trim().toLowerCase() ===
          student.programme.trim().toLowerCase() &&
        item.graduationYear === student.graduationYear,
    );
    return matches.find((item) => !item.seeded) ?? matches[0];
  };
  const issue = async (draft: RecordDraft) => {
    if (previewOnly()) return;
    const institutionId = draft.institutionId ?? DEMO_INSTITUTION_ID;
    const matriculationNumber = draft.matriculationNumber.trim();
    const identityMatches = recordsWithIdentity(
      allKnownRecords,
      institutionId,
      matriculationNumber,
    );
    if (identityMatches.length > 0) {
      if (identityMatches.length === 1) {
        const existing = identityMatches[0];
        selectCredential(existing.credentialId);
        setCredentialId(existing.credentialId);
        navigate("records");
        setNotice(
          `Academic record already exists for ${existing.studentName} (${existing.matriculationNumber}). The existing record was opened; no duplicate was created.`,
        );
      } else {
        setNotice(
          `Multiple records already use ${matriculationNumber}. Registration is blocked until Registry staff reconcile the identity conflict.`,
        );
      }
      return;
    }
    let identityReserved = false;
    let onChainCreated = false;
    try {
      const draftWithIdentity = { ...draft, institutionId };
      const validationErrors = validateAcademicRecord(
        draftWithIdentity,
        draftWithIdentity.courses,
        allKnownRecords,
      );
      if (validationErrors.length) throw new Error(validationErrors.join(" "));
      if (publicMode && (!address || !publicClient))
        throw new Error("Sign in with the university issuer account first.");
      if (publicMode) {
        const issuer = await publicClient!.readContract({
          address: configuredVault!,
          abi: vaultAbi,
          functionName: "issuer",
        });
        if (issuer.toLowerCase() !== address!.toLowerCase())
          throw new Error(
            "This account is not the configured university issuer.",
          );
      } else if (role !== "registry")
        throw new Error("Select Registry staff before registering a record.");
      const id = academicRecordCredentialId(institutionId, matriculationNumber);
      if (localMode) {
        const reservation = await fetch("/api/academic-records", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            action: "reserve",
            institutionId,
            matriculationNumber,
            credentialId: id,
          }),
        });
        if (!reservation.ok) {
          const body = (await reservation.json().catch(() => ({}))) as {
            error?: string;
          };
          throw new Error(
            body.error ??
              "This matriculation number is already assigned in the institution registry.",
          );
        }
        identityReserved = true;
      }
      setNotice("Preparing the record for certification…");
      const secureDocument = await createSecureDocument(
        draftWithIdentity as Omit<
          AcademicRecord,
          "secureDocument" | "deliveries" | "transcriptHash"
        >,
      );
      const next: AcademicRecord = {
        ...draftWithIdentity,
        matriculationNumber,
        credentialId: id,
        transcriptHash: secureDocument.documentHash,
        secureDocument,
        deliveries: [],
        recordStatus: "awaiting-certification",
        certification: { status: "awaiting-certification" },
      };
      await transact(
        "createCredential",
        [id, draft.recipientAddress, secureDocument.documentHash],
        undefined,
        "Academic record registration",
        "registry",
      );
      onChainCreated = true;
      saveRecord(next);
      if (localMode && identityReserved) {
        await fetch("/api/academic-records", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            action: "commit",
            institutionId,
            matriculationNumber,
            credentialId: id,
          }),
        });
      }
      setRecords(loadRecords());
      selectCredential(id);
      setCredentialId(id);
      navigate("records");
      setNotice(
        "Record registered. Capture the institutional certification before routine delivery.",
      );
      await refresh();
    } catch (error) {
      if (localMode && identityReserved && !onChainCreated) {
        void fetch("/api/academic-records", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            action: "release",
            institutionId,
            matriculationNumber,
            credentialId: academicRecordCredentialId(
              institutionId,
              matriculationNumber,
            ),
          }),
        });
      }
      setNotice(`Record registration failed. ${errorText(error)}`);
    }
  };
  const certifyRecord = async (target: AcademicRecord) => {
    if (previewOnly()) return;
    try {
      if (target.recordStatus === "incomplete")
        throw new Error(
          "Complete the academic record and attach the missing result evidence before certification.",
        );
      if (!localMode)
        throw new Error(
          "The frozen public Vault does not expose imported-record certification. Its legacy HOD, Dean and Registrar flow remains unchanged.",
        );
      if (role !== "registry")
        throw new Error(
          "Select Registry staff before certifying an imported record.",
        );
      const pending = loadRequests().filter(
        (item) =>
          item.status === "action_required" &&
          !item.seeded &&
          item.matriculationNumber.toLowerCase() ===
            target.matriculationNumber.toLowerCase(),
      );
      if (pending.length) {
        setNotice("Preparing the durable delivery job before certification…");
        await Promise.all(
          pending.map((item) =>
            queueLocalDelivery(
              target,
              {
                institution: item.recipientInstitution,
                department: item.recipientDepartment,
                email: item.recipientEmail,
                reference:
                  item.applicationReference === "Not applicable"
                    ? ""
                    : item.applicationReference,
                referenceNotApplicable:
                  item.referenceNotApplicable ??
                  item.applicationReference === "Not applicable",
                country: item.destinationCountry ?? "Nigeria",
                destinationType: item.destinationType ?? "University",
                purpose: item.purpose ?? "Academic application",
                method: item.deliveryMethod,
              },
              item,
              true,
            ),
          ),
        );
      }
      const evidenceHash = keccak256(
        stringToHex(JSON.stringify(target.historicalEvidence ?? {})),
      ) as Hex;
      await transact(
        "certifyImportedCredential",
        [target.credentialId, evidenceHash],
        undefined,
        "Institutional record certification",
        "registry",
      );
      const next = {
        ...target,
        recordStatus: "certified" as const,
        certification: {
          status: "certified" as const,
          evidenceHash,
          certifiedBy: localDemoAddress("registry"),
          certifiedAt: new Date().toISOString(),
        },
      };
      saveRecord(next);
      setRecords(loadRecords());
      setNotice(
        "Existing academic record certified. The local worker will resume the paid request automatically.",
      );
      await refresh();
    } catch (error) {
      setNotice(`Certification failed. ${errorText(error)}`);
    }
  };
  const approve = async (roleName: string) => {
    if (previewOnly()) return;
    if (!credentialId) return;
    try {
      if (publicMode) {
        if (!address || !publicClient)
          throw new Error("Sign in with the institutional account first.");
        const expectedRole = roleName.startsWith("Head")
          ? 1
          : roleName.startsWith("Dean")
            ? 2
            : 3;
        const actualRole = await publicClient.readContract({
          address: configuredVault!,
          abi: vaultAbi,
          functionName: "roleOf",
          args: [address],
        });
        if (Number(actualRole) !== expectedRole)
          throw new Error(
            "This account is not authorized for the selected institutional role.",
          );
      }
      await transact(
        "approve",
        [credentialId],
        undefined,
        `${roleName} approval`,
      );
      setNotice(`${roleName} approval recorded for the academic record.`);
      await refresh();
    } catch (error) {
      setNotice(`${roleName} approval was rejected. ${errorText(error)}`);
    }
  };
  const revoke = async () => {
    if (previewOnly()) return;
    if (!credentialId) return;
    try {
      await transact(
        "revokeCredential",
        [credentialId],
        undefined,
        "Credential revocation",
        "registry",
      );
      if (record)
        saveRecord({
          ...record,
          recordStatus: "revoked",
          certification: { ...(record.certification ?? {}), status: "revoked" },
        });
      setRecords(loadRecords());
      setNotice("Record withdrawn. New transcript deliveries are blocked.");
      await refresh();
    } catch (error) {
      setNotice(`Withdrawal failed. ${errorText(error)}`);
    }
  };
  const correct = async (target: AcademicRecord, graduationYear: string) => {
    if (previewOnly()) return;
    try {
      if (!/^\d{4}$/.test(graduationYear))
        throw new Error("Graduation year must contain four digits.");
      const {
        credentialId: _credentialId,
        transcriptHash: _transcriptHash,
        secureDocument: _secureDocument,
        deliveries: _deliveries,
        certification: _certification,
        recordStatus: _recordStatus,
        ...draft
      } = target;
      const correctedDraft = { ...draft, graduationYear } as RecordDraft;
      const secureDocument = await createSecureDocument(
        correctedDraft as Omit<
          AcademicRecord,
          "secureDocument" | "deliveries" | "transcriptHash"
        >,
      );
      await transact(
        "correctCredential",
        [target.credentialId, secureDocument.documentHash],
        undefined,
        "Academic record correction",
        "registry",
      );
      const next: AcademicRecord = {
        ...target,
        graduationYear,
        transcriptHash: secureDocument.documentHash,
        secureDocument,
        // A correction creates a new version; prior deliveries remain part of
        // the accountable credential history and are not erased locally.
        deliveries: target.deliveries,
        recordStatus: "awaiting-certification",
        certification: { status: "awaiting-certification" },
      };
      saveRecord(next);
      setRecords(loadRecords());
      setNotice(
        "Correction recorded as a new version. Fresh certification is required before delivery.",
      );
      await refresh();
    } catch (error) {
      setNotice(`Correction failed. ${errorText(error)}`);
    }
  };

  const destinationHashFor = (destination: DeliveryDetails) =>
    keccak256(
      stringToHex(
        `${destination.institution.trim()}|${destination.department.trim()}|${destination.email.trim()}|${destination.country.trim()}|${destination.destinationType}|${destination.purpose.trim()}|${destination.reference.trim()}`,
      ),
    ) as Hex;
  const queueLocalDelivery = async (
    target: AcademicRecord,
    destination: DeliveryDetails,
    request: TranscriptRequest,
    versionAfterCertification = false,
  ) => {
    if (
      !localMode ||
      request.seeded ||
      localQueueInFlight.has(request.requestId.toLowerCase())
    )
      return;
    localQueueInFlight.add(request.requestId.toLowerCase());
    try {
      const chainClient = localDemoPublicClient();
      const details = (await chainClient.readContract({
        address: configuredVault!,
        abi: vaultAbi,
        functionName: "credentialDetails",
        args: [target.credentialId],
      })) as CredentialDetailsRead;
      const keyId = await getRecipientKeyId();
      const registeredKey = (await chainClient.readContract({
        address: configuredVault!,
        abi: vaultAbi,
        functionName: "recipientKeyId",
        args: [target.credentialId],
      })) as Hex;
      if (registeredKey.toLowerCase() === zeroHash)
        await transact(
          "registerRecipientKey",
          [target.credentialId, keyId],
          undefined,
          "Recipient identity registration",
          "graduate",
        );
      else if (registeredKey.toLowerCase() !== keyId.toLowerCase())
        throw new Error(
          "This record is bound to a different recipient browser key.",
        );
      const destinationHash = destinationHashFor(destination);
      const paidRequest = (await chainClient.readContract({
        address: configuredVault!,
        abi: vaultAbi,
        functionName: "paidRequests",
        args: [request.requestId],
      })) as readonly [string, Hex, bigint, boolean, boolean];
      if (
        paidRequest[3] &&
        !paidRequest[4] &&
        paidRequest[1].toLowerCase() !== destinationHash.toLowerCase()
      ) {
        await transact(
          "updatePaidRequestDestination",
          [request.requestId, destinationHash],
          undefined,
          "Destination correction",
          "graduate",
        );
      }
      const deliveryNonce = details[3] + 1n;
      const expectedVersion =
        details[2] + (versionAfterCertification ? 1n : 0n);
      const authorizationId = versionAfterCertification
        ? keccak256(
            encodeAbiParameters(
              [
                { type: "uint256" },
                { type: "address" },
                { type: "bytes32" },
                { type: "address" },
                { type: "bytes32" },
                { type: "bytes32" },
                { type: "uint64" },
                { type: "bytes32" },
                { type: "uint64" },
              ],
              [
                BigInt(deployment.chainId),
                configuredVault!,
                target.credentialId,
                details[1],
                destinationHash,
                details[0],
                expectedVersion,
                keyId,
                deliveryNonce,
              ],
            ),
          )
        : ((await chainClient.readContract({
            address: configuredVault!,
            abi: vaultAbi,
            functionName: "computeAuthorizationId",
            args: [target.credentialId, destinationHash, deliveryNonce],
          })) as Hex);
      const { recipientKeyId, envelope } = await createDeliveryEnvelope(
        target,
        {
          requestId: request.requestId,
          authorizationId,
          destination: destinationHash,
          recipientInstitution: destination.institution.trim(),
          recipientDepartment: destination.department.trim(),
          recipientEmail: destination.email.trim(),
          destinationCountry: destination.country.trim(),
          destinationType: destination.destinationType,
          purpose: destination.purpose.trim(),
          applicationReference: destination.reference.trim(),
          deliveryNonce: Number(deliveryNonce),
          transactionHash: zeroHash as Hex,
          transport: "local-test-transport",
        },
      );
      const response = await fetch("/api/transcript-requests", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "enqueue-delivery",
          job: {
            requestId: request.requestId,
            credentialId: target.credentialId,
            destination: destinationHash,
            expectedVersion: expectedVersion.toString(),
            keyId,
            authorizationId,
            deliveryNonce: Number(deliveryNonce),
            recipientKeyId,
            envelope: {
              ...envelope,
              reference: authorizationId,
              credentialId: target.credentialId,
              authorizationId,
              transcriptHash: target.transcriptHash,
              documentHash: target.secureDocument.documentHash,
            },
          },
        }),
      });
      if (!response.ok)
        throw new Error(
          ((await response.json().catch(() => ({}))) as { error?: string })
            .error ?? "The local delivery worker did not accept the request.",
        );
      updateRequest(request.requestId, {
        credentialId: target.credentialId,
        status: "processing_delivery",
        issue: undefined,
        issueDetail: undefined,
        lastError: undefined,
      });
      setRequests(loadRequests());
    } finally {
      localQueueInFlight.delete(request.requestId.toLowerCase());
    }
  };
  const sendDelivery = async (
    target: AcademicRecord,
    destination: DeliveryDetails,
    request?: TranscriptRequest,
    signerRole: LocalDemoRole = role,
  ) => {
    if (!target.secureDocument.encryptedPayload)
      throw new Error("This record has no transcript available for delivery.");
    if (!publicMode && signerRole !== "graduate")
      throw new Error(
        "Delivery processing requires the local Graduate identity.",
      );
    if (publicMode && (!address || !publicClient))
      throw new Error("Sign in with the graduate account first.");
    const chainClient = publicMode ? publicClient! : localDemoPublicClient();
    const details = (await chainClient.readContract({
      address: configuredVault!,
      abi: vaultAbi,
      functionName: "credentialDetails",
      args: [target.credentialId],
    })) as CredentialDetailsRead;
    if (publicMode && details[1].toLowerCase() !== address!.toLowerCase())
      throw new Error("This account is not the recorded graduate recipient.");
    const expectedVersion = details[2];
    const keyId = await getRecipientKeyId();
    const registeredKey = (await chainClient.readContract({
      address: configuredVault!,
      abi: vaultAbi,
      functionName: "recipientKeyId",
      args: [target.credentialId],
    })) as Hex;
    if (registeredKey.toLowerCase() === zeroHash)
      await transact(
        "registerRecipientKey",
        [target.credentialId, keyId],
        undefined,
        "Recipient identity registration",
        signerRole,
      );
    else if (registeredKey.toLowerCase() !== keyId.toLowerCase())
      throw new Error(
        "This record is bound to a different recipient browser key.",
      );
    const destinationHash = destinationHashFor(destination);
    let hash: Hex;
    let receipt;
    if (localMode && request) {
      const result = await transact(
        "requestDeliveryForPaidRequest",
        [
          request.requestId,
          target.credentialId,
          destinationHash,
          expectedVersion,
          keyId,
        ],
        undefined,
        "Transcript delivery",
        signerRole,
      );
      hash = result.hash;
      receipt = result.receipt;
    } else {
      const result = await transact(
        "requestDelivery",
        [target.credentialId, destinationHash, expectedVersion, keyId],
        fee,
        "Transcript delivery",
        signerRole,
      );
      hash = result.hash;
      receipt = result.receipt;
    }
    const logs = parseEventLogs({
      abi: vaultAbi,
      logs: receipt.logs as never[],
    });
    const event = logs.find((log) => log.eventName === "DeliveryAuthorized") as
      | { args?: { authorizationId?: Hex; deliveryNonce?: bigint } }
      | undefined;
    const authorizationId = event?.args?.authorizationId;
    if (!authorizationId)
      throw new Error("No delivery authorization was emitted.");
    const deliveryNonce = Number(event?.args?.deliveryNonce ?? 0n);
    const { recipientKeyId, envelope } = await createDeliveryEnvelope(target, {
      requestId: request?.requestId,
      authorizationId,
      destination: destinationHash,
      recipientInstitution: destination.institution.trim(),
      recipientDepartment: destination.department.trim(),
      recipientEmail: destination.email.trim(),
      destinationCountry: destination.country.trim(),
      destinationType: destination.destinationType,
      purpose: destination.purpose.trim(),
      applicationReference: destination.reference.trim(),
      deliveryNonce,
      transactionHash: hash,
      transport: "local-test-transport",
    });
    let response: Response | undefined;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      response = await fetch("/api/relay", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          reference: authorizationId,
          payload: {
            ...envelope,
            reference: authorizationId,
            credentialId: target.credentialId,
            authorizationId,
            transcriptHash: target.transcriptHash,
            documentHash: target.secureDocument.documentHash,
          },
        }),
      });
      if (response.ok) break;
      await new Promise((resolve) => setTimeout(resolve, 150 * (attempt + 1)));
    }
    if (!response?.ok)
      throw new Error(
        "The transcript could not be prepared for delivery after three attempts.",
      );
    const delivery: DeliveryRecord = {
      requestId: request?.requestId,
      authorizationId,
      destination: destinationHash,
      recipientInstitution: destination.institution.trim(),
      recipientDepartment: destination.department.trim(),
      recipientEmail: destination.email.trim(),
      destinationCountry: destination.country.trim(),
      destinationType: destination.destinationType,
      purpose: destination.purpose.trim(),
      applicationReference: destination.reference.trim(),
      deliveryNonce,
      transactionHash: hash,
      relayStatus: "accepted",
      transport: "local-test-transport",
      dispatchStatus: "accepted",
      notificationStatus: "local-test-preview",
      operationType: request
        ? "paid_request_delivery_authorization"
        : "delivery_authorization",
      officialTapeOutProcessor: deployment.officialTapeOutProcessor,
      officialTapeOutCircuitId: deployment.officialTapeOutCircuitId.toString(),
      accessStatus: "available",
      recipientKeyId,
      createdAt: new Date().toISOString(),
    };
    saveRecord({ ...target, deliveries: [...target.deliveries, delivery] });
    setRecords(loadRecords());
    if (request) {
      updateRequest(request.requestId, {
        credentialId: target.credentialId,
        status: "delivered",
        paymentStatus: "confirmed",
        displayAmountNgn: TRANSCRIPT_FEE_NGN,
        settlement: localMode ? "local-test" : "blockchain-test-ngn-pending",
        deliveryStage: "notification_dispatched",
        authorizationId,
        deliveryTransactionHash: hash,
        issue: undefined,
        issueDetail: undefined,
        lastError: undefined,
      });
      setRequests(loadRequests());
    }
    setNotice(
      "Paid request accepted, transcript prepared and marked ready for delivery.",
    );
    void refresh();
    return delivery;
  };
  const registerLocalPaidRequest = async (
    request: TranscriptRequest,
    destination: DeliveryDetails,
  ) => {
    if (!localMode) return request;
    const destinationHash = destinationHashFor(destination);
    const existing = (await localDemoPublicClient().readContract({
      address: configuredVault!,
      abi: vaultAbi,
      functionName: "paidRequests",
      args: [request.requestId],
    })) as readonly [string, Hex, bigint, boolean, boolean];
    if (existing[3]) return request;
    const payment = await transact(
      "registerPaidRequest",
      [request.requestId, destinationHash],
      fee,
      "Paid transcript request",
      "graduate",
    );
    return (
      updateRequest(request.requestId, {
        paymentStatus: "local_test_confirmed",
        paymentTransactionHash: payment.hash,
        paymentConfirmedAt: new Date().toISOString(),
        onChainRequestId: request.requestId,
        status: "processing",
        settlement: "local-test",
        deliveryStage: "payment_confirmed",
        lastError: undefined,
      }) ?? request
    );
  };
  const resumeRequestsForRecord = async (target: AcademicRecord) => {
    const pending = loadRequests().filter(
      (item) =>
        item.status === "action_required" &&
        !item.seeded &&
        item.matriculationNumber.toLowerCase() ===
          target.matriculationNumber.toLowerCase(),
    );
    for (const item of pending) {
      try {
        await queueLocalDelivery(
          target,
          {
            institution: item.recipientInstitution,
            department: item.recipientDepartment,
            email: item.recipientEmail,
            reference:
              item.applicationReference === "Not applicable"
                ? ""
                : item.applicationReference,
            referenceNotApplicable:
              item.referenceNotApplicable ??
              item.applicationReference === "Not applicable",
            country: item.destinationCountry ?? "Nigeria",
            destinationType: item.destinationType ?? "University",
            purpose: item.purpose ?? "Academic application",
            method: item.deliveryMethod,
          },
          item,
        );
      } catch (error) {
        updateRequest(item.requestId, {
          status: "action_required",
          issue: "unresolved_delivery_failure",
          issueDetail: errorText(error),
          lastError: errorText(error),
          retryCount: item.retryCount + 1,
        });
      }
    }
    setRequests(loadRequests());
  };
  const submitRequest = async (
    student: {
      studentName: string;
      matriculationNumber: string;
      programme: string;
      graduationYear: string;
    },
    destination: DeliveryDetails,
  ) => {
    if (submissionPreview) throw new Error("This public tour is read-only. Run the local demonstration to request delivery.");
    const input: TranscriptRequestInput = {
      studentName: student.studentName,
      matriculationNumber: student.matriculationNumber,
      programme: student.programme,
      graduationYear: student.graduationYear,
      destinationInstitution: destination.institution,
      destinationDepartment: destination.department,
      destinationType: destination.destinationType,
      destinationCountry: destination.country,
      recipientEmail: destination.email,
      purpose: destination.purpose,
      applicationReference: destination.reference,
      referenceNotApplicable: destination.referenceNotApplicable,
    };
    const validationErrors = validateTranscriptRequest(input);
    if (Object.keys(validationErrors).length)
      throw new Error(Object.values(validationErrors).join(" "));
    const validationResponse = await fetch("/api/transcript-requests", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    });
    const validationBody = (await validationResponse
      .json()
      .catch(() => ({}))) as { errors?: Record<string, string> };
    if (!validationResponse.ok)
      throw new Error(
        Object.values(validationBody.errors ?? {}).join(" ") ||
          "The request could not be validated.",
      );
    const candidate = lookupRecord(student);
    const operationKey = keccak256(
      stringToHex(
        `transcripta-request-v2|${student.studentName.trim().toLowerCase()}|${student.matriculationNumber.trim().toLowerCase()}|${student.programme.trim().toLowerCase()}|${student.graduationYear}|${destination.institution.trim().toLowerCase()}|${destination.department.trim().toLowerCase()}|${destination.email.trim().toLowerCase()}|${destination.country.trim().toLowerCase()}|${destination.destinationType}|${destination.purpose.trim().toLowerCase()}|${destination.reference.trim().toLowerCase()}`,
      ),
    ) as Hex;
    const existing = loadRequests().find(
      (item) =>
        item.operationKey?.toLowerCase() === operationKey.toLowerCase() &&
        item.status !== "delivered",
    );
    if (existing) {
      setNotice(
        "This request is already being processed. The existing payment and request reference were preserved.",
      );
      return existing;
    }
    const requestId = keccak256(
      stringToHex(`transcripta-request-${crypto.randomUUID()}`),
    ) as Hex;
    const liveRequestNumber =
      loadRequests().filter((item) => !item.seeded).length + 392;
    const base: TranscriptRequest = {
      requestId,
      institutionReference: `CFU/TR/${new Date().getFullYear()}/${String(liveRequestNumber).padStart(4, "0")}`,
      onChainRequestId: requestId,
      operationKey,
      credentialId: candidate?.credentialId,
      studentName: student.studentName.trim(),
      matriculationNumber: student.matriculationNumber.trim(),
      programme: student.programme.trim(),
      graduationYear: student.graduationYear.trim(),
      recipientInstitution: destination.institution.trim(),
      recipientDepartment: destination.department.trim(),
      recipientEmail: destination.email.trim(),
      destinationType: destination.destinationType,
      destinationCountry: destination.country.trim(),
      purpose: destination.purpose.trim(),
      applicationReference: destination.referenceNotApplicable
        ? "Not applicable"
        : destination.reference.trim(),
      referenceNotApplicable: destination.referenceNotApplicable,
      deliveryMethod: localMode ? "local-test-transport" : "secure-link",
      status: "processing",
      paymentStatus: "unpaid",
      paymentAmountWei: fee.toString(),
      displayAmountNgn: TRANSCRIPT_FEE_NGN,
      settlement: localMode ? "local-test" : "blockchain-test-ngn-pending",
      retryCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    if (!localMode && (!candidate || !eligible))
      throw new Error(
        "This public deployment can only accept payment for a certified, available record.",
      );
    saveRequest(base);
    setRequests(loadRequests());
    let paid = base;
    try {
      paid = await registerLocalPaidRequest(base, destination);
      setRequests(loadRequests());
    } catch (error) {
      updateRequest(requestId, {
        status: "action_required",
        lastError: errorText(error),
        issueDetail: `Payment confirmation failed: ${errorText(error)}`,
      });
      setRequests(loadRequests());
      throw new Error(`Payment could not be confirmed. ${errorText(error)}`);
    }
    if (!candidate) {
      const next = updateRequest(requestId, {
        status: "action_required",
        paymentStatus: localMode ? "local_test_confirmed" : "unpaid",
        settlement: localMode ? "local-test" : base.settlement,
        issue: "academic_record_not_found",
        issueDetail: "Locate and register the graduate's academic record.",
      });
      setRequests(loadRequests());
      setNotice(
        "Payment confirmed. The request is in Requires attention while the Registry locates the record.",
      );
      return next!;
    }
    if (!candidate.secureDocument.encryptedPayload) {
      const next = updateRequest(requestId, {
        status: "action_required",
        paymentStatus: localMode ? "local_test_confirmed" : "unpaid",
        issue: "academic_record_incomplete",
        issueDetail:
          "Payment is confirmed, but no transcript is available for release.",
      });
      setRequests(loadRequests());
      setNotice(
        "Payment confirmed. The request is in Requires attention while the record package is completed.",
      );
      return next!;
    }
    const candidateEligible =
      candidate.recordStatus !== "revoked" &&
      (candidate.certification?.status === "certified" ||
        candidate.recordStatus === "certified" ||
        (candidate.credentialId.toLowerCase() === credentialId?.toLowerCase() &&
          eligible));
    if (!candidateEligible) {
      const next = updateRequest(requestId, {
        status: "action_required",
        paymentStatus: localMode ? "local_test_confirmed" : "unpaid",
        issue: "academic_record_awaiting_certification",
        issueDetail:
          "Payment is confirmed, but the matching academic record is not currently certified for release.",
      });
      setRequests(loadRequests());
      setNotice(
        "Payment confirmed. The request is waiting for institutional certification.",
      );
      return next!;
    }
    const processing = updateRequest(requestId, {
      status: "processing_delivery",
      paymentStatus: localMode ? "local_test_confirmed" : "unpaid",
      credentialId: candidate.credentialId,
    })!;
    try {
      if (localMode) await queueLocalDelivery(candidate, destination, paid);
      else await sendDelivery(candidate, destination, paid, "graduate");
      return (
        loadRequests().find((item) => item.requestId === requestId) ??
        processing
      );
    } catch (error) {
      updateRequest(requestId, {
        status: "action_required",
        issue: "unresolved_delivery_failure",
        issueDetail: `${errorText(error)} The confirmed paid request remains preserved for retry.`,
        lastError: errorText(error),
        retryCount: 1,
      });
      setRequests(loadRequests());
      throw new Error(
        `${errorText(error)} The confirmed paid request is preserved for retry.`,
      );
    }
  };
  const openIssueRecords = (
    request: TranscriptRequest,
    action: "search" | "complete" | "certify" | "correct",
  ) => {
    const labels = {
      search: "Search or register the matching academic record.",
      complete: "Complete the academic record before delivery can resume.",
      certify:
        "Review and certify the matching academic record before delivery can resume.",
      correct:
        "Review and correct the academic record before delivery can resume.",
    };
    setRecordPrefill(
      action === "search"
        ? {
            studentName: request.studentName,
            matriculationNumber: request.matriculationNumber,
            programme: request.programme,
            graduationYear: request.graduationYear,
          }
        : undefined,
    );
    setNotice(`${labels[action]} The paid request remains preserved.`);
    navigate("records", undefined, request.matriculationNumber);
  };
  const retryDelivery = async (request: TranscriptRequest) => {
    if (previewOnly()) return;
    if (request.seeded) {
      setNotice(
        "This exception is demonstration history only. No local delivery can be recreated from it.",
      );
      return;
    }
    const candidate = lookupRecord(request);
    if (!candidate) {
      setNotice(
        "Register the matching academic record first; the original paid request remains preserved.",
      );
      return;
    }
    const candidateEligible =
      candidate.certification?.status === "certified" ||
      candidate.recordStatus === "certified";
    if (!candidateEligible || candidate.recordStatus === "revoked") {
      setNotice(
        "The matching record is not currently certified and available. The paid request remains preserved.",
      );
      return;
    }
    await resumeRequestsForRecord(candidate);
  };
  const updateDestinationAndResume = async (
    request: TranscriptRequest,
    destination: DeliveryDetails,
  ) => {
    if (previewOnly()) return;
    const input: TranscriptRequestInput = {
      studentName: request.studentName,
      matriculationNumber: request.matriculationNumber,
      programme: request.programme,
      graduationYear: request.graduationYear,
      destinationInstitution: destination.institution,
      destinationDepartment: destination.department,
      destinationType: destination.destinationType,
      destinationCountry: destination.country,
      recipientEmail: destination.email,
      purpose: destination.purpose,
      applicationReference: destination.reference,
      referenceNotApplicable: destination.referenceNotApplicable,
    };
    const errors = validateTranscriptRequest(input);
    if (Object.keys(errors).length) {
      setNotice(Object.values(errors).join(" "));
      return;
    }
    updateRequest(request.requestId, {
      recipientInstitution: destination.institution.trim(),
      recipientDepartment: destination.department.trim(),
      recipientEmail: destination.email.trim(),
      destinationCountry: destination.country.trim(),
      destinationType: destination.destinationType,
      purpose: destination.purpose.trim(),
      applicationReference: destination.referenceNotApplicable
        ? "Not applicable"
        : destination.reference.trim(),
      referenceNotApplicable: destination.referenceNotApplicable,
      issueDetail: request.seeded
        ? "Destination updated in seeded history; no live delivery was run."
        : "Destination corrected; the original paid request is ready to resume.",
    });
    setRequests(loadRequests());
    if (request.seeded) {
      setNotice(
        "Destination details updated in seeded history. A live local delivery was not created from seeded data.",
      );
      return;
    }
    const candidate = lookupRecord(request);
    if (!candidate) {
      setNotice(
        "Destination updated. Register the matching academic record before delivery can resume.",
      );
      return;
    }
    const candidateEligible =
      (candidate.certification?.status === "certified" ||
        candidate.recordStatus === "certified" ||
        (candidate.credentialId.toLowerCase() === credentialId?.toLowerCase() &&
          eligible)) &&
      candidate.recordStatus !== "revoked";
    if (!candidateEligible) {
      setNotice(
        "Destination updated. The record must be certified before the original paid request can resume.",
      );
      return;
    }
    await resumeRequestsForRecord(candidate);
  };
  const reportDestinationIssue = (request: TranscriptRequest) => {
    if (previewOnly()) return;
    updateRequest(request.requestId, {
      status: "action_required",
      issue: "destination_correction_requested",
      issueDetail:
        "The graduate requested a destination correction. Verify the replacement destination before retrying.",
    });
    setRequests(loadRequests());
    setNotice(
      "Destination correction recorded. The prior request and payment history remain unchanged.",
    );
  };
  const syncLocalOrchestration = async (request: TranscriptRequest) => {
    if (!localMode || request.seeded) return;
    const response = await fetch(
      `/api/transcript-requests?requestId=${request.requestId}`,
      { cache: "no-store" },
    );
    if (!response.ok) return;
    const body = (await response.json().catch(() => ({}))) as {
      found?: boolean;
      job?: {
        status?: string;
        lastError?: string;
        delivery?: {
          authorizationId?: Hex;
          transactionHash?: Hex;
          deliveryNonce?: number;
          recipientKeyId?: Hex;
          blockNumber?: string;
          gasUsed?: string;
          officialTapeOutProcessor?: string;
          officialTapeOutCircuitId?: string;
        };
      };
    };
    if (!body.found || !body.job) return;
    if (
      body.job.status === "delivered" &&
      body.job.delivery?.authorizationId &&
      body.job.delivery.transactionHash
    ) {
      const delivery = body.job.delivery;
      const target = loadRecords().find(
        (item) =>
          item.credentialId.toLowerCase() ===
          request.credentialId?.toLowerCase(),
      );
      if (
        target &&
        !target.deliveries.some(
          (item) =>
            item.authorizationId.toLowerCase() ===
            delivery.authorizationId!.toLowerCase(),
        )
      ) {
        saveRecord({
          ...target,
          deliveries: [
            ...target.deliveries,
            {
              requestId: request.requestId,
              authorizationId: delivery.authorizationId as Hex,
              destination: destinationHashFor({
                institution: request.recipientInstitution,
                department: request.recipientDepartment,
                email: request.recipientEmail,
                reference:
                  request.applicationReference === "Not applicable"
                    ? ""
                    : request.applicationReference,
                referenceNotApplicable:
                  request.referenceNotApplicable ??
                  request.applicationReference === "Not applicable",
                country: request.destinationCountry ?? "Nigeria",
                destinationType: request.destinationType ?? "University",
                purpose: request.purpose ?? "Academic application",
                method: request.deliveryMethod,
              }),
              recipientKeyId: (delivery.recipientKeyId ?? zeroHash) as Hex,
              recipientInstitution: request.recipientInstitution,
              recipientDepartment: request.recipientDepartment,
              recipientEmail: request.recipientEmail,
              destinationCountry: request.destinationCountry,
              destinationType: request.destinationType,
              purpose: request.purpose,
              applicationReference: request.applicationReference,
              deliveryNonce: delivery.deliveryNonce ?? 0,
              transactionHash: delivery.transactionHash as Hex,
              relayStatus: "accepted",
              transport: "local-test-transport",
              dispatchStatus: "accepted",
              notificationStatus: "local-test-preview",
              operationType: "paid_request_delivery_authorization",
              officialTapeOutProcessor: delivery.officialTapeOutProcessor,
              officialTapeOutCircuitId: delivery.officialTapeOutCircuitId,
              gasUsed: delivery.gasUsed,
              blockNumber: delivery.blockNumber,
              accessStatus: "available",
              createdAt: new Date().toISOString(),
            },
          ],
        });
      }
      updateRequest(request.requestId, {
        status: "delivered",
        deliveryStage: "notification_dispatched",
        credentialId: request.credentialId,
        authorizationId: delivery.authorizationId as Hex,
        deliveryTransactionHash: delivery.transactionHash,
        issue: undefined,
        issueDetail: undefined,
        lastError: undefined,
      });
    } else if (body.job.status === "failed") {
      updateRequest(request.requestId, {
        status: "action_required",
        issue: "unresolved_delivery_failure",
        issueDetail:
          body.job.lastError ??
          "The delivery service could not complete the transcript dispatch.",
        lastError: body.job.lastError,
      });
    } else if (
      body.job.status === "queued" ||
      body.job.status === "processing_delivery"
    ) {
      updateRequest(request.requestId, {
        status: "processing_delivery",
        issue: undefined,
        issueDetail: undefined,
        lastError: body.job.lastError,
      });
    }
  };
  useEffect(() => {
    if (!localMode) return;
    let stopped = false;
    const poll = async () => {
      const current = loadRequests().filter(
        (item) =>
          !item.seeded &&
          item.paymentStatus === "local_test_confirmed" &&
          item.status !== "delivered",
      );
      await Promise.all(
        current.map((item) =>
          syncLocalOrchestration(item).catch(() => undefined),
        ),
      );
      if (!stopped) setRequests(loadRequests());
    };
    void poll();
    const timer = window.setInterval(() => void poll(), 1000);
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [localMode]);
  useEffect(() => {
    if (!localMode) return;
    const recover = async () => {
      const liveRecords = loadRecords();
      const pending = loadRequests().filter(
        (item) =>
          !item.seeded &&
          item.paymentStatus === "local_test_confirmed" &&
          item.status !== "delivered",
      );
      for (const request of pending) {
        const identityMatches = recordsWithIdentity(
          liveRecords,
          DEMO_INSTITUTION_ID,
          request.matriculationNumber,
        );
        if (identityMatches.length > 1) {
          updateRequest(request.requestId, {
            status: "action_required",
            issue: "academic_record_discrepancy",
            issueDetail:
              "Multiple local academic records share this institution and matriculation identity. Registry reconciliation is required before delivery can resume.",
          });
          continue;
        }
        const target = identityMatches[0];
        if (
          target &&
          target.studentName.trim().toLowerCase() !==
            request.studentName.trim().toLowerCase()
        ) {
          updateRequest(request.requestId, {
            status: "action_required",
            issue: "academic_record_discrepancy",
            issueDetail: `The matriculation number is assigned to ${target.studentName}, not ${request.studentName}. Registry reconciliation is required before delivery can resume.`,
          });
          continue;
        }
        if (
          !target ||
          target.recordStatus === "revoked" ||
          !(
            target.recordStatus === "certified" ||
            target.certification?.status === "certified"
          ) ||
          !target.secureDocument.encryptedPayload
        )
          continue;
        await queueLocalDelivery(
          target,
          {
            institution: request.recipientInstitution,
            department: request.recipientDepartment,
            email: request.recipientEmail,
            reference:
              request.applicationReference === "Not applicable"
                ? ""
                : request.applicationReference,
            referenceNotApplicable:
              request.referenceNotApplicable ??
              request.applicationReference === "Not applicable",
            country: request.destinationCountry ?? "Nigeria",
            destinationType: request.destinationType ?? "University",
            purpose: request.purpose ?? "Academic application",
            method: request.deliveryMethod,
          },
          request,
        ).catch(() => undefined);
      }
    };
    void recover();
  }, [localMode]);

  const nav = workspace === "institution" ? institutionNav : graduateNav;
  const graduateRequests = useMemo(
    () =>
      requests.filter(
        (item) =>
          (graduateMatriculation
            ? item.matriculationNumber.toLowerCase() ===
              graduateMatriculation.toLowerCase()
            : !item.seeded ||
              item.matriculationNumber === DEMO_GRADUATE_MATRICULATION) &&
          (!requestFocusId ||
            item.requestId.toLowerCase() === requestFocusId.toLowerCase()),
      ),
    [graduateMatriculation, requestFocusId, requests],
  );
  const institutionRequests = presentationReplayRequest
    ? [
        ...requests.filter(
          (item) =>
            item.requestId.toLowerCase() !==
            presentationReplayRequest.requestId.toLowerCase(),
        ),
        presentationReplayRequest,
      ]
    : requests;
  const page = sectionLoading ? (
    <SectionSkeleton />
  ) : workspace === "institution" ? (
    <InstitutionWorkspace
      records={allKnownRecords}
      requests={institutionRequests}
      record={record}
      state={state}
      version={version}
      eligible={eligible}
      certified={certified}
      revoked={revoked}
      deliveryCount={deliveryCount}
      fee={fee}
      busy={busy}
      section={section}
      attentionIssue={attentionIssue}
      attentionRequestId={attentionRequestId}
      requestFocusId={requestFocusId}
      presentationReplayRequest={presentationReplayRequest}
      recordSearch={recordSearch}
      recordPrefill={recordPrefill}
      navigate={navigate}
      onIssue={issue}
      onSelect={(id) => {
        selectCredential(id);
        setCredentialId(id);
        setNotice("Academic record selected.");
      }}
      onCertify={certifyRecord}
      onApprove={approve}
      onRevoke={revoke}
      onCorrect={correct}
      onOpenIssueRecords={openIssueRecords}
      onRetryDelivery={retryDelivery}
      onUpdateDestination={updateDestinationAndResume}
    />
  ) : (
    <GraduateWorkspace
      record={graduateRecord}
      records={graduateRecords}
      requests={graduateRequests}
      eligible={
        submissionPreview
          ? graduateRecord?.recordStatus === "certified"
          : eligible && graduateRecord?.credentialId.toLowerCase() === credentialId?.toLowerCase()
      }
      revoked={revoked}
      fee={fee}
      busy={busy}
      section={section}
      navigate={navigate}
      onSubmit={submitRequest}
      onReportIssue={reportDestinationIssue}
      focusRequest={
        requestFocusId
          ? requests.find(
              (item) =>
                item.requestId.toLowerCase() === requestFocusId.toLowerCase(),
            )
          : undefined
      }
      initialStep={Number(new URLSearchParams(typeof window === "undefined" ? "" : window.location.search).get("requestStep") ?? "1")}
    />
  );
  const publicWalletPanel = publicMode && !submissionPreview ? (
    <div className="demo-role-box">
      <span className="sidebar-label">Account access</span>
      {isConnected && address ? (
        <>
          <small>
            {connectedChainId === deployment.chainId
              ? `${workspace === "institution" ? "Institution" : "Graduate"} account connected`
              : "Sign in on the required network"}
          </small>
          <button
            className="button button-secondary button-small"
            onClick={() => disconnect()}
          >
            Disconnect
          </button>
        </>
      ) : (
        <button
          className="button button-primary button-small"
          disabled={connecting || connectors.length === 0}
          onClick={connectWallet}
        >
          {connecting ? "Signing in…" : "Sign in"}
        </button>
      )}
      {connectError && (
        <small className="inline-error">{errorText(connectError)}</small>
      )}
    </div>
  ) : null;
  return (
    <div className="product-shell">
      <aside className={`product-sidebar ${mobileOpen ? "open" : ""}`}>
        <div className="sidebar-top">
          <Link className="brand-lockup" href="/">
            <span className="brand-symbol">
              <ShieldCheck size={18} aria-hidden="true" />
            </span>
            Transcripta
          </Link>
          <button
            className="icon-button sidebar-close"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
          >
            <X size={19} aria-hidden="true" />
          </button>
        </div>
        {demoEnvironment && (
          <div className="workspace-switcher">
            <span className="sidebar-label">Workspace</span>
            <WorkspaceButton
              active={workspace === "institution"}
              icon={<Building2 size={15} aria-hidden="true" />}
              title="Cedarfield University"
              subtitle="Institution portal"
              onClick={() =>
                navigate("overview", undefined, undefined, "institution")
              }
            />
            <WorkspaceButton
              active={workspace === "graduate"}
              icon={<GraduationCap size={15} aria-hidden="true" />}
              title="Graduate account"
              subtitle="Transcript portal"
              onClick={() =>
                navigate("overview", undefined, undefined, "graduate")
              }
            />
          </div>
        )}
        {demoEnvironment && localMode && (
          <div className="demo-role-box">
            <label className="sidebar-label" htmlFor="demo-role">
              Local demo identity
            </label>
            <select
              id="demo-role"
              className="role-select"
              value={role}
              onChange={(event) => setRole(event.target.value as LocalDemoRole)}
            >
              {localDemoRoles.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
            <small>
              {localDemoRoles.find((item) => item.id === role)?.description} ·{" "}
              {shortAddress(localDemoAddress(role))}
            </small>
          </div>
        )}
        {publicWalletPanel}
        <nav className="sidebar-nav" aria-label="Workspace navigation">
          <span className="sidebar-label">
            {workspace === "institution"
              ? "University workspace"
              : "My account"}
          </span>
          {nav.map((item) => (
            <button
              disabled={sectionLoading}
              key={item.id}
              className={section === item.id ? "active" : ""}
              onClick={() => navigate(item.id)}
            >
              <item.icon size={17} aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          {demoEnvironment && (
            <Link className="sidebar-help" href="/developers">
              <HelpCircle size={16} aria-hidden="true" />
              About this demonstration
            </Link>
          )}
          <div className="demo-sidebar-note">
            <span className="status-dot green" />{" "}
              {submissionPreview ? "Public product tour" : publicMode ? "Live service" : "Demonstration environment"}
            <br />
            <small>Fictional records only</small>
          </div>
          <div className="sidebar-account">
            <span className="account-avatar">
              {publicMode
                ? (address?.[2] ?? "W").toUpperCase()
                : role[0].toUpperCase()}
            </span>
            <span>
              <strong>
                {publicMode
                  ? address
                    ? shortAddress(address)
                    : submissionPreview ? "Guest explorer" : "Sign-in required"
                  : demoEnvironment
                    ? localDemoRoles.find((item) => item.id === role)?.label
                    : workspace === "graduate"
                      ? "Graduate account"
                      : "Institution staff"}
              </strong>
              <small>
                {publicMode
                  ? submissionPreview ? "Fictional records" : "Signed-in account"
                  : demoEnvironment
                    ? "Demonstration role"
                    : "Restricted portal access"}
              </small>
            </span>
          </div>
        </div>
      </aside>
      <main className="product-main">
        <header className="product-topbar">
          <button
            className="icon-button mobile-menu"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation"
          >
            <Menu size={21} aria-hidden="true" />
          </button>
          <div className="breadcrumbs">
            <Link href="/">Transcripta</Link>
            <ChevronRight size={14} aria-hidden="true" />
            <span>
              {workspace === "institution"
                ? "Institution portal"
                : "Graduate portal"}
            </span>
            <ChevronRight size={14} aria-hidden="true" />
            <strong>
              {nav.find((item) => item.id === section)?.label ?? "Overview"}
            </strong>
          </div>
          <span className="demo-chip">
            <span className="status-dot green" />
            {submissionPreview ? "Fictional product tour" : publicMode ? "Production service" : "Local demonstration"}
          </span>
        </header>
        <div className="product-content">
          {notice && (
            <div
              className={`product-alert ${notice.toLowerCase().includes("failed") || notice.toLowerCase().includes("rejected") ? "warning" : ""}`}
              role="status"
            >
              <CircleCheck size={17} aria-hidden="true" />
              <span>{notice}</span>
              {txEvidence && explorerTransactionUrl(txEvidence.hash) && (
                <a
                  className="text-link"
                  href={explorerTransactionUrl(txEvidence.hash)}
                  target="_blank"
                  rel="noreferrer"
                >
                  View confirmation
                </a>
              )}
              <button
                className="alert-close"
                onClick={() => setNotice("")}
                aria-label="Dismiss message"
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>
          )}
          {historyError && section === "records" && (
            <div className="product-alert warning" role="alert">
              <CircleAlert size={17} aria-hidden="true" />
              <span>
                Credential history could not be loaded. {historyError}
              </span>
              <button
                className="button button-secondary button-small"
                onClick={() => {
                  setHistoryError("");
                  setSectionLoading(true);
                  setSection("records");
                }}
              >
                Retry
              </button>
            </div>
          )}
          {publicMode && !submissionPreview && !publicDeploymentReady && (
            <div className="product-alert warning" role="status">
              <CircleAlert size={17} aria-hidden="true" />
              <span>
                Public transcript delivery is available only through the
                reviewed service configuration.
              </span>
            </div>
          )}
          {page}
          {credentialId && history.length > 0 && section === "records" && (
            <HistoryPanel history={history} />
          )}
        </div>
      </main>
    </div>
  );
}

function WorkspaceButton({
  active,
  icon,
  title,
  subtitle,
  onClick,
}: {
  active: boolean;
  icon: ReactNode;
  title: string;
  subtitle: string;
  onClick: () => void;
}) {
  return (
    <button
      className={active ? "workspace-choice active" : "workspace-choice"}
      onClick={onClick}
    >
      <span className="workspace-avatar institution">{icon}</span>
      <span>
        <strong>{title}</strong>
        <small>{subtitle}</small>
      </span>
      <ChevronRight size={15} aria-hidden="true" />
    </button>
  );
}
function Heading({
  title,
  copy,
  action,
  eyebrow = "Transcripta workspace",
}: {
  title: string;
  copy: string;
  action?: ReactNode;
  eyebrow?: string;
}) {
  return (
    <div className="page-heading">
      <div>
        <span className="section-label">{eyebrow}</span>
        <h1>{title}</h1>
        <p>{copy}</p>
      </div>
      {action}
    </div>
  );
}
function CardTitle({
  title,
  eyebrow,
  action,
}: {
  title: string;
  eyebrow?: string;
  action?: ReactNode;
}) {
  return (
    <div className="card-title">
      <div>
        {eyebrow && <span className="section-label">{eyebrow}</span>}
        <h2>{title}</h2>
      </div>
      {action}
    </div>
  );
}
function Badge({
  children,
  good = false,
  warning = false,
}: {
  children: ReactNode;
  good?: boolean;
  warning?: boolean;
}) {
  return (
    <span
      className={`status-badge ${good ? "success" : warning ? "warning" : "neutral"}`}
    >
      <span className="status-dot" />
      {children}
    </span>
  );
}
function Metric({
  value,
  label,
  note,
  icon,
}: {
  value: string;
  label: string;
  note: string;
  icon: ReactNode;
}) {
  return (
    <section className="metric-card">
      <span className="metric-icon">{icon}</span>
      <span className="metric-label">{label}</span>
      <strong className={value.length > 14 ? "compact" : ""}>{value}</strong>
      <small>{note}</small>
    </section>
  );
}
function Empty({
  title,
  copy,
  action,
}: {
  title: string;
  copy: string;
  action?: ReactNode;
}) {
  return (
    <section className="content-card empty-state large">
      <CircleAlert size={25} aria-hidden="true" />
      <strong>{title}</strong>
      <p>{copy}</p>
      {action}
    </section>
  );
}
function SectionSkeleton() {
  return (
    <section
      className="section-skeleton"
      aria-live="polite"
      aria-label="Loading section"
    >
      <span className="skeleton-line wide" />
      <span className="skeleton-line medium" />
      <div className="skeleton-grid">
        {Array.from({ length: 4 }, (_, index) => (
          <span className="skeleton-card" key={index} />
        ))}
      </div>
      <span className="skeleton-table" />
    </section>
  );
}
function Pagination({
  page,
  pageSize,
  total,
  onPage,
  onPageSize,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPage: (page: number) => void;
  onPageSize: (size: number) => void;
}) {
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(page, pageCount);
  return (
    <div className="pagination" aria-label="Pagination">
      <span>
        {total
          ? `${(current - 1) * pageSize + 1}–${Math.min(current * pageSize, total)} of ${total}`
          : "0 records"}
      </span>
      <label>
        Rows{" "}
        <select
          className="form-input"
          value={pageSize}
          onChange={(event) => {
            onPageSize(Number(event.target.value));
            onPage(1);
          }}
        >
          <option value="10">10</option>
          <option value="25">25</option>
          <option value="50">50</option>
          <option value="100">100</option>
        </select>
      </label>
      <button
        className="button button-secondary button-small"
        disabled={current <= 1}
        onClick={() => onPage(current - 1)}
      >
        Previous
      </button>
      <span>
        Page {current} of {pageCount}
      </span>
      <button
        className="button button-secondary button-small"
        disabled={current >= pageCount}
        onClick={() => onPage(current + 1)}
      >
        Next
      </button>
    </div>
  );
}

type IssueRecordAction = "search" | "complete" | "certify" | "correct";
type InstitutionProps = {
  records: AcademicRecord[];
  requests: TranscriptRequest[];
  record?: AcademicRecord;
  state: number;
  version: number;
  eligible: boolean;
  certified: boolean;
  revoked: boolean;
  deliveryCount: number;
  fee: bigint;
  busy: boolean;
  section: string;
  attentionIssue?: RequestIssue;
  attentionRequestId?: Hex;
  requestFocusId?: Hex;
  presentationReplayRequest?: TranscriptRequest;
  recordSearch: string;
  recordPrefill?: {
    studentName: string;
    matriculationNumber: string;
    programme: string;
    graduationYear: string;
  };
  navigate: (
    section: string,
    issue?: RequestIssue,
    recordSearch?: string,
    workspace?: Workspace,
    requestId?: Hex,
  ) => void;
  onIssue: (draft: RecordDraft) => Promise<void>;
  onSelect: (id: Hex) => void;
  onCertify: (record: AcademicRecord) => Promise<void>;
  onApprove: (roleName: string) => Promise<void>;
  onRevoke: () => Promise<void>;
  onCorrect: (record: AcademicRecord, graduationYear: string) => Promise<void>;
  onOpenIssueRecords: (
    request: TranscriptRequest,
    action: IssueRecordAction,
  ) => void;
  onRetryDelivery: (request: TranscriptRequest) => Promise<void>;
  onUpdateDestination: (
    request: TranscriptRequest,
    destination: DeliveryDetails,
  ) => Promise<void>;
};
function InstitutionWorkspace(props: InstitutionProps) {
  const {
    section,
    navigate,
    records,
    requests,
    record,
    state,
    version,
    eligible,
    certified,
    revoked,
    deliveryCount,
    fee,
    busy,
    attentionIssue,
    attentionRequestId,
    requestFocusId,
    presentationReplayRequest,
    recordSearch,
    recordPrefill,
    onIssue,
    onSelect,
    onCertify,
    onApprove,
    onRevoke,
    onCorrect,
    onOpenIssueRecords,
    onRetryDelivery,
    onUpdateDestination,
  } = props;
  if (section === "records")
    return (
      <RecordDirectory
        records={records}
        initialQuery={recordSearch}
        prefill={recordPrefill}
        record={record}
        state={state}
        version={version}
        eligible={eligible}
        certified={certified}
        revoked={revoked}
        busy={busy}
        onIssue={onIssue}
        onSelect={onSelect}
        onCertify={onCertify}
        onApprove={onApprove}
        onRevoke={onRevoke}
        onCorrect={onCorrect}
      />
    );
  if (section === "deliveries")
    return (
      <InstitutionDeliveries
        records={records}
        requests={requests}
        fee={fee}
        focusRequestId={requestFocusId}
      />
    );
  if (section === "attention")
    return (
      <AttentionQueue
        requests={requests}
        records={records}
        selectedIssue={attentionIssue}
        selectedRequestId={attentionRequestId}
        presentationReplayRequest={presentationReplayRequest}
        onSelectIssue={(issue, requestId) =>
          navigate("attention", issue, undefined, undefined, requestId)
        }
        onOpenIssueRecords={onOpenIssueRecords}
        onRetryDelivery={onRetryDelivery}
        onUpdateDestination={onUpdateDestination}
      />
    );
  if (section === "revenue")
    return <RevenuePage requests={requests} fee={fee} />;
  if (section === "settings") return <SettingsPage />;
  return (
    <InstitutionOverview
      records={records}
      requests={requests}
      deliveryCount={deliveryCount}
      fee={fee}
      navigate={navigate}
    />
  );
}
function InstitutionOverview({
  records,
  requests,
  deliveryCount: _deliveryCount,
  fee: _fee,
  navigate,
}: {
  records: AcademicRecord[];
  requests: TranscriptRequest[];
  deliveryCount: number;
  fee: bigint;
  navigate: (section: string, issue?: RequestIssue) => void;
}) {
  const [period, setPeriod] = useState(() =>
    typeof window === "undefined"
      ? "This month"
      : (window.sessionStorage.getItem("transcripta.attention.period") ??
        "This month"),
  );
  const now = Date.now();
  const cutoff =
    period === "Today"
      ? 86400000
      : period === "This week"
        ? 604800000
        : period === "This year"
          ? 31536000000
          : 2592000000;
  const recent = requests.filter(
    (item) => now - new Date(item.createdAt).getTime() <= cutoff,
  );
  const outstanding = requests.filter(
    (item) => item.status === "action_required",
  );
  const revenue = recent
    .filter((item) => item.paymentStatus !== "unpaid")
    .reduce(
      (sum, item) => sum + (item.displayAmountNgn ?? TRANSCRIPT_FEE_NGN),
      0,
    );
  const categories = [
    "academic_record_not_found",
    "academic_record_incomplete",
    "academic_record_awaiting_certification",
    "academic_record_discrepancy",
    "unresolved_delivery_failure",
    "destination_correction_requested",
  ] as RequestIssue[];
  return (
    <>
      <Heading
        title="Good morning, Registrar’s office."
        copy="Certify records once, then let routine transcript requests move without another manual dispatch."
        action={
          <label className="period-filter">
            <span>Period</span>
            <select
              className="form-input"
              value={period}
              onChange={(event) => {
                setPeriod(event.target.value);
                window.sessionStorage.setItem(
                  "transcripta.attention.period",
                  event.target.value,
                );
              }}
            >
              <option>Today</option>
              <option>This week</option>
              <option>This month</option>
              <option>This year</option>
              <option>Custom period</option>
            </select>
          </label>
        }
      />
      <div className="demo-note">
        Seeded local history · fictional Cedarfield activity · no Naira
        settlement is connected
      </div>
      <div className="metric-grid four">
        <Metric
          value={String(
            records.filter(
              (item) =>
                item.certification?.status === "certified" ||
                item.recordStatus === "certified",
            ).length,
          )}
          label="Certified records"
          note="All time"
          icon={<BadgeCheck size={16} aria-hidden="true" />}
        />
        <Metric
          value={String(
            recent.filter((item) => item.paymentStatus !== "unpaid").length,
          )}
          label="Paid requests"
          note={period}
          icon={<CreditCard size={16} aria-hidden="true" />}
        />
        <Metric
          value={String(
            recent.filter((item) => item.status === "delivered").length,
          )}
          label="Transcripts delivered"
          note={period}
          icon={<Send size={16} aria-hidden="true" />}
        />
        <Metric
          value={formatNgn(revenue)}
          label="Payments received"
          note={`${period} · NGN`}
          icon={<ReceiptText size={16} aria-hidden="true" />}
        />
      </div>
      <section className="attention-panel content-card">
        <div className="attention-header">
          <div>
            <span className="section-label">Operations queue</span>
            <h2>Requires attention</h2>
            <p>
              Only requests that need a person to resolve an exception appear
              here.
            </p>
          </div>
          <Badge warning={outstanding.length > 0}>
            {outstanding.length} open
          </Badge>
        </div>
        {outstanding.length ? (
          <div className="attention-grid">
            {categories.map((category) => {
              const count = outstanding.filter(
                (item) => item.issue === category,
              ).length;
              return count ? (
                <button
                  className="attention-item"
                  key={category}
                  onClick={() => navigate("attention", category)}
                >
                  <span className="attention-count">{count}</span>
                  <span>
                    <strong>{requestIssueLabel(category)}</strong>
                    <small>Open affected requests</small>
                  </span>
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              ) : null;
            })}
          </div>
        ) : (
          <div className="queue-empty">
            <Check size={18} aria-hidden="true" />
            <span>
              No outstanding exceptions. Routine requests can continue
              automatically.
            </span>
          </div>
        )}
      </section>
      <div className="quick-actions">
        <button
          className="button button-secondary"
          onClick={() => navigate("records")}
        >
          <Search size={16} aria-hidden="true" /> Search records
        </button>
        <button
          className="button button-secondary"
          onClick={() => navigate("records")}
        >
          <Upload size={16} aria-hidden="true" /> Import records
        </button>
        <button
          className="button button-secondary"
          onClick={() => navigate("deliveries")}
        >
          <Send size={16} aria-hidden="true" /> Delivery history
        </button>
        <button
          className="button button-secondary"
          onClick={() => navigate("revenue")}
        >
          <ReceiptText size={16} aria-hidden="true" /> Revenue report
        </button>
      </div>
    </>
  );
}

function RecordDetail({
  record,
  state,
  version,
  eligible,
  certified,
  revoked,
  busy,
  onCertify,
  onApprove,
  onRevoke,
  onCorrect,
}: {
  record: AcademicRecord;
  state: number;
  version: number;
  eligible: boolean;
  certified: boolean;
  revoked: boolean;
  busy: boolean;
  onCertify: (record: AcademicRecord) => Promise<void>;
  onApprove: (roleName: string) => Promise<void>;
  onRevoke: () => Promise<void>;
  onCorrect: (record: AcademicRecord, graduationYear: string) => Promise<void>;
}) {
  const [correcting, setCorrecting] = useState(false);
  const [year, setYear] = useState(record.graduationYear);
  const evidence = record.historicalEvidence;
  return (
    <section className="content-card record-detail">
      <div className="record-detail-header">
        <div className="student-record">
          <span className="student-avatar large">
            {initials(record.studentName)}
          </span>
          <span className="student-identity">
            <strong>{record.studentName}</strong>
            <span>{record.programme}</span>
            <small>
              {record.matriculationNumber} · {record.faculty}
            </small>
          </span>
        </div>
        <Badge good={eligible} warning={!eligible && !revoked}>
          {revoked
            ? "Withdrawn"
            : eligible
              ? "Ready for delivery"
              : "Awaiting certification"}
        </Badge>
      </div>
      <div className="record-meta-grid">
        <div>
          <span>Record version</span>
          <strong>Version {version || "—"}</strong>
        </div>
        <div>
          <span>Academic history</span>
          <strong>{record.courses.length} course entries</strong>
        </div>
        <div>
          <span>Integrity</span>
          <strong>Protected and versioned</strong>
        </div>
      </div>
      <div className="evidence-summary">
        <div>
          <span className="section-label">Historical evidence</span>
          <h3>{evidence?.evidenceLabel ?? "Not yet supplied"}</h3>
          <p>
            {evidence
              ? `${evidence.sourceSystem} · Senate reference ${evidence.senateReference || "not supplied"}`
              : "Missing evidence is flagged rather than inferred."}
          </p>
        </div>
        {!revoked && !certified && (
          <button
            className="button button-primary"
            disabled={busy}
            onClick={() => void onCertify(record)}
          >
            <BadgeCheck size={16} aria-hidden="true" /> Certify record
          </button>
        )}
      </div>
      {evidence && (
        <div className="evidence-grid">
          <div>
            <span>Original HOD</span>
            <strong>{evidence.originalHod || "Not supplied"}</strong>
          </div>
          <div>
            <span>Original Dean</span>
            <strong>{evidence.originalDean || "Not supplied"}</strong>
          </div>
          <div>
            <span>Original Registrar</span>
            <strong>{evidence.originalRegistrar || "Not supplied"}</strong>
          </div>
          <div>
            <span>Source record</span>
            <strong>{evidence.sourceRecordReference || "Not supplied"}</strong>
          </div>
          <div>
            <span>Senate date</span>
            <strong>{evidence.senateDate || "Not supplied"}</strong>
          </div>
          <div>
            <span>Imported by</span>
            <strong>{evidence.importedBy || "Not supplied"}</strong>
          </div>
        </div>
      )}
      <div className="record-actions">
        {!certified && state !== 7 && !revoked && (
          <div className="legacy-review-actions">
            <span className="muted-note">
              <ShieldCheck size={14} aria-hidden="true" /> Legacy institutional
              review remains available
            </span>
            {roles.map((item) => (
              <button
                className="button button-secondary button-small"
                key={item.name}
                disabled={busy || Boolean(state & item.bit)}
                onClick={() => void onApprove(item.name)}
              >
                {state & item.bit
                  ? `${item.name} recorded`
                  : `Record ${item.name}`}
              </button>
            ))}
          </div>
        )}
        {!revoked && (
          <button
            className="button button-secondary button-small"
            disabled={busy}
            onClick={() => setCorrecting((value) => !value)}
          >
            <FileText size={15} aria-hidden="true" />{" "}
            {correcting ? "Close correction" : "Record correction"}
          </button>
        )}
        {!revoked && (
          <button
            className="button button-secondary button-small danger-button"
            disabled={busy}
            onClick={() => void onRevoke()}
          >
            <CircleAlert size={15} aria-hidden="true" /> Withdraw record
          </button>
        )}
      </div>
      {correcting && (
        <div className="correction-panel">
          <label className="field-group">
            <span className="form-label">Corrected graduation year</span>
            <input
              className="form-input"
              inputMode="numeric"
              value={year}
              onChange={(event) => setYear(event.target.value)}
            />
          </label>
          <button
            className="button button-primary button-small"
            disabled={busy}
            onClick={() => void onCorrect(record, year)}
          >
            Save new record version
          </button>
          <p>
            This creates a new record version and clears delivery eligibility
            until the corrected record is certified again.
          </p>
        </div>
      )}
    </section>
  );
}

function Creator({
  prefill,
  existingRecords,
  onIssue,
}: {
  prefill?: {
    studentName: string;
    matriculationNumber: string;
    programme: string;
    graduationYear: string;
  };
  existingRecords: AcademicRecord[];
  onIssue: (draft: RecordDraft) => Promise<void>;
}) {
  const [form, setForm] = useState({
    studentName: prefill?.studentName ?? "",
    matriculationNumber: prefill?.matriculationNumber ?? "",
    recipientAddress: localDemoAddress("graduate"),
    faculty: "",
    department: "",
    programme: prefill?.programme ?? "",
    admissionYear: "",
    graduationYear: prefill?.graduationYear ?? "",
    degreeClassification: "",
    sourceSystem: "Cedarfield University records office",
    originalHod: "",
    originalDean: "",
    originalRegistrar: "",
    senateDate: "",
    senateReference: "",
    sourceRecordReference: "",
    importedBy: "Registry staff",
    supportingDocumentNames: "",
  });
  const [courses, setCourses] = useState<CourseRow[]>([
    {
      code: "",
      title: "",
      units: 3,
      grade: "A",
      session: "2025/2026",
      semester: "First",
    },
  ]);
  const [preview, setPreview] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const totals = calculateAcademicTotals(courses);
  const identityConflict = recordsWithIdentity(
    existingRecords,
    DEMO_INSTITUTION_ID,
    form.matriculationNumber,
  )[0];
  const setField = (key: keyof typeof form, value: string) =>
    setForm((old) => ({ ...old, [key]: value }));
  const setCourse = (index: number, key: keyof CourseRow, value: string) =>
    setCourses((old) =>
      old.map((item, row) =>
        row === index
          ? { ...item, [key]: key === "units" ? Number(value) : value }
          : item,
      ),
    );
  const generateSample = () => {
    const sampleMatriculationNumber =
      prefill?.matriculationNumber || "CFU-2026-9001";
    setForm({
      studentName: prefill?.studentName || "Amara Okafor",
      matriculationNumber: sampleMatriculationNumber,
      recipientAddress: localDemoAddress("graduate"),
      faculty: "Faculty of Computing",
      department: "Computer Science",
      programme: prefill?.programme || "BSc Computer Science",
      admissionYear: "2022",
      graduationYear: prefill?.graduationYear || "2026",
      degreeClassification: "",
      sourceSystem: "Cedarfield University Student Information System",
      originalHod: "Dr. Miriam Adeyemi",
      originalDean: "Prof. Chinedu Okoro",
      originalRegistrar: "Mrs. Grace Okoro",
      senateDate: "2026-07-20",
      senateReference: "SENATE/CFU/2026/0147",
      sourceRecordReference: `SIS/CFU/${sampleMatriculationNumber}`,
      importedBy: "Cedarfield University Registry",
      supportingDocumentNames:
        "signed-result-list.pdf; senate-minute-2026-07.pdf",
    });
    setCourses([
      {
        code: "CSC401",
        title: "Distributed Systems",
        units: 3,
        grade: "A",
        session: "2025/2026",
        semester: "First",
      },
      {
        code: "CSC415",
        title: "Secure Software Engineering",
        units: 3,
        grade: "A",
        session: "2025/2026",
        semester: "First",
      },
      {
        code: "CSC430",
        title: "Research Project",
        units: 6,
        grade: "A",
        session: "2025/2026",
        semester: "Second",
      },
    ]);
    setError("");
    setPreview(true);
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (
      !form.studentName ||
      !form.matriculationNumber ||
      !form.faculty ||
      !form.department ||
      !form.programme ||
      !form.admissionYear ||
      !form.graduationYear ||
      !/^0x[0-9a-fA-F]{40}$/.test(form.recipientAddress) ||
      courses.some((item) => !item.code || !item.title || !item.units)
    ) {
      setError(
        "Complete the student, recipient and academic history fields before registering.",
      );
      return;
    }
    setError("");
    setBusy(true);
    try {
      const {
        sourceSystem,
        originalHod,
        originalDean,
        originalRegistrar,
        senateDate,
        senateReference,
        sourceRecordReference,
        importedBy,
        supportingDocumentNames,
        ...academic
      } = form;
      const historicalEvidence: HistoricalApprovalEvidence = {
        evidenceLabel: "Reported historical evidence",
        sourceSystem,
        faculty: form.faculty,
        department: form.department,
        originalHod,
        originalDean,
        originalRegistrar,
        senateDate,
        senateReference,
        sourceRecordReference,
        importedBy,
        supportingDocumentNames,
      };
      await onIssue({
        ...academic,
        degreeClassification:
          form.degreeClassification || totals.classification,
        courses,
        createdAt: new Date().toISOString(),
        historicalEvidence,
      });
    } finally {
      setBusy(false);
    }
  };
  const fieldKeys: Record<string, keyof typeof form> = {
    Faculty: "faculty",
    Department: "department",
    "Academic programme": "programme",
    "Admission year": "admissionYear",
    "Graduation year": "graduationYear",
    "Degree classification": "degreeClassification",
  };
  const input = (
    label: string,
    keyOrPlaceholder: string,
    placeholderOrRequired?: string | boolean,
    required = true,
  ) => {
    const shorthand =
      placeholderOrRequired === undefined ||
      typeof placeholderOrRequired === "boolean";
    const key = shorthand
      ? fieldKeys[label]
      : (keyOrPlaceholder as keyof typeof form);
    const placeholder = shorthand
      ? keyOrPlaceholder
      : (placeholderOrRequired as string);
    const isRequired =
      typeof placeholderOrRequired === "boolean"
        ? placeholderOrRequired
        : required;
    return (
      <label className="field-group">
        <span className="form-label">
          {label}
          {isRequired && <span aria-hidden="true"> *</span>}
        </span>
        <input
          className="form-input"
          value={form[key]}
          onChange={(event) => setField(key, event.target.value)}
          placeholder={placeholder}
          required={isRequired}
        />
      </label>
    );
  };
  return (
    <section className="content-card creator-card">
      <div className="creator-header">
        <div>
          <span className="section-label">Existing record intake</span>
          <h2>Register an approved academic record</h2>
          <p>
            Preserve the institution’s supplied history and evidence. Historical
            names and dates are recorded as reported evidence, not recreated
            as new approvals.
          </p>
        </div>
        <div className="creator-header-actions">
          <button
            type="button"
            className="button button-secondary button-small"
            onClick={generateSample}
          >
            <FileCheck2 size={14} aria-hidden="true" /> Generate sample record
          </button>
          <span className="demo-note">
            <ShieldCheck size={15} aria-hidden="true" /> Fictional demo only
          </span>
        </div>
      </div>
      {error && (
        <div className="form-error-summary" role="alert">
          <strong>There is a problem</strong>
          <p>{error}</p>
        </div>
      )}
      {identityConflict && (
        <div className="form-error-summary" role="alert">
          <strong>Existing academic identity</strong>
          <p>
            {identityConflict.matriculationNumber} is already assigned to{" "}
            {identityConflict.studentName}. Open that record instead of
            registering another record with the same institutional identity.
          </p>
        </div>
      )}
      <form onSubmit={submit}>
        <div className="form-grid two">
          {input("Student name", "studentName", "Amara Okafor")}
          {input(
            "Matriculation number",
            "matriculationNumber",
            "CFU-2022-0147",
          )}
          {input(
            "Graduate recipient reference",
            "recipientAddress",
            "Recipient reference",
          )}
          {input("Faculty", "Faculty of Computing")}
          {input("Department", "Computer Science")}
          {input("Academic programme", "BSc Computer Science")}
          {input("Admission year", "2022")}
          {input("Graduation year", "2026")}
          {input("Degree classification", "First Class", false)}
        </div>
        <div className="form-section">
          <div className="form-section-heading">
            <div>
              <span className="section-label">Historical record evidence</span>
              <h3>What the institution supplied</h3>
              <p>
                Optional fields remain explicitly marked as not supplied when
                empty.
              </p>
            </div>
            <label className="button button-secondary button-small csv-button">
              <Upload size={14} aria-hidden="true" /> Import course CSV
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file)
                    file.text().then((text) => {
                      const lines = text.trim().split(/\r?\n/).slice(1);
                      setCourses(
                        lines.map((line) => {
                          const [code, title, units, grade, session, semester] =
                            line.split(",").map((cell) => cell.trim());
                          return {
                            code,
                            title,
                            units: Number(units) || 0,
                            grade: grade?.toUpperCase() || "A",
                            session: session || "2025/2026",
                            semester: semester || "First",
                          };
                        }),
                      );
                    });
                }}
              />
            </label>
          </div>
          <div className="form-grid two evidence-form-grid">
            {input("Source system or office", "sourceSystem", "Records office")}
            {input(
              "Source record reference",
              "sourceRecordReference",
              "CFU-ARCHIVE-2026-0147",
              false,
            )}
            {input("Original HOD", "originalHod", "Name as supplied", false)}
            {input("Original Dean", "originalDean", "Name as supplied", false)}
            {input(
              "Original Registrar",
              "originalRegistrar",
              "Name as supplied",
              false,
            )}
            {input("Senate date", "senateDate", "2026-07-20", false)}
            {input(
              "Senate reference",
              "senateReference",
              "SENATE/2026/07",
              false,
            )}
            {input("Imported by", "importedBy", "Registry staff", false)}
            {input(
              "Supporting documents",
              "supportingDocumentNames",
              "signed-transcript.pdf; senate-minute.pdf",
              false,
            )}
          </div>
        </div>
        <div className="form-section">
          <div className="form-section-heading">
            <div>
              <span className="section-label">Complete academic history</span>
              <h3>Courses and results</h3>
              <p>Configured grading: A 5, B 4, C 3, D 2, E 1, F 0.</p>
            </div>
          </div>
          <div className="course-table-wrap">
            <table className="course-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Title</th>
                  <th>Units</th>
                  <th>Grade</th>
                  <th>Session</th>
                  <th>Semester</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {courses.map((item, index) => (
                  <tr key={index}>
                    {(
                      ["code", "title", "units", "grade", "session"] as const
                    ).map((key) => (
                      <td key={key}>
                        <input
                          className="form-input"
                          aria-label={`Course ${index + 1} ${key}`}
                          value={item[key]}
                          onChange={(event) =>
                            setCourse(index, key, event.target.value)
                          }
                        />
                      </td>
                    ))}
                    <td>
                      <select
                        className="form-input"
                        aria-label={`Course ${index + 1} semester`}
                        value={item.semester}
                        onChange={(event) =>
                          setCourse(index, "semester", event.target.value)
                        }
                      >
                        <option>First</option>
                        <option>Second</option>
                        <option>Summer</option>
                      </select>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="icon-button"
                        onClick={() =>
                          setCourses((old) =>
                            old.filter((_, row) => row !== index),
                          )
                        }
                        aria-label={`Remove course ${index + 1}`}
                      >
                        <X size={15} aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button
            type="button"
            className="button button-quiet"
            onClick={() =>
              setCourses((old) => [
                ...old,
                {
                  code: "",
                  title: "",
                  units: 3,
                  grade: "A",
                  session: "2025/2026",
                  semester: "First",
                },
              ])
            }
          >
            <Plus size={15} aria-hidden="true" /> Add course
          </button>
        </div>
        <div className="creator-summary">
          <div>
            <span className="section-label">Calculated totals</span>
            <strong>{totals.cgpa.toFixed(2)} CGPA</strong>
            <small>
              {totals.totalUnits} credit units ·{" "}
              {form.degreeClassification || totals.classification}
            </small>
          </div>
          <div className="creator-actions">
            <button
              type="button"
              className="button button-secondary"
              onClick={() => setPreview((value) => !value)}
            >
              <FileCheck2 size={16} aria-hidden="true" />{" "}
              {preview ? "Hide preview" : "Preview record"}
            </button>
            <button
              className="button button-primary"
              disabled={busy}
              type="submit"
            >
              {busy ? "Registering…" : "Register academic record"}{" "}
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      </form>
      {preview && (
        <TranscriptPreview
          record={
            {
              ...form,
              courses,
              createdAt: new Date().toISOString(),
            } as RecordDraft
          }
        />
      )}
    </section>
  );
}

function TranscriptPreview({ record }: { record: RecordDraft }) {
  const totals = calculateAcademicTotals(record.courses);
  return (
    <div className="transcript-preview">
      <div className="preview-sheet">
        <div className="sheet-heading">
          <div className="university-mark">C</div>
          <div>
            <strong>Cedarfield University</strong>
            <span>Office of the University Registrar</span>
          </div>
          <BadgeCheck
            size={25}
            className="sheet-check"
            aria-label="Protected preview"
          />
        </div>
        <div className="sheet-course">
          <span>Official academic record</span>
          <h2>{record.studentName || "Student name"}</h2>
          <p>
            {record.programme || "Academic programme"} ·{" "}
            {record.graduationYear || "Graduation year"}
          </p>
        </div>
        {record.courses.map((course, index) => (
          <div className="preview-course-line" key={index}>
            <span>{course.code || "CODE"}</span>
            <strong>{course.title || "Course title"}</strong>
            <span>
              {course.units} units · {course.grade}
            </span>
          </div>
        ))}
        <div className="sheet-lines">
          <div>
            <span>Credit units</span>
            <strong>{totals.totalUnits}</strong>
          </div>
          <div>
            <span>CGPA</span>
            <strong>{totals.cgpa.toFixed(2)} / 5.00</strong>
          </div>
          <div>
            <span>Classification</span>
            <strong>
              {record.degreeClassification || totals.classification}
            </strong>
          </div>
        </div>
      </div>
    </div>
  );
}

function AttentionIssueDetail({
  issue,
  requests,
  onBack,
  onOpenIssueRecords,
  onRetryDelivery,
  onUpdateDestination,
  readOnly = false,
}: {
  issue: RequestIssue;
  requests: TranscriptRequest[];
  onBack: () => void;
  onOpenIssueRecords: (
    request: TranscriptRequest,
    action: IssueRecordAction,
  ) => void;
  onRetryDelivery: (request: TranscriptRequest) => Promise<void>;
  onUpdateDestination: (
    request: TranscriptRequest,
    destination: DeliveryDetails,
  ) => Promise<void>;
  readOnly?: boolean;
}) {
  const request = requests[0];
  const [destination, setDestination] = useState<DeliveryDetails>({
    institution: request?.recipientInstitution ?? "",
    department: request?.recipientDepartment ?? "",
    email: request?.recipientEmail ?? "",
    reference:
      request?.applicationReference === "Not applicable"
        ? ""
        : (request?.applicationReference ?? ""),
    referenceNotApplicable:
      request?.referenceNotApplicable ??
      request?.applicationReference === "Not applicable",
    country: request?.destinationCountry ?? "Nigeria",
    destinationType: request?.destinationType ?? "University",
    purpose: request?.purpose ?? "Academic application",
    method: request?.deliveryMethod ?? "local-test-transport",
  });
  if (!request)
    return (
      <>
        <Heading
          title="Requires attention"
          copy="This issue is no longer open."
        />
        <button className="button button-secondary" onClick={onBack}>
          Back to Requires attention
        </button>
      </>
    );
  const action =
    issue === "academic_record_not_found"
      ? "search"
      : issue === "academic_record_incomplete"
        ? "complete"
        : issue === "academic_record_awaiting_certification"
          ? "certify"
          : issue === "academic_record_discrepancy"
            ? "correct"
            : undefined;
  return (
    <>
      <Heading
        title={requestIssueLabel(issue)}
        copy="Correct the underlying cause before the paid request can continue."
      />
      <div className="issue-breadcrumbs">
        <button className="back-link" onClick={onBack}>
          ← Back to Requires attention
        </button>
        <span>/</span>
        <strong>{request.studentName}</strong>
      </div>
      <section className="content-card issue-detail-card">
        <div className="attention-case-title">
          <span className="attention-count">!</span>
          <div>
            <strong>{request.studentName}</strong>
            <small>
              {request.matriculationNumber} ·{" "}
              {institutionalRequestReference(request)}
            </small>
          </div>
          <Badge warning>{requestIssueLabel(issue)}</Badge>
        </div>
        <div className="issue-detail-grid">
          <div>
            <span>Institutional request</span>
            <strong>{institutionalRequestReference(request)}</strong>
          </div>
          <div>
          <span>Request reference</span>
            <strong>{shortAddress(request.requestId)}</strong>
          </div>
          <div>
            <span>Paid request</span>
            <strong>
              {request.paymentStatus === "local_test_confirmed"
                ? "Demonstration payment"
                : request.paymentStatus}
            </strong>
          </div>
          <div>
            <span>Received</span>
            <strong>{dateLabel(request.createdAt)}</strong>
          </div>
          <div>
            <span>Destination</span>
            <strong>
              {request.recipientInstitution}
              <br />
              {request.recipientDepartment}
            </strong>
          </div>
          <div>
            <span>Issue</span>
            <strong>
              {requestIssueDescription(request.issue, request.issueDetail)}
            </strong>
          </div>
        </div>
        <div className="issue-resolution-panel">
          <span className="section-label">Next required action</span>
          {readOnly && (
            <div className="notice-box">
              Captured before registration · local presentation replay. No
              application state is changed from this view.
            </div>
          )}
          {action && (
            <>
              <p>
                {action === "search"
                  ? "Find or register the matching academic record. The request remains paid and open until the record is available."
                  : action === "complete"
                    ? "Complete the missing academic record fields before the request can continue."
                    : action === "certify"
                      ? "Review the historical evidence and certify the matching record."
                      : "Review the discrepancy and record a corrected version."}
              </p>
              {!readOnly && (
                <button
                  className="button button-primary"
                  onClick={() => onOpenIssueRecords(request, action)}
                >
                  {action === "search"
                    ? "Search or register record"
                    : action === "complete"
                      ? "Complete academic record"
                      : action === "certify"
                        ? "Review and certify"
                        : "Review and correct"}
                </button>
              )}
            </>
          )}
          {issue === "unresolved_delivery_failure" && (
            <>
              <p>
                Review the failed delivery. Retry is available when the record
                is certified, current and ready for release.
              </p>
              <button
                className="button button-primary"
                onClick={() => void onRetryDelivery(request)}
              >
                Review failure and retry
              </button>
            </>
          )}
          {issue === "destination_correction_requested" && (
            <form
              className="issue-destination-form"
              onSubmit={(event) => {
                event.preventDefault();
                void onUpdateDestination(request, destination);
              }}
            >
              <p>
                Update the destination, then Transcripta will re-run the
                existing paid request without asking for payment again.
              </p>
              <div className="form-grid two">
                <Field
                  label="Receiving institution"
                  value={destination.institution}
                  onChange={(value) =>
                    setDestination((old) => ({ ...old, institution: value }))
                  }
                  placeholder="University of Lagos"
                />
                <Field
                  label="Department or office"
                  value={destination.department}
                  onChange={(value) =>
                    setDestination((old) => ({ ...old, department: value }))
                  }
                  placeholder="Admissions office"
                />
                <Field
                  label="Destination country"
                  value={destination.country}
                  onChange={(value) =>
                    setDestination((old) => ({ ...old, country: value }))
                  }
                  placeholder="Nigeria"
                />
                <Field
                  label="Recipient email"
                  value={destination.email}
                  onChange={(value) =>
                    setDestination((old) => ({ ...old, email: value }))
                  }
                  placeholder="admissions@example.edu"
                  type="email"
                />
                <Field
                  label="Purpose"
                  value={destination.purpose}
                  onChange={(value) =>
                    setDestination((old) => ({ ...old, purpose: value }))
                  }
                  placeholder="Academic application"
                />
                <Field
                  label="Application reference"
                  value={destination.reference}
                  onChange={(value) =>
                    setDestination((old) => ({ ...old, reference: value }))
                  }
                  placeholder="APP-2026-0147"
                  required={!destination.referenceNotApplicable}
                />
              </div>
              <label className="check-row">
                <input
                  type="checkbox"
                  checked={destination.referenceNotApplicable}
                  onChange={(event) =>
                    setDestination((old) => ({
                      ...old,
                      referenceNotApplicable: event.target.checked,
                      reference: event.target.checked ? "" : old.reference,
                    }))
                  }
                />{" "}
                <span>Reference not applicable</span>
              </label>
              <button className="button button-primary" type="submit">
                Update destination and resume
              </button>
            </form>
          )}
        </div>
      </section>
    </>
  );
}

type GraduateProps = {
  record?: AcademicRecord;
  records: AcademicRecord[];
  requests: TranscriptRequest[];
  focusRequest?: TranscriptRequest;
  initialStep?: number;
  eligible: boolean;
  revoked: boolean;
  fee: bigint;
  busy: boolean;
  section: string;
  navigate: (section: string) => void;
  onSubmit: (
    student: {
      studentName: string;
      matriculationNumber: string;
      programme: string;
      graduationYear: string;
    },
    destination: DeliveryDetails,
  ) => Promise<TranscriptRequest>;
  onReportIssue: (request: TranscriptRequest) => void;
};
function GraduateWorkspace({
  record,
  records,
  requests,
  focusRequest,
  initialStep = 1,
  eligible,
  revoked,
  fee: _fee,
  busy,
  section,
  navigate,
  onSubmit,
  onReportIssue,
}: GraduateProps) {
  if (section === "requests")
    return (
      <>
        <Heading
          eyebrow="Transcript service"
          title="My requests"
          copy="Track processing, delivery and any action needed from you."
          action={
            <button
              className="button button-primary"
              onClick={() => navigate("overview-request")}
            >
              <Plus size={16} aria-hidden="true" /> Request transcript
            </button>
          }
        />
        <RequestList requests={requests} onReportIssue={onReportIssue} />
      </>
    );
  if (section === "receipts") return <ReceiptPage requests={requests} />;
  if (section === "profile") return <ProfilePage />;
  return (
    <>
      <Heading
        eyebrow="Transcript service"
        title="Your transcript. Without the wait."
        copy="Request an approved academic record for a university, employer or credential evaluator."
        action={
          <button
            className="button button-primary"
            onClick={() => navigate("overview-request")}
          >
            <Send size={16} aria-hidden="true" /> Request transcript
          </button>
        }
      />
      <div className="metric-grid three">
        <Metric
          value={eligible && !revoked ? "Ready" : "Processing"}
          label="Record status"
          note={
            eligible && !revoked
              ? "Available to share"
              : "Institutional processing"
          }
          icon={<BadgeCheck size={16} aria-hidden="true" />}
        />
        <Metric
          value={String(requests.length)}
          label="My requests"
          note="This local account"
          icon={<Send size={16} aria-hidden="true" />}
        />
        <Metric
          value={formatNgn(TRANSCRIPT_FEE_NGN)}
          label="Transcript fee"
          note="Configured Cedarfield fee · NGN"
          icon={<CreditCard size={16} aria-hidden="true" />}
        />
      </div>
      {section === "overview-request" ? (
        <GraduateRequestFlow
          record={record}
          records={records}
          fee={_fee}
          busy={busy}
          onSubmit={onSubmit}
          onComplete={() => navigate("requests")}
          focusRequest={focusRequest}
          initialStep={initialStep}
        />
      ) : (
        <section className="customer-start">
          <div>
            <span className="section-label">Three simple steps</span>
            <h2>Request a transcript from Cedarfield University.</h2>
            <p>
              Tell us who you are, where the record should go and confirm the
              payment. We’ll check the academic record automatically after
              payment.
            </p>
          </div>
          <button
            className="button button-primary"
            onClick={() => navigate("overview-request")}
          >
            <ArrowRight size={16} aria-hidden="true" /> Start a request
          </button>
        </section>
      )}
      {requests.length > 0 && (
        <RequestList
          requests={requests.slice(0, 3)}
          onReportIssue={onReportIssue}
        />
      )}
    </>
  );
}
function GraduateRequestFlow({
  record,
  records,
  focusRequest,
  initialStep = 1,
  fee: _fee,
  busy,
  onSubmit,
  onComplete,
}: {
  record?: AcademicRecord;
  records: AcademicRecord[];
  focusRequest?: TranscriptRequest;
  initialStep?: number;
  fee: bigint;
  busy: boolean;
  onSubmit: GraduateProps["onSubmit"];
  onComplete: () => void;
}) {
  const [step, setStep] = useState(Math.min(3, Math.max(1, initialStep)));
  const [student, setStudent] = useState({
    studentName: focusRequest?.studentName ?? record?.studentName ?? "",
    matriculationNumber:
      focusRequest?.matriculationNumber ?? record?.matriculationNumber ?? "",
    programme: focusRequest?.programme ?? record?.programme ?? "",
    graduationYear:
      focusRequest?.graduationYear ?? record?.graduationYear ?? "",
  });
  const [destination, setDestination] = useState<DeliveryDetails>({
    institution: focusRequest?.recipientInstitution ?? "",
    department: focusRequest?.recipientDepartment ?? "",
    email: focusRequest?.recipientEmail ?? "",
    reference:
      focusRequest?.applicationReference === "Not applicable"
        ? ""
        : (focusRequest?.applicationReference ?? ""),
    referenceNotApplicable:
      focusRequest?.referenceNotApplicable ??
      focusRequest?.applicationReference === "Not applicable",
    country: focusRequest?.destinationCountry ?? "Nigeria",
    destinationType: focusRequest?.destinationType ?? "University",
    purpose: focusRequest?.purpose ?? "",
    method: focusRequest?.deliveryMethod ?? "local-test-transport",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [result, setResult] = useState<TranscriptRequest>();
  const updateStudent = (key: keyof typeof student, value: string) =>
    setStudent((old) => ({ ...old, [key]: value }));
  const updateDestination = (
    key: keyof DeliveryDetails,
    value: string | boolean,
  ) => setDestination((old) => ({ ...old, [key]: value }) as DeliveryDetails);
  const candidate =
    records.find(
      (item) =>
        item.matriculationNumber.toLowerCase() ===
          student.matriculationNumber.toLowerCase() && !item.seeded,
    ) ??
    records.find(
      (item) =>
        item.matriculationNumber.toLowerCase() ===
        student.matriculationNumber.toLowerCase(),
    );
  const validate = () => {
    const next = validateTranscriptRequest({
      studentName: student.studentName,
      matriculationNumber: student.matriculationNumber,
      programme: student.programme,
      graduationYear: student.graduationYear,
      destinationInstitution: destination.institution,
      destinationDepartment: destination.department,
      destinationType: destination.destinationType,
      destinationCountry: destination.country,
      recipientEmail: destination.email,
      purpose: destination.purpose,
      applicationReference: destination.reference,
      referenceNotApplicable: destination.referenceNotApplicable,
    });
    if (step === 1) {
      delete next.destinationInstitution;
      delete next.destinationDepartment;
      delete next.destinationType;
      delete next.destinationCountry;
      delete next.recipientEmail;
      delete next.purpose;
      delete next.applicationReference;
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };
  const confirm = async () => {
    setError("");
    if (!validate()) return;
    try {
      const next = await onSubmit(student, destination);
      setResult(next);
      setStep(4);
    } catch (reason) {
      setError(errorText(reason));
    }
  };
  const fieldError = (key: string) =>
    errors[key] ? (
      <span className="field-error" role="alert">
        {errors[key]}
      </span>
    ) : null;
  return (
    <section className="content-card request-flow">
      <div className="flow-steps">
        <span className={step >= 1 ? "active" : ""}>
          1 <small>Your details</small>
        </span>
        <i />
        <span className={step >= 2 ? "active" : ""}>
          2 <small>Destination</small>
        </span>
        <i />
        <span className={step >= 3 ? "active" : ""}>
          3 <small>Review and pay</small>
        </span>
      </div>
      {step === 1 && (
        <div className="flow-panel">
          <span className="section-label">Step 1</span>
          <h2>Find your academic record</h2>
          <p>
            Enter the details exactly as they appear on the academic record.
            Payment can be accepted even if the university needs to locate or
            complete the record.
          </p>
          <div className="form-grid two">
            <div>
              <Field
                label="Full name"
                value={student.studentName}
                onChange={(value) => updateStudent("studentName", value)}
                placeholder="Amara Okafor"
              />
              {fieldError("studentName")}
            </div>
            <div>
              <Field
                label="Matriculation number"
                value={student.matriculationNumber}
                onChange={(value) =>
                  updateStudent("matriculationNumber", value)
                }
                placeholder="CFU-2026-0001"
              />
              {fieldError("matriculationNumber")}
            </div>
            <div>
              <Field
                label="Programme"
                value={student.programme}
                onChange={(value) => updateStudent("programme", value)}
                placeholder="BSc Computer Science"
              />
              {fieldError("programme")}
            </div>
            <div>
              <Field
                label="Graduation year"
                value={student.graduationYear}
                onChange={(value) => updateStudent("graduationYear", value)}
                placeholder="2026"
                inputMode="numeric"
              />
              {fieldError("graduationYear")}
            </div>
          </div>
          <div className="lookup-note">
            {candidate ? (
              <>
                <Check size={15} aria-hidden="true" /> A matching record is
                available. Its release status will be checked after payment.
              </>
            ) : (
              <>
                <CircleAlert size={15} aria-hidden="true" /> We’ll check the
                institutional record after payment. Missing records enter the
                Registry attention queue.
              </>
            )}
          </div>
          <button
            className="button button-primary"
            onClick={() => {
              if (validate()) setStep(2);
            }}
          >
            Continue to destination <ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
      )}
      {step === 2 && (
        <div className="flow-panel">
          <span className="section-label">Step 2</span>
          <h2>Where should it go?</h2>
          <p>
            Use any legitimate destination: a university, employer, credential
            evaluator or professional organization.
          </p>
          <div className="form-grid two">
            <label className="field-group">
              <span className="form-label">Destination type *</span>
              <select
                className="form-input"
                value={destination.destinationType}
                onChange={(event) =>
                  updateDestination("destinationType", event.target.value)
                }
              >
                <option>University</option>
                <option>Employer</option>
                <option>Credential evaluator</option>
                <option>Professional organization</option>
                <option>Other organization</option>
              </select>
              {fieldError("destinationType")}
            </label>
            <div>
              <Field
                label="Institution or organization"
                value={destination.institution}
                onChange={(value) => updateDestination("institution", value)}
                placeholder="University of Toronto"
              />
              {fieldError("destinationInstitution")}
            </div>
            <div>
              <Field
                label="Destination country"
                value={destination.country}
                onChange={(value) => updateDestination("country", value)}
                placeholder="Nigeria or Canada"
              />
              {fieldError("destinationCountry")}
            </div>
            <div>
              <Field
                label="Department or office"
                value={destination.department}
                onChange={(value) => updateDestination("department", value)}
                placeholder="Admissions office"
              />
              {!destination.department.trim() &&
              errors.destinationInstitution ? (
                <span className="field-error">
                  Enter the receiving office or department.
                </span>
              ) : null}
            </div>
            <div>
              <Field
                label="Official recipient email"
                value={destination.email}
                onChange={(value) => updateDestination("email", value)}
                placeholder="admissions@example.edu"
                type="email"
              />
              {fieldError("recipientEmail")}
            </div>
            <label className="field-group">
              <span className="form-label">Purpose *</span>
              <textarea
                className="form-input form-textarea"
                value={destination.purpose}
                onChange={(event) =>
                  updateDestination("purpose", event.target.value)
                }
                placeholder="Postgraduate admission"
                rows={3}
              />
              {fieldError("purpose")}
            </label>
            <div className="field-group">
              <span className="form-label">
                Application or recipient reference
              </span>
              <Field
                label=""
                value={
                  destination.referenceNotApplicable
                    ? "Not applicable"
                    : destination.reference
                }
                onChange={(value) => updateDestination("reference", value)}
                placeholder="APP-2026-0147"
                required={!destination.referenceNotApplicable}
              />
              {!destination.referenceNotApplicable && (
                <label className="check-row">
                  <input
                    type="checkbox"
                    checked={destination.referenceNotApplicable}
                    onChange={(event) =>
                      updateDestination(
                        "referenceNotApplicable",
                        event.target.checked,
                      )
                    }
                  />{" "}
                  <span>Not applicable</span>
                </label>
              )}
              {fieldError("applicationReference")}
            </div>
          </div>
          <div className="flow-actions">
            <button
              className="button button-secondary"
              onClick={() => setStep(1)}
            >
              Back
            </button>
            <button
              className="button button-primary"
              onClick={() => {
                if (validate()) setStep(3);
              }}
            >
              Review request <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
      {step === 3 && (
        <div className="flow-panel">
          <span className="section-label">Step 3</span>
          <h2>Review and pay</h2>
          <div className="review-summary">
            <div>
              <span>Student</span>
              <strong>
                {student.studentName}
                <br />
                {student.matriculationNumber}
              </strong>
            </div>
            <div>
              <span>Destination</span>
              <strong>
                {destination.institution}
                <br />
                {destination.department}, {destination.country}
              </strong>
            </div>
            <div>
              <span>Purpose</span>
              <strong>{destination.purpose}</strong>
            </div>
            <div>
              <span>Recipient email</span>
              <strong>{destination.email}</strong>
            </div>
            <div>
              <span>Application reference</span>
              <strong>
                {destination.referenceNotApplicable
                  ? "Not applicable"
                  : destination.reference}
              </strong>
            </div>
            <div>
              <span>Transcript fee</span>
              <strong>{formatNgn(TRANSCRIPT_FEE_NGN)}</strong>
            </div>
          </div>
          <p className="payment-disclosure">
            Demonstration payment only · no Naira settlement is connected.
          </p>
          {error && (
            <div className="inline-error" role="alert">
              <CircleAlert size={15} aria-hidden="true" /> {error}
            </div>
          )}
          <div className="flow-actions">
            <button
              className="button button-secondary"
              onClick={() => setStep(2)}
            >
              Back
            </button>
            <button
              className="button button-primary"
              disabled={busy}
              onClick={() => void confirm()}
            >
              {busy ? "Confirming request…" : "Confirm and pay"}
            </button>
          </div>
        </div>
      )}
      {step === 4 && (
        <div className="flow-complete">
          <span className="complete-icon">
            <Check size={25} aria-hidden="true" />
          </span>
          <span className="section-label">Request received</span>
          <h2>
            {result?.status === "delivered"
              ? "Your transcript is ready to travel."
              : "We’re processing your request."}
          </h2>
          <p>
            {result?.status === "delivered"
              ? "Your transcript is ready for delivery."
              : "Your transcript request is being processed. You will be notified once your transcript has been sent to the requested destination."}
          </p>
          {result && (
            <div className="reference-box">
              <span>Request reference</span>
              <strong>{institutionalRequestReference(result)}</strong>
              <small>
                {result.status === "delivered" ? "Sent" : "Processing"} ·{" "}
                {settlementLabel(result.settlement, result.paymentStatus)}
              </small>
              {result.paymentStatus !== "unpaid" && (
                <small>Payment recorded · demonstration only</small>
              )}
              {result.authorizationId && (
                <Link
                  className="button button-secondary button-small"
                  href={`/verify?reference=${result.authorizationId}`}
                >
                  <Search size={14} aria-hidden="true" /> Open verification
                </Link>
              )}
            </div>
          )}
          <button className="button button-secondary" onClick={onComplete}>
            View my requests
          </button>
        </div>
      )}
    </section>
  );
}

function RequestFlow({
  record,
  records,
  fee,
  busy,
  onSubmit,
  onComplete,
}: {
  record?: AcademicRecord;
  records: AcademicRecord[];
  fee: bigint;
  busy: boolean;
  onSubmit: GraduateProps["onSubmit"];
  onComplete: () => void;
}) {
  const [step, setStep] = useState(1);
  const [student, setStudent] = useState({
    studentName: record?.studentName ?? "",
    matriculationNumber: record?.matriculationNumber ?? "",
    programme: record?.programme ?? "",
    graduationYear: record?.graduationYear ?? "",
  });
  const [destination, setDestination] = useState<DeliveryDetails>({
    institution: "",
    department: "",
    email: "",
    reference: "",
    referenceNotApplicable: false,
    country: "Nigeria",
    destinationType: "University",
    purpose: "",
    method: "local-test-transport",
  });
  const [error, setError] = useState("");
  const [result, setResult] = useState<TranscriptRequest>();
  const updateStudent = (key: keyof typeof student, value: string) =>
    setStudent((old) => ({ ...old, [key]: value }));
  const updateDestination = (
    key: keyof DeliveryDetails,
    value: string | boolean,
  ) => setDestination((old) => ({ ...old, [key]: value }) as DeliveryDetails);
  const candidate = records.find(
    (item) =>
      item.matriculationNumber.toLowerCase() ===
      student.matriculationNumber.toLowerCase(),
  );
  const confirm = async () => {
    setError("");
    try {
      const next = await onSubmit(student, destination);
      setResult(next);
      setStep(4);
    } catch (reason) {
      setError(errorText(reason));
    }
  };
  return (
    <section className="content-card request-flow">
      <div className="flow-steps">
        <span className={step >= 1 ? "active" : ""}>
          1 <small>Student details</small>
        </span>
        <i />
        <span className={step >= 2 ? "active" : ""}>
          2 <small>Destination</small>
        </span>
        <i />
        <span className={step >= 3 ? "active" : ""}>
          3 <small>Review and pay</small>
        </span>
      </div>
      {step === 1 && (
        <div className="flow-panel">
          <span className="section-label">Step 1</span>
          <h2>Find your academic record</h2>
          <p>
            Enter the details exactly as they appear on the certified record.
            There is no separate availability enquiry.
          </p>
          <div className="form-grid two">
            <Field
              label="Full name"
              value={student.studentName}
              onChange={(value) => updateStudent("studentName", value)}
              placeholder="Amara Okafor"
            />
            <Field
              label="Matriculation number"
              value={student.matriculationNumber}
              onChange={(value) => updateStudent("matriculationNumber", value)}
              placeholder="CFU-2022-0147"
            />
            <Field
              label="Programme"
              value={student.programme}
              onChange={(value) => updateStudent("programme", value)}
              placeholder="BSc Computer Science"
            />
            <Field
              label="Graduation year"
              value={student.graduationYear}
              onChange={(value) => updateStudent("graduationYear", value)}
              placeholder="2026"
              inputMode="numeric"
            />
          </div>
          <div className="lookup-note">
            {candidate ? (
              <>
                <Check size={15} aria-hidden="true" /> A matching record is
                available. Eligibility will be checked after payment.
              </>
            ) : (
              <>
                <CircleAlert size={15} aria-hidden="true" /> The record will be
                checked after payment. Missing records enter the institution’s
                attention queue.
              </>
            )}
          </div>
          <button
            className="button button-primary"
            disabled={
              !student.studentName ||
              !student.matriculationNumber ||
              !student.programme ||
              !student.graduationYear
            }
            onClick={() => setStep(2)}
          >
            Continue to destination <ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
      )}
      {step === 2 && (
        <div className="flow-panel">
          <span className="section-label">Step 2</span>
          <h2>Where should it go?</h2>
          <div className="form-grid two">
            <Field
              label="Receiving institution or organization"
              value={destination.institution}
              onChange={(value) => updateDestination("institution", value)}
              placeholder="University of Lagos"
            />
            <Field
              label="Department or office"
              value={destination.department}
              onChange={(value) => updateDestination("department", value)}
              placeholder="Admissions office"
            />
            <Field
              label="Official recipient email"
              value={destination.email}
              onChange={(value) => updateDestination("email", value)}
              placeholder="admissions@example.edu"
              type="email"
            />
            <Field
              label="Application or evaluation reference"
              value={destination.reference}
              onChange={(value) => updateDestination("reference", value)}
              placeholder="APP-2026-0147"
              required={false}
            />
          </div>
          <div className="flow-actions">
            <button
              className="button button-secondary"
              onClick={() => setStep(1)}
            >
              Back
            </button>
            <button
              className="button button-primary"
              disabled={
                destination.institution.length < 3 ||
                destination.department.length < 2 ||
                !destination.email.includes("@")
              }
              onClick={() => setStep(3)}
            >
              Review request <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
      {step === 3 && (
        <div className="flow-panel">
          <span className="section-label">Step 3</span>
          <h2>Review and pay</h2>
          <div className="review-summary">
            <div>
              <span>Student</span>
              <strong>{student.studentName}</strong>
            </div>
            <div>
              <span>Destination</span>
              <strong>
                {destination.institution}
                <br />
                {destination.department}
              </strong>
            </div>
            <div>
              <span>Recipient email</span>
              <strong>{destination.email}</strong>
            </div>
            <div>
              <span>Transcript fee</span>
              <strong>{formatNgn(TRANSCRIPT_FEE_NGN)}</strong>
            </div>
          </div>
          <p className="payment-disclosure">
            Demonstration payment only · no Naira settlement is connected.
          </p>
          {error && (
            <div className="inline-error" role="alert">
              <CircleAlert size={15} aria-hidden="true" /> {error}
            </div>
          )}
          <div className="flow-actions">
            <button
              className="button button-secondary"
              onClick={() => setStep(2)}
            >
              Back
            </button>
            <button
              className="button button-primary"
              disabled={busy}
              onClick={() => void confirm()}
            >
              {busy ? "Processing…" : "Confirm and pay"}
            </button>
          </div>
        </div>
      )}
      {step === 4 && (
        <div className="flow-complete">
          <span className="complete-icon">
            <Check size={25} aria-hidden="true" />
          </span>
          <span className="section-label">Request received</span>
          <h2>
            {result?.status === "delivered"
              ? "Your transcript is ready to travel."
              : "We’re processing your request."}
          </h2>
          <p>
            {result?.status === "delivered"
              ? "Your transcript is ready for delivery."
              : "Your transcript request is being processed. You will be notified once your transcript has been sent to the requested destination."}
          </p>
          {result && (
            <div className="reference-box">
              <span>Request reference</span>
              <strong>{institutionalRequestReference(result)}</strong>
              <small>
                {result.status === "delivered" ? "Sent" : "Processing"} ·{" "}
                {settlementLabel(result.settlement, result.paymentStatus)}
              </small>
              {result.paymentStatus !== "unpaid" && (
                <small>Payment recorded · demonstration only</small>
              )}
              {result.authorizationId && (
                <Link
                  className="button button-secondary button-small"
                  href={`/verify?reference=${result.authorizationId}`}
                >
                  <Search size={14} aria-hidden="true" /> Open verification
                </Link>
              )}
            </div>
          )}
          <button className="button button-secondary" onClick={onComplete}>
            View my requests
          </button>
        </div>
      )}
    </section>
  );
}
function Field({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  required = true,
  inputMode,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  type?: string;
  required?: boolean;
  inputMode?: "numeric" | "email";
}) {
  return (
    <label className="field-group">
      <span className="form-label">
        {label}
        {required && <span aria-hidden="true"> *</span>}
      </span>
      <input
        className="form-input"
        type={type}
        inputMode={inputMode}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        required={required}
      />
    </label>
  );
}
function RequestList({
  requests,
  onReportIssue,
}: {
  requests: TranscriptRequest[];
  onReportIssue: (request: TranscriptRequest) => void;
}) {
  return (
    <section className="content-card request-list">
      <CardTitle title="Request history" eyebrow="Your transcript requests" />
      {requests.length ? (
        requests.map((request) => (
          <article className="request-history-row" key={request.requestId}>
            <span className="request-status-icon">
              {request.status === "delivered" ? (
                <Check size={17} aria-hidden="true" />
              ) : (
                <Send size={17} aria-hidden="true" />
              )}
            </span>
            <div className="request-history-copy">
              <strong>{request.recipientInstitution}</strong>
              <small>
                {request.recipientDepartment} · {institutionalRequestReference(request)} ·{" "}
                {dateLabel(request.createdAt)} ·{" "}
                {elapsed(request.createdAt)} ago
              </small>
              <p>{graduateStatusCopy(request)}</p>
            </div>
            <Badge
              good={request.status === "delivered"}
              warning={request.status === "action_required"}
            >
              {request.status === "delivered" ? "Sent" : "Processing"}
            </Badge>
            {request.status === "delivered" && (
              <button
                className="button button-secondary button-small"
                onClick={() => onReportIssue(request)}
              >
                Report an issue
              </button>
            )}
          </article>
        ))
      ) : (
        <Empty
          title="No requests yet"
          copy="When you request a transcript, its status and receipt will appear here."
        />
      )}
    </section>
  );
}
function ReceiptPage({ requests }: { requests: TranscriptRequest[] }) {
  const paid = requests.filter((request) => request.paymentStatus !== "unpaid");
  return (
    <>
      <Heading
        title="Receipts"
        copy="Your transcript payment and request references."
      />
      {paid.length ? (
        <section className="content-card request-list">
          {paid.map((request) => (
            <div className="request-history-row" key={request.requestId}>
              <span className="request-status-icon">
                <ReceiptText size={17} aria-hidden="true" />
              </span>
              <div className="request-history-copy">
                <strong>{request.recipientInstitution}</strong>
                <small>
                  {dateLabel(request.createdAt)} ·{" "}
                  {institutionalRequestReference(request)} ·{" "}
                  {settlementLabel(request.settlement, request.paymentStatus)}
                </small>
              </div>
              <strong>
                {formatNgn(request.displayAmountNgn ?? TRANSCRIPT_FEE_NGN)}
              </strong>
              <Badge good>
                {request.paymentStatus === "local_test_confirmed"
                  ? "Demonstration"
                  : "Recorded"}
              </Badge>
            </div>
          ))}
        </section>
      ) : (
        <Empty
          title="No receipts yet"
          copy="A receipt is created after a confirmed request payment."
        />
      )}
    </>
  );
}
function ProfilePage() {
  return (
    <>
      <Heading
        title="Profile"
        copy="Your profile helps prepare transcript requests for the right recipient."
      />
      <section className="content-card settings-list">
        <div className="setting-row">
          <span className="setting-icon">
            <ShieldCheck size={18} aria-hidden="true" />
          </span>
          <div>
            <strong>Transcript access</strong>
            <p>
              Your transcript access is protected and available only through
              the verification process.
            </p>
          </div>
          <Badge good>Protected</Badge>
        </div>
        <div className="setting-row">
          <span className="setting-icon">
            <GraduationCap size={18} aria-hidden="true" />
          </span>
          <div>
            <strong>University</strong>
            <p>Cedarfield University · fictional local demonstration</p>
          </div>
          <Badge>Local</Badge>
        </div>
      </section>
    </>
  );
}
function HistoryPanel({ history }: { history: CredentialHistoryItem[] }) {
  return (
    <section className="content-card credential-history">
      <CardTitle title="Credential activity" eyebrow="Accountability record" />
      <p className="history-intro">
        Registration, certification, correction, withdrawal and delivery events
        are preserved in the record history.
      </p>
      {history.map((item, index) => (
        <div
          className="history-event"
          key={`${item.transactionHash ?? item.kind}-${item.blockNumber}-${index}`}
        >
          <span className="history-check">
            <Check size={14} aria-hidden="true" />
          </span>
          <div>
            <strong>{item.title}</strong>
            <p>{item.detail}</p>
            <small>
              {item.timestamp
                ? new Date(Number(item.timestamp) * 1000).toLocaleString()
                : "Pending timestamp"}
              {item.version !== undefined
                ? ` · Version ${item.version.toString()}`
                : ""}
            </small>
          </div>
          {item.transactionHash &&
            explorerTransactionUrl(item.transactionHash) && (
              <a
                className="text-link"
                href={explorerTransactionUrl(item.transactionHash)}
                target="_blank"
                rel="noreferrer"
              >
                View
              </a>
            )}
        </div>
      ))}
    </section>
  );
}

function RecordDirectory({
  records,
  initialQuery,
  prefill,
  record,
  state,
  version,
  eligible,
  certified,
  revoked,
  busy,
  onIssue,
  onSelect,
  onCertify,
  onApprove,
  onRevoke,
  onCorrect,
}: {
  records: AcademicRecord[];
  initialQuery?: string;
  prefill?: {
    studentName: string;
    matriculationNumber: string;
    programme: string;
    graduationYear: string;
  };
  record?: AcademicRecord;
  state: number;
  version: number;
  eligible: boolean;
  certified: boolean;
  revoked: boolean;
  busy: boolean;
  onIssue: (draft: RecordDraft) => Promise<void>;
  onSelect: (id: Hex) => void;
  onCertify: (record: AcademicRecord) => Promise<void>;
  onApprove: (roleName: string) => Promise<void>;
  onRevoke: () => Promise<void>;
  onCorrect: (record: AcademicRecord, graduationYear: string) => Promise<void>;
}) {
  const stored = readListState("transcripta.records.table");
  const [creating, setCreating] = useState(Boolean(prefill));
  const [query, setQuery] = useState(initialQuery ?? stored.query ?? "");
  const [page, setPage] = useState(stored.page ?? 1);
  const [pageSize, setPageSize] = useState(stored.pageSize ?? 25);
  const filtered = records.filter((item) =>
    [
      item.studentName,
      item.matriculationNumber,
      item.programme,
      item.graduationYear,
    ]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  const visible = filtered.slice((page - 1) * pageSize, page * pageSize);
  useEffect(() => {
    setPage(1);
  }, [query, pageSize]);
  useEffect(() => {
    if (prefill) setCreating(true);
  }, [prefill]);
  useEffect(() => {
    writeListState("transcripta.records.table", { query, page, pageSize });
  }, [query, page, pageSize]);
  return (
    <>
      <Heading
        title="Academic records"
        copy="Register existing approved records, preserve their evidence and certify them once for routine delivery."
        action={
          <button
            className="button button-primary"
            onClick={() => setCreating((value) => !value)}
          >
            <Plus size={16} aria-hidden="true" />{" "}
            {creating ? "Close form" : "Register record"}
          </button>
        }
      />
      {creating && (
        <Creator
          prefill={prefill}
          existingRecords={records}
          onIssue={async (draft) => {
            await onIssue(draft);
            setCreating(false);
          }}
        />
      )}
      <section className="content-card directory-card">
        <div className="directory-toolbar">
          <label className="search-field">
            <Search size={16} aria-hidden="true" />
            <span className="sr-only">Search academic records</span>
            <input
              className="form-input"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search name, matriculation, programme or year"
            />
          </label>
          <span className="directory-count">
            {filtered.length} record{filtered.length === 1 ? "" : "s"}
          </span>
        </div>
        {visible.length ? (
          <div className="record-directory">
            {visible.map((item) => (
              <button
                className={
                  "directory-row" +
                  (item.credentialId === record?.credentialId
                    ? " selected-row"
                    : "")
                }
                key={item.credentialId}
                onClick={() => onSelect(item.credentialId)}
              >
                <span className="student-avatar">
                  {initials(item.studentName)}
                </span>
                <span className="directory-identity">
                  <strong>{item.studentName}</strong>
                  <small>
                    {item.matriculationNumber} · {item.programme} · Graduating{" "}
                    {item.graduationYear}
                  </small>
                </span>
                <Badge
                  good={
                    item.certification?.status === "certified" ||
                    item.recordStatus === "certified" ||
                    (item.credentialId === record?.credentialId && state === 7)
                  }
                >
                  {item.recordStatus === "revoked"
                    ? "Withdrawn"
                    : item.certification?.status === "certified" ||
                        item.recordStatus === "certified" ||
                        state === 7
                      ? "Certified"
                      : "Awaiting certification"}
                </Badge>
                <ChevronRight size={17} aria-hidden="true" />
              </button>
            ))}
          </div>
        ) : (
          <Empty
            title="No academic records"
            copy="Register one existing fictional record to begin the local workflow."
          />
        )}
        <Pagination
          page={page}
          pageSize={pageSize}
          total={filtered.length}
          onPage={setPage}
          onPageSize={setPageSize}
        />
      </section>
      {record && (
        <RecordDetail
          record={record}
          state={state}
          version={version}
          eligible={eligible}
          certified={certified}
          revoked={revoked}
          busy={busy}
          onCertify={onCertify}
          onApprove={onApprove}
          onRevoke={onRevoke}
          onCorrect={onCorrect}
        />
      )}
    </>
  );
}

type DeliveryTableRow = {
  key: string;
  studentName: string;
  matriculationNumber: string;
  requestRef: string;
  recipientInstitution: string;
  recipientDepartment: string;
  recipientEmail: string;
  payment: string;
  paymentDetail: string;
  status: string;
  statusGood: boolean;
  statusWarning: boolean;
  createdAt: string;
};
function InstitutionDeliveries({
  records,
  requests,
  fee: _fee,
  focusRequestId,
}: {
  records: AcademicRecord[];
  requests: TranscriptRequest[];
  fee: bigint;
  focusRequestId?: Hex;
}) {
  const stored = readListState("transcripta.deliveries.table");
  const [query, setQuery] = useState(stored.query ?? "");
  const [status, setStatus] = useState(stored.filter ?? "all");
  const [sort, setSort] = useState(stored.sort ?? "newest");
  const [page, setPage] = useState(stored.page ?? 1);
  const [pageSize, setPageSize] = useState(stored.pageSize ?? 25);
  const requestKeys = new Set(
    requests.map((item) => item.authorizationId?.toLowerCase()).filter(Boolean),
  );
  const requestRows: DeliveryTableRow[] = requests.map((request) => ({
    key: request.requestId,
    studentName: request.studentName,
    matriculationNumber: request.matriculationNumber,
    requestRef: institutionalRequestReference(request),
    recipientInstitution: request.recipientInstitution,
    recipientDepartment: request.recipientDepartment,
    recipientEmail: request.recipientEmail,
    payment:
      request.paymentStatus === "unpaid"
        ? "Unpaid"
        : formatNgn(request.displayAmountNgn ?? TRANSCRIPT_FEE_NGN),
    paymentDetail: settlementLabel(request.settlement, request.paymentStatus),
    status: requestStatusLabel(request.status),
    statusGood: request.status === "delivered",
    statusWarning: request.status === "action_required",
    createdAt: request.createdAt,
  }));
  const legacyRows: DeliveryTableRow[] = records.flatMap((item) =>
    item.deliveries
      .filter(
        (delivery) => !requestKeys.has(delivery.authorizationId.toLowerCase()),
      )
      .map((delivery) => ({
        key: delivery.authorizationId,
        studentName: item.studentName,
        matriculationNumber: item.matriculationNumber,
        requestRef: institutionalRequestReference({
          requestId: delivery.authorizationId,
          studentName: item.studentName,
          matriculationNumber: item.matriculationNumber,
          programme: item.programme,
          graduationYear: item.graduationYear,
          recipientInstitution: delivery.recipientInstitution,
          recipientDepartment:
            delivery.recipientDepartment ?? "Recipient office",
          recipientEmail: delivery.recipientEmail,
          applicationReference:
            delivery.applicationReference ?? "Not applicable",
          deliveryMethod: delivery.transport,
          status: "delivered",
          paymentStatus: "confirmed",
          paymentAmountWei: "0",
          retryCount: 0,
          createdAt: delivery.createdAt,
          updatedAt: delivery.createdAt,
          seeded: delivery.seeded,
        } as TranscriptRequest),
        recipientInstitution: delivery.recipientInstitution,
        recipientDepartment: delivery.recipientDepartment ?? "Recipient office",
        recipientEmail: delivery.recipientEmail,
        payment: formatNgn(TRANSCRIPT_FEE_NGN),
        paymentDetail: "Demonstration fee · no Naira settlement",
        status:
          delivery.relayStatus === "accepted" ? "Dispatched" : "Storage failed",
        statusGood: delivery.relayStatus === "accepted",
        statusWarning: delivery.relayStatus !== "accepted",
        createdAt: delivery.createdAt,
      })),
  );
  const allRows = [...requestRows, ...legacyRows];
  const normalizedQuery = query.trim().toLowerCase();
  const filtered = allRows.filter(
    (row) =>
      (!focusRequestId || row.key.toLowerCase() === focusRequestId.toLowerCase()) &&
      [
        row.studentName,
        row.matriculationNumber,
        row.requestRef,
        row.recipientInstitution,
        row.recipientEmail,
      ]
        .join(" ")
        .toLowerCase()
        .includes(normalizedQuery) &&
      (status === "all" ||
        (status === "delivered"
          ? row.status === "Delivered"
          : status === "action_required"
            ? row.status === "Action required"
            : row.status.toLowerCase().includes(status))),
  );
  const sorted = [...filtered].sort((a, b) =>
    sort === "oldest"
      ? new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      : new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
  const visible = sorted.slice((page - 1) * pageSize, page * pageSize);
  useEffect(() => {
    setPage(1);
  }, [query, status, sort, pageSize]);
  useEffect(() => {
    writeListState("transcripta.deliveries.table", {
      query,
      filter: status,
      sort,
      page,
      pageSize,
    });
  }, [query, status, sort, page, pageSize]);
  return (
    <>
      <Heading
        title="Transcript deliveries"
        copy="Track paid requests, delivery progress and recipient access in one place."
      />
      <section className="content-card">
        <div className="table-toolbar">
          <label className="search-field">
            <Search size={16} aria-hidden="true" />
            <span className="sr-only">Search transcript deliveries</span>
            <input
              className="form-input"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search graduate, request or destination"
            />
          </label>
          <select
            aria-label="Filter delivery status"
            className="form-input"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            <option value="all">All statuses</option>
            <option value="delivered">Delivered</option>
            <option value="action_required">Requires attention</option>
            <option value="processing">Processing</option>
          </select>
          <select
            aria-label="Sort deliveries"
            className="form-input"
            value={sort}
            onChange={(event) => setSort(event.target.value)}
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
          </select>
        </div>
        {visible.length ? (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Graduate</th>
                  <th>Destination</th>
                  <th>Request</th>
                  <th>Payment</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((row) => (
                  <tr key={row.key}>
                    <td>
                      <strong>{row.studentName}</strong>
                      <small>{row.matriculationNumber}</small>
                    </td>
                    <td>
                      <strong>{row.recipientInstitution}</strong>
                      <small>
                        {row.recipientDepartment} · {row.recipientEmail}
                      </small>
                    </td>
                    <td>
                      <small>{row.requestRef}</small>
                      <small>{dateLabel(row.createdAt)}</small>
                    </td>
                    <td>
                      <strong>{row.payment}</strong>
                      <small>{row.paymentDetail}</small>
                    </td>
                    <td>
                      <Badge good={row.statusGood} warning={row.statusWarning}>
                        {row.status}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty
            title="No transcript deliveries"
            copy="Paid requests will appear here after payment and processing."
          />
        )}
        <Pagination
          page={page}
          pageSize={pageSize}
          total={sorted.length}
          onPage={setPage}
          onPageSize={setPageSize}
        />
      </section>
    </>
  );
}

function AttentionQueue({
  requests,
  records,
  selectedIssue,
  selectedRequestId,
  presentationReplayRequest,
  onSelectIssue,
  onOpenIssueRecords,
  onRetryDelivery,
  onUpdateDestination,
}: {
  requests: TranscriptRequest[];
  records: AcademicRecord[];
  selectedIssue?: RequestIssue;
  selectedRequestId?: Hex;
  presentationReplayRequest?: TranscriptRequest;
  onSelectIssue: (issue?: RequestIssue, requestId?: Hex) => void;
  onOpenIssueRecords: (
    request: TranscriptRequest,
    action: IssueRecordAction,
  ) => void;
  onRetryDelivery: (request: TranscriptRequest) => Promise<void>;
  onUpdateDestination: (
    request: TranscriptRequest,
    destination: DeliveryDetails,
  ) => Promise<void>;
}) {
  const open = requests.filter((item) => item.status === "action_required");
  const selected = selectedIssue
    ? open.filter(
        (item) =>
          item.issue === selectedIssue &&
          (!selectedRequestId ||
            item.requestId.toLowerCase() === selectedRequestId.toLowerCase()),
      )
    : [];
  const stored = readListState("transcripta.attention.table");
  const [query, setQuery] = useState(stored.query ?? "");
  const [category, setCategory] = useState(stored.filter ?? "all");
  const [sort, setSort] = useState(stored.sort ?? "newest");
  const [page, setPage] = useState(stored.page ?? 1);
  const [pageSize, setPageSize] = useState(stored.pageSize ?? 25);
  const categories = [
    "academic_record_not_found",
    "academic_record_incomplete",
    "academic_record_awaiting_certification",
    "academic_record_discrepancy",
    "unresolved_delivery_failure",
    "destination_correction_requested",
  ] as RequestIssue[];
  const normalizedQuery = query.trim().toLowerCase();
  const filtered = open.filter(
    (item) =>
      [
        item.studentName,
        item.matriculationNumber,
        item.requestId,
        requestIssueLabel(item.issue),
      ]
        .join(" ")
        .toLowerCase()
        .includes(normalizedQuery) &&
      (category === "all" || item.issue === category),
  );
  const sorted = [...filtered].sort((a, b) =>
    sort === "oldest"
      ? new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      : new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
  const visible = sorted.slice((page - 1) * pageSize, page * pageSize);
  useEffect(() => {
    setPage(1);
  }, [query, category, sort, pageSize]);
  useEffect(() => {
    writeListState("transcripta.attention.table", {
      query,
      filter: category,
      sort,
      page,
      pageSize,
    });
  }, [query, category, sort, page, pageSize]);
  if (selectedIssue)
    return (
      <AttentionIssueDetail
        issue={selectedIssue}
        requests={selected}
        onBack={() => onSelectIssue(undefined)}
        onOpenIssueRecords={onOpenIssueRecords}
        onRetryDelivery={onRetryDelivery}
        onUpdateDestination={onUpdateDestination}
        readOnly={Boolean(presentationReplayRequest)}
      />
    );
  return (
    <>
      <Heading
        title="Requires attention"
        copy="Resolve the underlying record or delivery issue. The original paid request remains in place and resumes automatically when the cause is corrected."
      />
      <section className="content-card attention-table">
        <div className="table-toolbar">
          <label className="search-field">
            <Search size={16} aria-hidden="true" />
            <span className="sr-only">Search exceptions</span>
            <input
              className="form-input"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search graduate, matriculation or request"
            />
          </label>
          <select
            aria-label="Filter exception category"
            className="form-input"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            <option value="all">All issue categories</option>
            {categories.map((item) => (
              <option key={item} value={item}>
                {requestIssueLabel(item)}
              </option>
            ))}
          </select>
          <select
            aria-label="Sort exception queue"
            className="form-input"
            value={sort}
            onChange={(event) => setSort(event.target.value)}
          >
            <option value="oldest">Waiting longest</option>
            <option value="newest">Most recent</option>
          </select>
        </div>
        {visible.length ? (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Graduate</th>
                  <th>Matriculation</th>
                  <th>Request</th>
                  <th>Issue</th>
                  <th>Waiting</th>
                  <th>Review</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((request) => (
                  <tr key={request.requestId}>
                    <td>
                      <strong>{request.studentName}</strong>
                    </td>
                    <td>
                      <small>{request.matriculationNumber}</small>
                    </td>
                    <td>
                      <small>{institutionalRequestReference(request)}</small>
                      <small>
                        {request.paymentStatus === "local_test_confirmed"
                          ? "Demonstration payment"
                          : request.paymentStatus}
                      </small>
                    </td>
                    <td>
                      <Badge warning>{requestIssueLabel(request.issue)}</Badge>
                      <small>
                        {requestIssueDescription(
                          request.issue,
                          request.issueDetail,
                        )}
                      </small>
                    </td>
                    <td>
                      <strong>{elapsed(request.createdAt)}</strong>
                      <small>{dateLabel(request.createdAt)}</small>
                    </td>
                    <td>
                      <button
                        className="button button-secondary button-small"
                        onClick={() =>
                          onSelectIssue(request.issue, request.requestId)
                        }
                      >
                        Review <ChevronRight size={14} aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty
            title="No outstanding exceptions"
            copy={
              records.length +
              " academic record" +
              (records.length === 1 ? " is" : "s are") +
              " available and no request requires attention."
            }
          />
        )}
        <Pagination
          page={page}
          pageSize={pageSize}
          total={sorted.length}
          onPage={setPage}
          onPageSize={setPageSize}
        />
      </section>
    </>
  );
}

function RevenuePage({
  requests,
  fee: _fee,
}: {
  requests: TranscriptRequest[];
  fee: bigint;
}) {
  const paid = requests.filter((item) => item.paymentStatus !== "unpaid");
  const total = paid.reduce(
    (sum, item) => sum + (item.displayAmountNgn ?? TRANSCRIPT_FEE_NGN),
    0,
  );
  const stored = readListState("transcripta.revenue.table");
  const [query, setQuery] = useState(stored.query ?? "");
  const [status, setStatus] = useState(stored.filter ?? "all");
  const [sort, setSort] = useState(stored.sort ?? "newest");
  const [page, setPage] = useState(stored.page ?? 1);
  const [pageSize, setPageSize] = useState(stored.pageSize ?? 25);
  const filtered = paid.filter(
    (item) =>
      [item.studentName, item.recipientInstitution, item.requestId]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()) &&
      (status === "all" || item.paymentStatus === status),
  );
  const sorted = [...filtered].sort((a, b) =>
    sort === "oldest"
      ? new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      : new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
  const visible = sorted.slice((page - 1) * pageSize, page * pageSize);
  useEffect(() => {
    setPage(1);
  }, [query, status, sort, pageSize]);
  useEffect(() => {
    writeListState("transcripta.revenue.table", {
      query,
      filter: status,
      sort,
      page,
      pageSize,
    });
  }, [query, status, sort, page, pageSize]);
  const exportReport = () => {
    const escapeCsv = (value: string) =>
      '"' + value.replaceAll('"', '""') + '"';
    const csv = [
      [
        "Request reference",
        "Graduate",
        "Destination",
        "Date",
        "Amount (NGN)",
        "Status",
        "Settlement",
      ],
      ...sorted.map((item) =>
        [
          institutionalRequestReference(item),
          item.studentName,
          item.recipientInstitution,
          dateLabel(item.createdAt),
          String(item.displayAmountNgn ?? TRANSCRIPT_FEE_NGN),
          item.paymentStatus,
          settlementLabel(item.settlement, item.paymentStatus),
        ].map(escapeCsv),
      ),
    ]
      .map((row) => row.join(","))
      .join("\n");
    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "transcripta-revenue-report.csv";
    link.click();
    URL.revokeObjectURL(url);
  };
  return (
    <>
      <Heading
        title="Revenue"
        copy="Transcript fees configured by Cedarfield University, with demonstration history clearly separated from real Naira settlement."
      />
      <section className="demo-note">
        Fictional demonstration entries · no payment or Naira settlement occurred
      </section>
      <section className="metric-grid three">
        <Metric
          value={formatNgn(total)}
          label="Illustrative fees"
          note="Fictional requests · NGN"
          icon={<ReceiptText size={16} aria-hidden="true" />}
        />
        <Metric
          value={String(paid.length)}
          label="Example requests"
          note="Fictional history"
          icon={<CreditCard size={16} aria-hidden="true" />}
        />
        <Metric
          value={formatNgn(TRANSCRIPT_FEE_NGN)}
          label="Configured fee"
          note="Per delivery · NGN"
          icon={<WalletCards size={16} aria-hidden="true" />}
        />
      </section>
      <section className="content-card">
        <CardTitle
          title="Payment history"
          eyebrow="Institution revenue"
          action={
            <button
              className="button button-secondary button-small"
              onClick={exportReport}
            >
              <Download size={14} aria-hidden="true" /> Export CSV
            </button>
          }
        />
        <div className="table-toolbar">
          <label className="search-field">
            <Search size={16} aria-hidden="true" />
            <span className="sr-only">Search payment history</span>
            <input
              className="form-input"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search graduate, request or destination"
            />
          </label>
          <select
            aria-label="Filter payment status"
            className="form-input"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            <option value="all">All payment statuses</option>
            <option value="local_test_confirmed">Local test</option>
            <option value="confirmed">Confirmed</option>
          </select>
          <select
            aria-label="Sort payment history"
            className="form-input"
            value={sort}
            onChange={(event) => setSort(event.target.value)}
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
          </select>
        </div>
        {visible.length ? (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Reference</th>
                  <th>Graduate</th>
                  <th>Destination</th>
                  <th>Date</th>
                  <th>Amount</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((item) => (
                  <tr key={item.requestId}>
                    <td>
                      <small>{institutionalRequestReference(item)}</small>
                    </td>
                    <td>
                      <strong>{item.studentName}</strong>
                      <small>{item.matriculationNumber}</small>
                    </td>
                    <td>
                      <strong>{item.recipientInstitution}</strong>
                      <small>{item.recipientDepartment}</small>
                    </td>
                    <td>
                      <small>{dateLabel(item.createdAt)}</small>
                    </td>
                    <td>
                      <strong>
                        {formatNgn(item.displayAmountNgn ?? TRANSCRIPT_FEE_NGN)}
                      </strong>
                      <small>
                        {settlementLabel(item.settlement, item.paymentStatus)}
                      </small>
                    </td>
                    <td>
                      <Badge good>
                        {item.paymentStatus === "local_test_confirmed"
                          ? "Demonstration"
                          : "Recorded"}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty
            title="No payments yet"
            copy="Payments will appear here after a graduate confirms a request."
          />
        )}
        <Pagination
          page={page}
          pageSize={pageSize}
          total={sorted.length}
          onPage={setPage}
          onPageSize={setPageSize}
        />
      </section>
    </>
  );
}

function SettingsPage() {
  return (
    <>
      <Heading
        title="Settings"
        copy="Institutional access, record privacy and service configuration."
      />
      <section className="content-card settings-list">
        <div className="setting-row">
          <span className="setting-icon">
            <Building2 size={18} aria-hidden="true" />
          </span>
          <div>
            <strong>Cedarfield University</strong>
            <p>
              Fictional demonstration institution · identity and academic
              records are isolated to this workspace.
            </p>
          </div>
          <Badge>Demo</Badge>
        </div>
        <div className="setting-row">
          <span className="setting-icon">
            <WalletCards size={18} aria-hidden="true" />
          </span>
          <div>
            <strong>Operating currency and transcript fee</strong>
            <p>
              ₦15,000 per destination · NGN (₦) · demonstration payments only;
              no Naira settlement is connected.
            </p>
          </div>
          <Badge>Configured</Badge>
        </div>
        <div className="setting-row">
          <span className="setting-icon">
            <Users size={18} aria-hidden="true" />
          </span>
          <div>
            <strong>Staff access</strong>
            <p>
              Registry, Head of Department, Dean and Registrar identities are
              authenticated separately in the local demonstration.
            </p>
          </div>
          <Badge good>Protected</Badge>
        </div>
        <div className="setting-row">
          <span className="setting-icon">
            <ShieldCheck size={18} aria-hidden="true" />
          </span>
          <div>
            <strong>Delivery preferences</strong>
            <p>
              Delivery copies are retained through two local storage replicas,
              with transcript content protected throughout the process.
            </p>
          </div>
          <Badge good>Active</Badge>
        </div>
      </section>
    </>
  );
}
