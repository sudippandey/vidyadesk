import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const COOKIE_NAME = "school_session";
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

export type SchoolSession =
  | { role: "superadmin"; expiresAt: number }
  | { role: "school_admin"; schoolId: number; expiresAt: number };

type NewSchoolSession = { role: "superadmin" } | { role: "school_admin"; schoolId: number };

function secret(): string {
  const value = process.env.SESSION_SECRET;
  if (!value) throw new Error("SESSION_SECRET must be set to sign school sessions.");
  return value;
}

function signature(value: string): string {
  return createHmac("sha256", secret()).update(value).digest("base64url");
}

function cookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: SESSION_TTL_MS / 1000,
  };
}

export function setSessionCookie(response: NextResponse, session: NewSchoolSession): void {
  const payload = Buffer.from(
    JSON.stringify({ ...session, expiresAt: Date.now() + SESSION_TTL_MS }),
  ).toString("base64url");
  response.cookies.set(COOKIE_NAME, `${payload}.${signature(payload)}`, cookieOptions());
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(COOKIE_NAME, "", { ...cookieOptions(), maxAge: 0 });
}

export async function readSession(): Promise<SchoolSession | null> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (!token) return null;
  const separator = token.lastIndexOf(".");
  if (separator <= 0) return null;
  const payload = token.slice(0, separator);
  let suppliedSignature: Buffer;
  let expectedSignature: Buffer;
  try {
    suppliedSignature = Buffer.from(token.slice(separator + 1), "base64url");
    expectedSignature = Buffer.from(signature(payload), "base64url");
  } catch {
    return null;
  }
  if (
    suppliedSignature.length !== expectedSignature.length ||
    !timingSafeEqual(suppliedSignature, expectedSignature)
  ) {
    return null;
  }
  try {
    const parsed: unknown = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!parsed || typeof parsed !== "object") return null;
    const value = parsed as Record<string, unknown>;
    if (typeof value.expiresAt !== "number" || value.expiresAt <= Date.now()) return null;
    if (value.role === "superadmin") return { role: "superadmin", expiresAt: value.expiresAt };
    if (
      value.role === "school_admin" &&
      typeof value.schoolId === "number" &&
      Number.isInteger(value.schoolId) &&
      value.schoolId > 0
    ) {
      return { role: "school_admin", schoolId: value.schoolId, expiresAt: value.expiresAt };
    }
    return null;
  } catch {
    return null;
  }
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
