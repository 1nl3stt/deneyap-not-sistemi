import { createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "notkanadi_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 7;

export type SessionStudent = {
  id: string;
  sinif: string;
  ad_soyad: string;
};

type SessionPayload = SessionStudent & {
  exp: number;
};

function getSecret(): string {
  const secret = process.env.AUTH_SESSION_SECRET;
  if (!secret || Buffer.byteLength(secret, "utf8") < 32) {
    throw new Error("AUTH_SESSION_SECRET en az 32 bayt olmalıdır.");
  }
  return secret;
}

function sign(value: string): Buffer {
  return createHmac("sha256", getSecret()).update(value).digest();
}

export function createSessionToken(student: SessionStudent): string {
  const payload: SessionPayload = {
    ...student,
    exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${encoded}.${sign(encoded).toString("base64url")}`;
}

export function readSessionToken(token: string | undefined): SessionStudent | null {
  if (!token || token.length > 4096) return null;

  const parts = token.split(".");
  if (parts.length !== 2) return null;

  try {
    const [encoded, signature] = parts;
    const received = Buffer.from(signature, "base64url");
    const expected = sign(encoded);
    if (received.length !== expected.length || !timingSafeEqual(received, expected)) {
      return null;
    }

    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as Partial<SessionPayload>;
    if (
      typeof payload.id !== "string" ||
      typeof payload.sinif !== "string" ||
      typeof payload.ad_soyad !== "string" ||
      typeof payload.exp !== "number" ||
      payload.exp <= Math.floor(Date.now() / 1000)
    ) {
      return null;
    }

    return { id: payload.id, sinif: payload.sinif, ad_soyad: payload.ad_soyad };
  } catch {
    return null;
  }
}

export function getCookie(request: Request, name: string): string | undefined {
  const cookieHeader = request.headers.get("cookie");
  if (!cookieHeader) return undefined;

  for (const part of cookieHeader.split(";")) {
    const separator = part.indexOf("=");
    if (separator < 0) continue;
    if (part.slice(0, separator).trim() === name) {
      return part.slice(separator + 1).trim();
    }
  }
  return undefined;
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: SESSION_MAX_AGE,
  };
}

export function clearSessionCookieOptions() {
  return {
    ...sessionCookieOptions(),
    maxAge: 0,
  };
}
