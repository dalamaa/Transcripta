import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { NextResponse } from "next/server";
import {
  validateTranscriptRequest,
  type TranscriptRequestInput,
} from "../../../lib/request-validation";

export const runtime = "nodejs";

const orchestrationDirectory = () =>
  process.env.TRANSCRIPTA_ORCHESTRATION_DIR ??
  join(process.cwd(), ".local-orchestration");

function localOrchestrationEnabled() {
  // The queue is a disposable local demonstration boundary. Public mode uses
  // direct CredentialVault delivery and must not expose this filesystem-backed
  // endpoint.
  return process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_NETWORK_MODE === "local";
}

function safeRequestId(value: string) {
  return /^0x[0-9a-fA-F]{64}$/.test(value) ? value.toLowerCase() : "";
}

function jobPath(requestId: string) {
  return join(orchestrationDirectory(), `${requestId}.json`);
}

async function readJob(requestId: string) {
  try {
    return JSON.parse(await readFile(jobPath(requestId), "utf8")) as Record<
      string,
      unknown
    >;
  } catch {
    return undefined;
  }
}

async function writeJob(requestId: string, job: Record<string, unknown>) {
  const directory = orchestrationDirectory();
  await mkdir(directory, { recursive: true });
  const temporaryPath = `${jobPath(requestId)}.tmp`;
  await writeFile(temporaryPath, JSON.stringify(job), {
    encoding: "utf8",
    mode: 0o600,
  });
  await rename(temporaryPath, jobPath(requestId));
}

/**
 * Server-side validation boundary for the graduate request form. The API does
 * not receive transcript contents, keys or payment credentials. Durable
 * payment and delivery state is recorded by CredentialVault after this check.
 */
export async function POST(request: Request) {
  if (process.env.NODE_ENV === "production") return NextResponse.json({ error: "Public request mutations are disabled." }, { status: 403 });
  const body = (await request
    .json()
    .catch(() => ({}))) as Partial<TranscriptRequestInput> & {
    action?: string;
    job?: Record<string, unknown>;
  };

  if (body.action === "enqueue-delivery") {
    if (!localOrchestrationEnabled()) {
      return NextResponse.json(
        { error: "Local delivery orchestration is disabled in public mode." },
        { status: 403 },
      );
    }
    const job = body.job;
    const requestId = safeRequestId(String(job?.requestId ?? ""));
    if (
      !requestId ||
      !job?.credentialId ||
      !job.destination ||
      !job.expectedVersion ||
      !job.keyId ||
      !job.authorizationId ||
      !job.envelope
    ) {
      return NextResponse.json(
        { error: "A complete local delivery job is required." },
        { status: 400 },
      );
    }
    const envelopeText = JSON.stringify(job.envelope);
    if (
      envelopeText.includes("privateKey") ||
      envelopeText.includes("appWrappedKey")
    ) {
      return NextResponse.json(
        {
          error:
            "The orchestration queue accepts ciphertext and recipient-bound envelope material only.",
        },
        { status: 400 },
      );
    }
    const existing = await readJob(requestId);
    if (existing)
      return NextResponse.json({
        accepted: true,
        duplicate: true,
        requestId,
        status: existing.status,
      });
    await writeJob(requestId, {
      ...job,
      requestId,
      status: "queued",
      attempts: 0,
      enqueuedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    return NextResponse.json({ accepted: true, requestId, status: "queued" });
  }

  const inputBody = body;
  const input: TranscriptRequestInput = {
    studentName: String(inputBody.studentName ?? ""),
    matriculationNumber: String(inputBody.matriculationNumber ?? ""),
    programme: String(inputBody.programme ?? ""),
    graduationYear: String(inputBody.graduationYear ?? ""),
    destinationInstitution: String(inputBody.destinationInstitution ?? ""),
    destinationDepartment: String(inputBody.destinationDepartment ?? ""),
    destinationType: String(inputBody.destinationType ?? ""),
    destinationCountry: String(inputBody.destinationCountry ?? ""),
    recipientEmail: String(inputBody.recipientEmail ?? ""),
    purpose: String(inputBody.purpose ?? ""),
    applicationReference: String(inputBody.applicationReference ?? ""),
    referenceNotApplicable: inputBody.referenceNotApplicable === true,
  };
  const errors = validateTranscriptRequest(input);
  if (Object.keys(errors).length)
    return NextResponse.json({ valid: false, errors }, { status: 422 });
  return NextResponse.json({ valid: true });
}

export async function GET(request: Request) {
  if (!localOrchestrationEnabled()) {
    return NextResponse.json(
      { error: "Local delivery orchestration is disabled in public mode." },
      { status: 403 },
    );
  }
  const requestId = safeRequestId(
    new URL(request.url).searchParams.get("requestId") ?? "",
  );
  if (!requestId)
    return NextResponse.json(
      { error: "A request reference is required." },
      { status: 400 },
    );
  const job = await readJob(requestId);
  if (!job) return NextResponse.json({ found: false, requestId });
  const { envelope: _envelope, ...publicJob } = job;
  return NextResponse.json({ found: true, job: publicJob });
}
