import { NextResponse } from "next/server";
import { adminSessionValue, isAdminTokenValid } from "../../../../lib/admin-auth";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (process.env.NODE_ENV === "production") return NextResponse.json({ error: "Public administration is disabled." }, { status: 403 });
  const body = await request.json().catch(() => ({})) as { token?: string };
  if (!process.env.TRANSCRIPTA_ADMIN_TOKEN) return NextResponse.json({ error: "Administrator access is not configured for this environment." }, { status: 503 });
  if (!isAdminTokenValid(String(body.token ?? ""))) return NextResponse.json({ error: "Administrator authentication failed." }, { status: 401 });
  const response = NextResponse.json({ authenticated: true });
  response.cookies.set("transcripta-admin-session", adminSessionValue(), { httpOnly: true, sameSite: "lax", secure: false, path: "/admin", maxAge: 60 * 60 * 8 });
  return response;
}
