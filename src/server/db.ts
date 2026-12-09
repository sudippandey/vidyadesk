import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "@workspace/db/schema";

const { Pool } = pg;

declare global {
  // eslint-disable-next-line no-var
  var __vidyadeskPool: pg.Pool | undefined;
}

function getPool() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL must be set.");
  }
  if (!global.__vidyadeskPool) {
    global.__vidyadeskPool = new Pool({ connectionString: process.env.DATABASE_URL });
  }
  return global.__vidyadeskPool;
}

export function getDb() {
  return drizzle(getPool(), { schema });
}

export { schema };
