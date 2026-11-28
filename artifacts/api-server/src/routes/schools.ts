import { asc, eq } from "drizzle-orm";
import { Router, type IRouter, type Request } from "express";
import {
  CreateSchoolBody,
  CreateSchoolResponse,
  GetSchoolAdminSessionResponse,
  GetSuperAdminSessionResponse,
  ListSchoolsResponse,
  LoginSchoolAdminBody,
  LoginSchoolAdminResponse,
  LoginSuperAdminBody,
  LoginSuperAdminResponse,
  LogoutSessionResponse,
  LookupSchoolQueryParams,
  LookupSchoolResponse,
  UpdateSchoolStatusBody,
  UpdateSchoolStatusParams,
  UpdateSchoolStatusResponse,
} from "@workspace/api-zod";
import { db, schoolsTable } from "@workspace/db";
import {
  clearSchoolSession,
  hashAdminPin,
  readSchoolSession,
  requireSuperAdmin,
  setSchoolSession,
  verifyAdminPin,
} from "../lib/school-session";

const router: IRouter = Router();
const SUPER_ADMIN_PIN = "9999";
const LOGO_LIMIT = 150 * 1024;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_LIMIT = 5;
const superAdminAttempts = new Map<
  string,
  { attempts: number; resetAt: number }
>();
const schoolAdminAttempts = new Map<
  string,
  { attempts: number; resetAt: number }
>();

function requesterKey(req: Request): string {
  return req.ip ?? req.socket.remoteAddress ?? "unknown";
}

function isRateLimited(
  attempts: Map<string, { attempts: number; resetAt: number }>,
  key: string,
  now: number,
): boolean {
  const current = attempts.get(key);
  if (!current || current.resetAt <= now) {
    attempts.delete(key);
    return false;
  }
  return current.attempts >= LOGIN_LIMIT;
}

function recordFailedAttempt(
  attempts: Map<string, { attempts: number; resetAt: number }>,
  key: string,
  now: number,
): void {
  const current = attempts.get(key);
  const next =
    current && current.resetAt > now
      ? current
      : { attempts: 0, resetAt: now + LOGIN_WINDOW_MS };
  next.attempts += 1;
  attempts.set(key, next);
}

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

function schoolIdentity(school: typeof schoolsTable.$inferSelect) {
  return {
    schoolCode: school.schoolCode,
    schoolName: school.schoolName,
    address: school.address,
    logoBase64: school.logoBase64,
    academicYear: school.academicYear,
    isActive: school.isActive,
  };
}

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

function isDuplicateCode(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "23505"
  );
}

function validLogo(value: string | null | undefined): boolean {
  if (!value) return true;
  return (
    value.length < LOGO_LIMIT &&
    /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]*={0,2}$/.test(value)
  );
}

router.get("/schools", async (req, res): Promise<void> => {
  if (!requireSuperAdmin(req, res)) return;

  const schools = await db
    .select()
    .from(schoolsTable)
    .orderBy(asc(schoolsTable.schoolName));
  res.json(ListSchoolsResponse.parse(schools.map(schoolSummary)));
});

router.post("/schools", async (req, res): Promise<void> => {
  if (!requireSuperAdmin(req, res)) return;

  const parsed = CreateSchoolBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Please check the school details and try again." });
    return;
  }
  if (!validLogo(parsed.data.logoBase64)) {
    res.status(400).json({ error: "The logo must be a JPEG, PNG, or WebP under 150KB." });
    return;
  }

  try {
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

    res.status(201).json(CreateSchoolResponse.parse(schoolSummary(school)));
  } catch (error) {
    if (isDuplicateCode(error)) {
      res.status(409).json({ error: "That school code is already in use." });
      return;
    }
    throw error;
  }
});

router.get("/schools/lookup", async (req, res): Promise<void> => {
  const parsed = LookupSchoolQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: "Enter a valid school code." });
    return;
  }

  const code = parsed.data.code.toUpperCase();
  const [school] = await db
    .select()
    .from(schoolsTable)
    .where(eq(schoolsTable.schoolCode, code))
    .limit(1);

  if (!school) {
    res.status(404).json({ error: "School code not found." });
    return;
  }
  res.json(LookupSchoolResponse.parse(schoolIdentity(school)));
});

router.patch("/schools/:id/status", async (req, res): Promise<void> => {
  if (!requireSuperAdmin(req, res)) return;

  const params = UpdateSchoolStatusParams.safeParse(req.params);
  const body = UpdateSchoolStatusBody.safeParse(req.body);
  if (!params.success || !body.success) {
    res.status(400).json({ error: "Invalid school status." });
    return;
  }

  const [school] = await db
    .update(schoolsTable)
    .set({ isActive: body.data.isActive })
    .where(eq(schoolsTable.id, params.data.id))
    .returning();

  if (!school) {
    res.status(404).json({ error: "School not found." });
    return;
  }
  res.json(UpdateSchoolStatusResponse.parse(schoolSummary(school)));
});

router.get("/schools/superadmin/session", (req, res): void => {
  if (readSchoolSession(req)?.role !== "superadmin") {
    res.status(401).json({ error: "Super admin session required." });
    return;
  }
  res.json(
    GetSuperAdminSessionResponse.parse({
      authenticated: true,
      role: "superadmin",
    }),
  );
});

router.post("/schools/superadmin/session", (req, res): void => {
  const parsed = LoginSuperAdminBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Enter the four-digit super admin PIN." });
    return;
  }

  const ip = requesterKey(req);
  const now = Date.now();
  if (isRateLimited(superAdminAttempts, ip, now)) {
    res.status(429).json({ error: "Too many attempts. Try again in 15 minutes." });
    return;
  }

  if (parsed.data.pin !== SUPER_ADMIN_PIN) {
    recordFailedAttempt(superAdminAttempts, ip, now);
    res.status(401).json({ error: "Incorrect PIN." });
    return;
  }

  superAdminAttempts.delete(ip);
  setSchoolSession(res, { role: "superadmin" });
  res.json(
    LoginSuperAdminResponse.parse({
      authenticated: true,
      role: "superadmin",
    }),
  );
});

router.get("/schools/admin/session", async (req, res): Promise<void> => {
  const session = readSchoolSession(req);
  if (session?.role !== "school_admin") {
    res.status(401).json({ error: "School admin session required." });
    return;
  }

  const [school] = await db
    .select()
    .from(schoolsTable)
    .where(eq(schoolsTable.id, session.schoolId))
    .limit(1);
  if (!school) {
    clearSchoolSession(res);
    res.status(401).json({ error: "School admin session expired." });
    return;
  }
  if (!school.isActive) {
    clearSchoolSession(res);
    res.status(403).json({ error: "Account Suspended - Contact Support" });
    return;
  }
  res.json(GetSchoolAdminSessionResponse.parse(adminSession(school)));
});

router.post("/schools/admin/session", async (req, res): Promise<void> => {
  const parsed = LoginSchoolAdminBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Enter a school code, 10-digit phone, and 4-digit PIN." });
    return;
  }

  const schoolCode = parsed.data.schoolCode.toUpperCase();
  const attemptKey = `${requesterKey(req)}:${schoolCode}`;
  const now = Date.now();
  if (isRateLimited(schoolAdminAttempts, attemptKey, now)) {
    res.status(429).json({ error: "Too many attempts. Try again in 15 minutes." });
    return;
  }

  const [school] = await db
    .select()
    .from(schoolsTable)
    .where(eq(schoolsTable.schoolCode, schoolCode))
    .limit(1);

  if (!school) {
    res.status(404).json({ error: "School code not found." });
    return;
  }
  if (!school.isActive) {
    res.status(403).json({ error: "Account Suspended - Contact Support" });
    return;
  }

  const pinMatches = verifyAdminPin(parsed.data.pin, school.adminPin);
  if (school.adminPhone !== parsed.data.phone || !pinMatches) {
    recordFailedAttempt(schoolAdminAttempts, attemptKey, now);
    res.status(401).json({ error: "Incorrect phone number or PIN." });
    return;
  }

  schoolAdminAttempts.delete(attemptKey);
  setSchoolSession(res, { role: "school_admin", schoolId: school.id });
  res.json(LoginSchoolAdminResponse.parse(adminSession(school)));
});

router.post("/schools/session/logout", (_req, res): void => {
  clearSchoolSession(res);
  res.json(LogoutSessionResponse.parse({ success: true }));
});

export default router;
