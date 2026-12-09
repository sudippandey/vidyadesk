import { NextResponse } from "next/server";
import {
  GetSuperAdminSessionResponse,
  LoginSuperAdminBody,
  LoginSuperAdminResponse,
} from "@workspace/api-zod";
import { clearSessionCookie, readSession, setSessionCookie } from "@/server/session";
import { clearAttempts, isRateLimited, jsonError, recordFailedAttempt, requesterKey, superAdminPin } from "@/server/api-utils";

export async function GET() {
  const session = await readSession();
  if (session?.role !== "superadmin") return jsonError("Super admin session required.", 401);
  return NextResponse.json(GetSuperAdminSessionResponse.parse({ authenticated: true, role: "superadmin" }));
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = LoginSuperAdminBody.safeParse(body);
  if (!parsed.success) return jsonError("Enter the four-digit super admin PIN.", 400);

  const ip = requesterKey(request);
  if (isRateLimited("superadmin", ip)) {
    return jsonError("Too many attempts. Try again in 15 minutes.", 429);
  }

  if (parsed.data.pin !== superAdminPin()) {
    recordFailedAttempt("superadmin", ip);
    return jsonError("Incorrect PIN.", 401);
  }

  clearAttempts("superadmin", ip);
  const response = NextResponse.json(LoginSuperAdminResponse.parse({ authenticated: true, role: "superadmin" }));
  setSessionCookie(response, { role: "superadmin" });
  return response;
}
