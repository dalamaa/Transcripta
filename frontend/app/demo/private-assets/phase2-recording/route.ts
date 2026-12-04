import { readFile, stat } from "node:fs/promises";
import { resolve } from "node:path";
import { NextResponse } from "next/server";

const PRIVATE_PREVIEW_FLAG = "1";
const RECORDING_FILE = "phase2-selene-okoro.mp4";

const isLoopback = (value: string | null) => {
  if (!value) return false;
  const normalized = value.trim().replace(/^\[/, "").replace(/\]$/, "");
  const host = normalized.includes(":") ? normalized : normalized.split(":", 1)[0];
  return host === "localhost" || host === "127.0.0.1" || host === "::1";
};

const requestHost = (request: Request) => {
  const host = request.headers.get("host")?.trim() ?? "";
  if (host.startsWith("[")) return host.slice(1, host.indexOf("]"));
  return host.split(":", 1)[0];
};

const notFound = () => new Response("Not found", { status: 404 });

const canReadPrivatePreview = (request: Request) => {
  if (
    process.env.NODE_ENV !== "development" ||
    process.env.TRANSCRIPTA_PRIVATE_PREVIEW !== PRIVATE_PREVIEW_FLAG ||
    !isLoopback(requestHost(request))
  ) {
    return false;
  }

  const forwardedFor = request.headers.get("x-forwarded-for")?.split(",")[0];
  const realIp = request.headers.get("x-real-ip");
  return !(forwardedFor && !isLoopback(forwardedFor)) && !(realIp && !isLoopback(realIp));
};

export async function GET(request: Request) {
  if (!canReadPrivatePreview(request)) return notFound();

  const filePath = resolve(process.cwd(), "..", "private", "real-browser-workflow", RECORDING_FILE);

  try {
    const [{ size }, file] = await Promise.all([stat(filePath), readFile(filePath)]);
    const range = request.headers.get("range");
    const commonHeaders = {
      "accept-ranges": "bytes",
      "cache-control": "private, no-store",
      "content-type": "video/mp4",
      "x-content-type-options": "nosniff",
      "x-robots-tag": "noindex, nofollow",
    };

    if (!range) {
      return new NextResponse(file, {
        headers: { ...commonHeaders, "content-length": String(size) },
      });
    }

    const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
    if (!match) return new Response("Range Not Satisfiable", { status: 416 });

    const requestedStart = match[1] ? Number(match[1]) : 0;
    const requestedEnd = match[2] ? Number(match[2]) : size - 1;
    const start = Math.max(0, requestedStart);
    const end = Math.min(size - 1, requestedEnd);
    if (start > end || start >= size) return new Response("Range Not Satisfiable", { status: 416 });

    const body = file.subarray(start, end + 1);
    return new NextResponse(body, {
      status: 206,
      headers: {
        ...commonHeaders,
        "content-length": String(body.byteLength),
        "content-range": `bytes ${start}-${end}/${size}`,
      },
    });
  } catch {
    return notFound();
  }
}
