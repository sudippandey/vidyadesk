import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import {
  GetSchoolAdminSessionResponse,
  LoginSchoolAdminBody,
  LoginSchoolAdminResponse,
} from "@workspace/api-zod";
import { schoolsTable } from "@workspace/db/schema";
import { getDb } from "@/server/db";
import { clearSessionCookie, readSession, setSessionCookie, verifyAdminPin } from "@/server/session";
import { clearAttempts, isRateLimited, jsonError, recordFailedAttempt, requesterKey } from "@/server/api-utils";

function adminSession(school: typeof schoolsTable.$inferSelect) {
  return {
    schoolId: school.id,
    schoolCode: school.schoolCode,
    schoolName: school.schoolName,
    address: school.address,
    logoBase64: school.logoBase64,
    academicYear: school.academicYear,
    isActive: school.isActive,
  };
}

export async function GET() {
  const session = await readSession();
  if (session?.role !== "school_admin") return jsonError("School admin session required.", 401);

  const db = getDb();
  const [school] = await db.select().from(schoolsTable).where(eq(schoolsTable.id, session.schoolId)).limit(1);
  if (!school) {
    const response = jsonError("School admin session expired.", 401);
    clearSessionCookie(response);
    return response;
  }
  if (!school.isActive) {
    const response = jsonError("Account Suspended - Contact Support", 403);
    clearSessionCookie(response);
    return response;
  }
  return NextResponse.json(GetSchoolAdminSessionResponse.parse(adminSession(school)));
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = LoginSchoolAdminBody.safeParse(body);
  if (!parsed.success) {
    return jsonError("Enter a school code, 10-digit phone, and 4-digit PIN.", 400);
  }

  const schoolCode = parsed.data.schoolCode.toUpperCase();
  const attemptKey = `${requesterKey(request)}:${schoolCode}`;
  if (isRateLimited("schooladmin", attemptKey)) {
    return jsonError("Too many attempts. Try again in 15 minutes.", 429);
  }

  const db = getDb();
  const [school] = await db.select().from(schoolsTable).where(eq(schoolsTable.schoolCode, schoolCode)).limit(1);
  if (!school) return jsonError("School code not found.", 404);
  if (!school.isActive) return jsonError("Account Suspended - Contact Support", 403);

  const pinMatches = verifyAdminPin(parsed.data.pin, school.adminPin);
  if (school.adminPhone !== parsed.data.phone || !pinMatches) {
    recordFailedAttempt("schooladmin", attemptKey);
    return jsonError("Incorrect phone number or PIN.", 401);
  }

  clearAttempts("schooladmin", attemptKey);
  const response = NextResponse.json(LoginSchoolAdminResponse.parse(adminSession(school)));
  setSessionCookie(response, { role: "school_admin", schoolId: school.id });
  return response;
}
