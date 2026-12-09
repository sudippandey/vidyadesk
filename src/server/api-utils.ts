import { NextResponse } from "next/server";

export function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export function requesterKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "unknown";
  const real = request.headers.get("x-real-ip");
  return real?.trim() || "unknown";
}

const LOGO_LIMIT = 150 * 1024;
export function validLogo(value: string | null | undefined): boolean {
  if (!value) return true;
  return (
    value.length < LOGO_LIMIT &&
    /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]*={0,2}$/.test(value)
  );
}

export function isDuplicateCode(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "23505"
  );
}

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_LIMIT = 5;
type AttemptState = { attempts: number; resetAt: number };

function getStore(name: string): Map<string, AttemptState> {
  const g = globalThis as unknown as Record<string, Map<string, AttemptState> | undefined>;
  const key = `__vidyadesk_${name}`;
  if (!g[key]) g[key] = new Map<string, AttemptState>();
  return g[key]!;
}

export function isRateLimited(storeName: string, key: string, now = Date.now()): boolean {
  const attempts = getStore(storeName);
  const current = attempts.get(key);
  if (!current || current.resetAt <= now) {
    attempts.delete(key);
    return false;
  }
  return current.attempts >= LOGIN_LIMIT;
}

export function recordFailedAttempt(storeName: string, key: string, now = Date.now()): void {
  const attempts = getStore(storeName);
  const current = attempts.get(key);
  const next =
    current && current.resetAt > now ? current : { attempts: 0, resetAt: now + LOGIN_WINDOW_MS };
  next.attempts += 1;
  attempts.set(key, next);
}

export function clearAttempts(storeName: string, key: string): void {
  getStore(storeName).delete(key);
}

export function superAdminPin(): string {
  const configured = process.env.SUPER_ADMIN_PIN;
  if (configured && /^\d{4}$/.test(configured)) return configured;
  if (process.env.NODE_ENV === "production") {
    // In production require explicit config; avoid silent insecure default.
    if (!configured) throw new Error("SUPER_ADMIN_PIN must be set in production.");
    throw new Error("SUPER_ADMIN_PIN must be exactly 4 digits.");
  }
  return configured && /^\d{4}$/.test(configured) ? configured : "9999";
}
