import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { NextResponse } from "next/server";
import {
  academicRecordIdentityKey,
  normalizeMatriculationNumber,
} from "../../../lib/academic-identity";

export const runtime = "nodejs";

type IdentityEntry = {
  institutionId: string;
  matriculationNumber: string;
  credentialId: string;
  status: "reserved" | "active";
  updatedAt: string;
};

const identityFile = () =>
  join(
    process.env.TRANSCRIPTA_ORCHESTRATION_DIR ??
      join(process.cwd(), ".local-orchestration"),
    "academic-record-identities.json",
  );

async function readEntries() {
  try {
    return JSON.parse(await readFile(identityFile(), "utf8")) as Record<
      string,
      IdentityEntry
    >;
  } catch {
    return {};
  }
}

async function writeEntries(entries: Record<string, IdentityEntry>) {
  const path = identityFile();
  await mkdir(dirname(path), { recursive: true });
  const temporary = `${path}.tmp`;
  await writeFile(temporary, JSON.stringify(entries), {
    encoding: "utf8",
    mode: 0o600,
  });
  await rename(temporary, path);
}

function validCredentialId(value: string) {
  return /^0x[0-9a-fA-F]{64}$/.test(value);
}

export async function POST(request: Request) {
  if (process.env.NODE_ENV === "production" || process.env.NEXT_PUBLIC_NETWORK_MODE !== "local") {
    return NextResponse.json(
      { error: "Local academic identity reservation is disabled in public mode." },
      { status: 403 },
    );
  }
  const body = (await request.json().catch(() => ({}))) as {
    action?: string;
    institutionId?: string;
    matriculationNumber?: string;
    credentialId?: string;
  };
  const institutionId = String(body.institutionId ?? "").trim();
  const matriculationNumber = normalizeMatriculationNumber(
    String(body.matriculationNumber ?? ""),
  );
  const credentialId = String(body.credentialId ?? "").toLowerCase();
  if (
    !institutionId ||
    !matriculationNumber ||
    !validCredentialId(credentialId)
  ) {
    return NextResponse.json(
      { error: "A valid institutional record identity is required." },
      { status: 400 },
    );
  }
  if (!["reserve", "commit", "release"].includes(body.action ?? "")) {
    return NextResponse.json(
      { error: "Unsupported academic record identity action." },
      { status: 400 },
    );
  }

  const key = academicRecordIdentityKey(institutionId, matriculationNumber);
  const entries = await readEntries();
  const existing = entries[key];
  if (body.action === "reserve") {
    if (existing && existing.credentialId !== credentialId) {
      return NextResponse.json(
        {
          error:
            "This institution already has an academic record for that matriculation number.",
          existing: {
            credentialId: existing.credentialId,
            matriculationNumber: existing.matriculationNumber,
            status: existing.status,
          },
        },
        { status: 409 },
      );
    }
    entries[key] = {
      institutionId,
      matriculationNumber,
      credentialId,
      status: existing?.status === "active" ? "active" : "reserved",
      updatedAt: new Date().toISOString(),
    };
    await writeEntries(entries);
    return NextResponse.json({
      accepted: true,
      identityKey: key,
      status: entries[key].status,
    });
  }

  if (body.action === "commit") {
    if (existing && existing.credentialId !== credentialId) {
      return NextResponse.json(
        { error: "The academic record identity is already assigned." },
        { status: 409 },
      );
    }
    entries[key] = {
      institutionId,
      matriculationNumber,
      credentialId,
      status: "active",
      updatedAt: new Date().toISOString(),
    };
    await writeEntries(entries);
    return NextResponse.json({
      accepted: true,
      identityKey: key,
      status: "active",
    });
  }

  if (
    existing?.credentialId === credentialId &&
    existing.status === "reserved"
  ) {
    delete entries[key];
    await writeEntries(entries);
  }
  return NextResponse.json({ accepted: true, identityKey: key });
}
