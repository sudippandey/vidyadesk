import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import {
  UpdateSchoolStatusBody,
  UpdateSchoolStatusParams,
  UpdateSchoolStatusResponse,
} from "@workspace/api-zod";
import { schoolsTable } from "@workspace/db/schema";
import { getDb } from "@/server/db";
import { readSession } from "@/server/session";
import { jsonError } from "@/server/api-utils";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await readSession();
  if (session?.role !== "superadmin") return jsonError("Super admin session required.", 401);

  const { id } = await context.params;
  const params = UpdateSchoolStatusParams.safeParse({ id });
  const body = await request.json().catch(() => null);
  const parsedBody = UpdateSchoolStatusBody.safeParse(body);
  if (!params.success || !parsedBody.success) return jsonError("Invalid school status.", 400);

  const db = getDb();
  const [school] = await db
    .update(schoolsTable)
    .set({ isActive: parsedBody.data.isActive })
    .where(eq(schoolsTable.id, params.data.id))
    .returning();
  if (!school) return jsonError("School not found.", 404);

  return NextResponse.json(
    UpdateSchoolStatusResponse.parse({
      id: school.id,
      schoolCode: school.schoolCode,
      schoolName: school.schoolName,
      address: school.address,
      phone: school.phone,
      logoBase64: school.logoBase64,
      academicYear: school.academicYear,
      isActive: school.isActive,
    }),
  );
}
