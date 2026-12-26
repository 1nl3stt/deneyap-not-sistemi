import { createHmac, timingSafeEqual } from "node:crypto";

const COOKIE_NAME = "notkanadi_admin";
const MAX_AGE = 60 * 60 * 8;

function secret() {
  const value = process.env.AUTH_SESSION_SECRET;
  if (!value || Buffer.byteLength(value, "utf8") < 32) {
    throw new Error("Admin oturum anahtarı yapılandırılmamış.");
  }
  return value;
}

function signature(payload: string) {
  return createHmac("sha256", secret()).update(payload).digest();
}

export function createAdminToken() {
  const payload = Buffer.from(JSON.stringify({
    admin: true,
    exp: Math.floor(Date.now() / 1000) + MAX_AGE,
  })).toString("base64url");
  return payload + "." + signature(payload).toString("base64url");
}

export function isAdminTokenValid(token?: string) {
  if (!token || token.length > 2048) return false;
  const [payload, supplied, extra] = token.split(".");
  if (!payload || !supplied || extra) return false;
  try {
    const actual = Buffer.from(supplied, "base64url");
    const expected = signature(payload);
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return false;
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return data.admin === true && typeof data.exp === "number" && data.exp > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}

export function adminCookieName() {
  return COOKIE_NAME;
}

export function adminCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict" as const,
    path: "/applications",
    maxAge: MAX_AGE,
  };
}

export function clearAdminCookieOptions() {
  return { ...adminCookieOptions(), maxAge: 0 };
}
