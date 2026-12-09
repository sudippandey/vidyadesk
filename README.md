# VidyaDesk / SikshaSetu (Next.js)

Unified Next.js (App Router + TypeScript) SaaS app migrated from the Replit Vite frontend (`artifacts/school-management`) and Express API (`artifacts/api-server`).

## What’s included
- App Router pages: `/` (school login), `/superadmin`, `/admin`, `/teacher`, `/parent`
- Next.js Route Handlers under `app/api/*` (migrated from Express routes)
- Postgres + Drizzle schema reuse (`lib/db`, `schools` table)
- Signed HTTP-only session cookie auth (`SESSION_SECRET`)
- Existing UI, Tailwind theme, and browser-local preview store preserved

## Required Vercel environment variables
- `DATABASE_URL` — Postgres connection string
- `SESSION_SECRET` — long random secret used to sign session cookies
- `SUPER_ADMIN_PIN` — 4-digit super-admin PIN (falls back to `9999` only in local non-production dev)

Optional:
- `NEXT_PUBLIC_API_BASE_URL` — only if API is on a different origin (default: same origin)

## Local development
```bash
pnpm install
cp .env.example .env.local   # fill values
pnpm dev
```

## Database
```bash
pnpm db:push
```

## Build / checks
```bash
pnpm typecheck
pnpm build
pnpm start
```

## Notes
- Super-admin and school-admin auth/session endpoints are persisted via Postgres + signed cookie session.
- Teacher/student/parent workspace data remains browser-local preview storage (as in the original app) and is not yet persisted to the backend.
- Legacy Replit artifacts remain in `artifacts/` for reference during migration.
