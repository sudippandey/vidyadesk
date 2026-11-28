import {
  createHmac,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import type { Request, Response } from "express";

const COOKIE_NAME = "school_session";
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const SESSION_SECRET = process.env.SESSION_SECRET;

if (!SESSION_SECRET) {
  throw new Error("SESSION_SECRET must be set to sign school sessions.");
}

export type SchoolSession =
  | { role: "superadmin"; expiresAt: number }
  | { role: "school_admin"; schoolId: number; expiresAt: number };

type NewSchoolSession =
  | { role: "superadmin" }
  | { role: "school_admin"; schoolId: number };

function signature(value: string): string {
  return createHmac("sha256", SESSION_SECRET!)
    .update(value)
    .digest("base64url");
}

export function setSchoolSession(
  response: Response,
  session: NewSchoolSession,
): void {
  const payload = Buffer.from(
    JSON.stringify({ ...session, expiresAt: Date.now() + SESSION_TTL_MS }),
  ).toString("base64url");
  response.cookie(COOKIE_NAME, `${payload}.${signature(payload)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api",
    maxAge: SESSION_TTL_MS,
  });
}

export function clearSchoolSession(response: Response): void {
  response.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api",
  });
}

export function readSchoolSession(request: Request): SchoolSession | null {
  const token: unknown = request.cookies?.[COOKIE_NAME];
  if (typeof token !== "string") return null;

  const separator = token.lastIndexOf(".");
  if (separator <= 0) return null;
  const payload = token.slice(0, separator);
  const suppliedSignature = Buffer.from(token.slice(separator + 1), "base64url");
  const expectedSignature = Buffer.from(signature(payload), "base64url");
  if (
    suppliedSignature.length !== expectedSignature.length ||
    !timingSafeEqual(suppliedSignature, expectedSignature)
  ) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    );
    if (!parsed || typeof parsed !== "object") return null;
    const value = parsed as Record<string, unknown>;
    if (
      typeof value.expiresAt !== "number" ||
      value.expiresAt <= Date.now()
    ) {
      return null;
    }
    if (value.role === "superadmin") {
      return { role: "superadmin", expiresAt: value.expiresAt };
    }
    if (
      value.role === "school_admin" &&
      typeof value.schoolId === "number" &&
      Number.isInteger(value.schoolId) &&
      value.schoolId > 0
    ) {
      return {
        role: "school_admin",
        schoolId: value.schoolId,
        expiresAt: value.expiresAt,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function requireSuperAdmin(
  request: Request,
  response: Response,
): boolean {
  const session = readSchoolSession(request);
  if (session?.role === "superadmin") return true;
  response.status(401).json({ error: "Super admin session required." });
  return false;
}

export function hashAdminPin(pin: string): string {
  const salt = randomBytes(16).toString("base64url");
  const hash = scryptSync(pin, salt, 64).toString("base64url");
  return `scrypt$${salt}$${hash}`;
}

export function verifyAdminPin(pin: string, storedHash: string): boolean {
  const [algorithm, salt, expectedHash] = storedHash.split("$");
  if (algorithm !== "scrypt" || !salt || !expectedHash) return false;

  const actual = scryptSync(pin, salt, 64);
  const expected = Buffer.from(expectedHash, "base64url");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
