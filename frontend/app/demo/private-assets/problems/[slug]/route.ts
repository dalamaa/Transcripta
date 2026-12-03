import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const PRIVATE_PREVIEW_FLAG = "1";

const problemFiles: Record<string, string> = {
  "lost-opportunities": "lost-opportunities.download",
  "repetitive-processing": "repetitive-processing.download",
  "corruption-revenue-leakage": "corruption-revenue-leakage.download",
  "record-manipulation": "record-manipulation.download",
  "infrastructure-interruptions": "infrastructure-interruptions.download",
};

const isLoopback = (value: string | null) => {
  if (!value) return false;

  const normalized = value.trim().replace(/^\[/, "").replace(/\]$/, "");
  const host = normalized.includes(":")
    ? normalized
    : normalized.split(":", 1)[0];

  return host === "localhost" || host === "127.0.0.1" || host === "::1";
};

const requestHost = (request: Request) => {
  const host = request.headers.get("host")?.trim() ?? "";
  if (host.startsWith("[")) return host.slice(1, host.indexOf("]"));
  return host.split(":", 1)[0];
};

const notFound = () => new Response("Not found", { status: 404 });

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  if (
    process.env.NODE_ENV !== "development" ||
    process.env.TRANSCRIPTA_PRIVATE_PREVIEW !== PRIVATE_PREVIEW_FLAG
  ) {
    return notFound();
  }

  if (!isLoopback(requestHost(request))) return notFound();

  const forwardedFor = request.headers.get("x-forwarded-for")?.split(",")[0];
  const realIp = request.headers.get("x-real-ip");
  if ((forwardedFor && !isLoopback(forwardedFor)) || (realIp && !isLoopback(realIp))) {
    return notFound();
  }

  const { slug } = await params;
  const fileName = problemFiles[slug];
  if (!fileName) return notFound();

  const filePath = resolve(
    process.cwd(),
    "..",
    "private",
    "transcripta-presentation-problems",
    fileName,
  );

  try {
    const file = await readFile(filePath);
    return new Response(file, {
      headers: {
        "cache-control": "private, no-store",
        "content-type": "image/jpeg",
        "x-content-type-options": "nosniff",
        "x-robots-tag": "noindex, nofollow",
      },
    });
  } catch {
    return notFound();
  }
}
