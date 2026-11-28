import { createInsertSchema } from "drizzle-zod";
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  pgTable,
  serial,
  text,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { z } from "zod/v4";

export const schoolsTable = pgTable(
  "schools",
  {
    id: serial("id").primaryKey(),
    schoolCode: text("school_code").notNull(),
    schoolName: text("school_name").notNull(),
    address: text("address").notNull(),
    phone: text("phone").notNull(),
    logoBase64: text("logo_base64"),
    academicYear: text("academic_year").notNull().default("2083 B.S."),
    adminPhone: text("admin_phone").notNull(),
    // Stores a salted scrypt hash, never the four-digit PIN itself.
    adminPin: text("admin_pin").notNull(),
    isActive: boolean("is_active").notNull().default(true),
  },
  (table) => [
    uniqueIndex("schools_school_code_unique").on(table.schoolCode),
    check(
      "schools_school_code_uppercase",
      sql`${table.schoolCode} ~ '^[A-Z0-9]{2,20}$'`,
    ),
  ],
);

export const insertSchoolSchema = createInsertSchema(schoolsTable).omit({
  id: true,
});
export type InsertSchool = z.infer<typeof insertSchoolSchema>;
export type School = typeof schoolsTable.$inferSelect;
