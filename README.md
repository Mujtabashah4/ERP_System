# RK Engineering ERP

Business management system for RK Engineering (rkengineering.pk) — see
[`RK_ERP_MASTER_SPEC.md`](./RK_ERP_MASTER_SPEC.md) for the full spec,
[`PRODUCT.md`](./PRODUCT.md) and [`DESIGN.md`](./DESIGN.md) for product
strategy and the visual design system, and
[`docs/staff-quick-start.html`](./docs/staff-quick-start.html) for the
1-page bilingual (English/Urdu) handout for staff (spec §7.5 line 787).

**Status:** Phase 0 (Foundation) complete — auth, RBAC, audit log, and the
role-aware dashboard shell are live. Phase 1 (Employees, Attendance,
Payroll, Loans) is next.

## Stack

Next.js 16 (App Router, TS strict) · Supabase (Postgres, Auth, RLS) ·
Tailwind v4 + shadcn/ui (Radix base) · next-intl (en/ur) · Vitest · Playwright

## Local development

Requires Docker (for the local Supabase stack) and Node 22+.

```bash
npm install
npx supabase start        # boots local Postgres/Auth/Storage, applies all migrations
cp .env.example .env.local  # then fill in the values `supabase start` prints
npm run db:seed           # creates dev@rkengineering.pk / DevPassword123! (local only)
npm run dev
```

Open http://localhost:3000 — you'll be redirected to `/login`.

Useful scripts:

| Script | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run typecheck` / `npm run lint` | Static checks |
| `npm run test` / `npm run test:watch` | Vitest unit tests |
| `npm run test:e2e` | Playwright E2E (once written) |
| `npm run db:types` | Regenerate `lib/supabase/database.types.ts` from the local DB |
| `npm run db:seed` | Create the local-only demo super admin |
| `npx supabase db reset` | Reapply every migration from a clean DB — the same check CI runs |

## Database

All schema lives in `supabase/migrations/`, numbered and committed — no
migration is ever edited after it's been applied anywhere but a local
throwaway DB. `supabase/seed.sql` is intentionally absent: the only seed
data that isn't safe to ship as a real migration (a demo login) lives in
`scripts/seed-admin.mjs` instead, going through the same
`supabase.auth.admin` path real user invites use.

RLS is the actual security boundary (spec §3): every table is default-deny,
and `public.authorize(permission)` — reading the `user_role` JWT claim
injected by the custom access token hook — is what every policy calls.
`lib/permissions.ts` mirrors that matrix for UI decisions only (nav
visibility, etc.); if it ever drifts from the migration, RLS still wins.

## CI

`.github/workflows/ci.yml` runs typecheck/lint/test/build plus a dependency
audit on every PR, and a separate job applies every migration against a
fresh shadow DB (`supabase start`) then runs the RLS integration suite
(`npm run test:integration`) against it, so a broken migration or a
regressed policy fails the PR, not a teammate's laptop.

`npm run test` covers the mocked unit suite only. `tests/rls-matrix.test.ts`
needs a live stack and is excluded from it (see `vitest.config.ts`); run it
with `npm run test:integration` after `npx supabase start`.

### Scheduled jobs (not currently automated)

The keep-alive, weekly backup, and monthly audit-retention schedules
(spec §12.3, §12.4, §4.9) previously ran as GitHub Actions cron workflows.
They were removed because this repo has none of the required secrets
(`APP_URL`, `CRON_SECRET`, `SUPABASE_DB_URL`, `BACKUP_ENCRYPTION_KEY`), so
every scheduled run failed. The underlying endpoints and scripts still
exist and work; re-add the workflows (or point an external scheduler at
them) once the app is deployed and the secrets are set.
