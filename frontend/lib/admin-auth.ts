import { createHmac, timingSafeEqual } from "node:crypto";

const sessionMessage = "transcripta-admin-session-v1";

function configuredSecret() {
  return process.env.TRANSCRIPTA_ADMIN_TOKEN?.trim() || "";
}

export function isAdminTokenValid(token: string) {
  const secret = configuredSecret();
  if (!secret || !token) return false;
  const expected = Buffer.from(secret);
  const actual = Buffer.from(token);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export function adminSessionValue() {
  const secret = configuredSecret();
  return secret ? createHmac("sha256", secret).update(sessionMessage).digest("hex") : "";
}

export function isAdminSessionValid(value?: string) {
  const expected = adminSessionValue();
  if (!expected || !value) return false;
  const actual = Buffer.from(value);
  const expectedBytes = Buffer.from(expected);
  return actual.length === expectedBytes.length && timingSafeEqual(actual, expectedBytes);
}
