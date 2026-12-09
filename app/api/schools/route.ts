import { NextResponse } from "next/server";
import { asc } from "drizzle-orm";
import {
  CreateSchoolBody,
  CreateSchoolResponse,
  ListSchoolsResponse,
} from "@workspace/api-zod";
import { schoolsTable } from "@workspace/db/schema";
import { getDb } from "@/server/db";
import { readSession, hashAdminPin } from "@/server/session";
import { isDuplicateCode, jsonError, validLogo } from "@/server/api-utils";

function schoolSummary(school: typeof schoolsTable.$inferSelect) {
  return {
    id: school.id,
    schoolCode: school.schoolCode,
    schoolName: school.schoolName,
    address: school.address,
    phone: school.phone,
    logoBase64: school.logoBase64,
    academicYear: school.academicYear,
    isActive: school.isActive,
  };
}

export async function GET() {
  const session = await readSession();
  if (session?.role !== "superadmin") return jsonError("Super admin session required.", 401);
  const db = getDb();
  const schools = await db.select().from(schoolsTable).orderBy(asc(schoolsTable.schoolName));
  return NextResponse.json(ListSchoolsResponse.parse(schools.map(schoolSummary)));
}

export async function POST(request: Request) {
  const session = await readSession();
  if (session?.role !== "superadmin") return jsonError("Super admin session required.", 401);

  const body = await request.json().catch(() => null);
  const parsed = CreateSchoolBody.safeParse(body);
  if (!parsed.success) {
    return jsonError("Please check the school details and try again.", 400);
  }
  if (!validLogo(parsed.data.logoBase64)) {
    return jsonError("The logo must be a JPEG, PNG, or WebP under 150KB.", 400);
  }

  try {
    const db = getDb();
    const [school] = await db
      .insert(schoolsTable)
      .values({
        schoolCode: parsed.data.schoolCode,
        schoolName: parsed.data.schoolName.trim(),
        address: parsed.data.address.trim(),
        phone: parsed.data.phone.trim(),
        logoBase64: parsed.data.logoBase64 ?? null,
        academicYear: parsed.data.academicYear.trim(),
        adminPhone: parsed.data.adminPhone,
        adminPin: hashAdminPin(parsed.data.adminPin),
      })
      .returning();
    return NextResponse.json(CreateSchoolResponse.parse(schoolSummary(school)), { status: 201 });
  } catch (error) {
    if (isDuplicateCode(error)) return jsonError("That school code is already in use.", 409);
    throw error;
  }
}
