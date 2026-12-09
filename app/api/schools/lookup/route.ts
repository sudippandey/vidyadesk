import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { LookupSchoolQueryParams, LookupSchoolResponse } from "@workspace/api-zod";
import { schoolsTable } from "@workspace/db/schema";
import { getDb } from "@/server/db";
import { jsonError } from "@/server/api-utils";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const parsed = LookupSchoolQueryParams.safeParse({ code: url.searchParams.get("code") ?? undefined });
  if (!parsed.success) return jsonError("Enter a valid school code.", 400);

  const code = parsed.data.code.toUpperCase();
  const db = getDb();
  const [school] = await db.select().from(schoolsTable).where(eq(schoolsTable.schoolCode, code)).limit(1);
  if (!school) return jsonError("School code not found.", 404);

  return NextResponse.json(
    LookupSchoolResponse.parse({
      schoolCode: school.schoolCode,
      schoolName: school.schoolName,
      address: school.address,
      logoBase64: school.logoBase64,
      academicYear: school.academicYear,
      isActive: school.isActive,
    }),
  );
}
