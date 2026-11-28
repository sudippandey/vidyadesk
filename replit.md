# SikshaSetu School Management

A multi-tenant white-label school management system for Nepal, starting with school onboarding, school-admin login, and a school-branded admin workspace.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string
- Required secret: `SESSION_SECRET` — signs school sessions

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `artifacts/school-management` — React/Vite pages for `/`, `/superadmin`, and `/admin`
- `artifacts/api-server/src/routes/schools.ts` — school lookup, onboarding, status, and session endpoints
- `lib/db/src/schema/schools.ts` — PostgreSQL schools table
- `lib/api-spec/openapi.yaml` — API contract source of truth
- `artifacts/school-management/src/index.css` — shared UI theme

## Architecture decisions

- Admin PINs are salted scrypt hashes stored in the required `admin_pin` text column.
- Sessions use a signed, HttpOnly cookie and distinguish the super-admin role from a school-admin session.
- School logos are stored as compressed Base64 in PostgreSQL as requested for this first step.
- Future school-owned records must use the school ID from the verified session, not a browser-supplied tenant ID.

## Product

Super admins can add schools, suspend or reactivate access, and copy a school-specific login link. School admins sign in with their school code, 10-digit phone number, and 4-digit PIN.

## User preferences

- The requested first-step UI is clean blue and white.

## Gotchas

- Regenerate API client and Zod files after editing `lib/api-spec/openapi.yaml`.
- Push development table changes with `pnpm --filter @workspace/db run push`.
- School codes are normalized to uppercase and constrained to letters and digits.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
