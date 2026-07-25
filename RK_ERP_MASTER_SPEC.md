# RK ENGINEERING ERP — MASTER IMPLEMENTATION SPEC

> **Version:** 1.0 | **Date:** July 2026
> **Purpose:** This is the single source of truth for building the RK Engineering business management system (mini-ERP). Every module, table, business rule, security requirement, and quality bar is defined here. When implementation starts, follow this document phase by phase. No feature should be built that contradicts this spec; if a conflict arises, update the spec first.
> **Client:** RK Engineering (rkengineering.pk) — Pakistani manufacturer of agriculture machinery (Super Seeders, Rotavators, Potato Graders, Disc Harrows, Chisel Ploughs, Cold Storage). Government-approved supplier under Punjab subsidy schemes (PCAP, AFMP, Promotion of Mechanized Agriculture).
> **Deployment target:** Subdomain of rkengineering.pk (e.g. `erp.rkengineering.pk`).

---

## 1. PRODUCT VISION

A complete, transparent, mobile-first business management system for a small manufacturing firm. One login, one dashboard, everything visible:

- **People:** employees, attendance, salaries, loans/advances
- **Money:** daily expense ledger, payroll costs, income vs expense, analytics by day/week/month/year
- **Products:** catalogue with QR codes — print a sticker, stick it on a machine, scan with any phone, see the product from the DB
- **Sales:** customers and bookings in a single streamlined flow, including subsidy-scheme bookings (PCAP/AFMP)
- **Trust:** full audit trail (who did what, when, old value → new value), role-based access, immutable finalized payroll

**Design principles (non-negotiable):**
1. **Transparency by default** — every financial record shows who created it and when; every edit is logged; nothing silently disappears (soft deletes everywhere).
2. **Simple for non-technical staff** — big touch targets, minimal typing, Urdu labels available, works on cheap Android phones.
3. **Production-grade** — security enforced at the database layer (RLS), not just the UI; validated inputs; tested money math; monitored; backed up.
4. **Free-tier friendly** — text-heavy data fits Supabase free tier for years; the only unavoidable cost is commercial hosting (see §12).

---

## 2. TECH STACK (FINAL)

| Layer | Choice | Notes |
|---|---|---|
| Framework | **Next.js 15+ (App Router, TypeScript, strict mode)** | Server Components by default, Server Actions for mutations |
| Database / BaaS | **Supabase** (Postgres 15+, Auth, Storage, RLS) | Free tier; keep-alive cron mandatory (§12.3) |
| ORM / DB access | **Supabase JS client + generated types** (`supabase gen types typescript`) | No raw string SQL in app code; RPC functions for complex logic |
| Validation | **Zod** | Shared schemas: client form validation + server action validation from the same schema |
| UI | **Tailwind CSS + shadcn/ui** | Theme to RK brand green `#1a5c3a` |
| Charts | **Recharts** (via shadcn charts) | Expense/payroll/booking analytics |
| Tables | **TanStack Table** | Sorting, filtering, pagination on all list views |
| Forms | **react-hook-form + zodResolver** | |
| QR generation | **`qrcode`** npm package | SVG/PNG, client or server side |
| QR scanning | **`@yudiel/react-qr-scanner`** (dynamic import, `ssr: false`) | Fallback: manual SKU entry |
| PDF | **`@react-pdf/renderer`** | Payslips, invoices, reports. No Puppeteer on serverless. |
| i18n | **next-intl** | `en` + `ur` (RTL) message catalogs |
| Dates | **date-fns** + store everything in UTC, display in `Asia/Karachi` | |
| State | Server Components + URL state; **TanStack Query** only where client caching genuinely needed | Avoid global client state stores |
| Email (optional) | Resend free tier | Password resets handled by Supabase Auth anyway |
| Hosting | **Cloudflare Pages/Workers (free, commercial use allowed)** — decided | Entire stack is now $0/month. (Vercel Hobby forbids commercial use; Vercel Pro costs $20/mo — both rejected) |
| Monitoring | Sentry (free tier) + Vercel/CF analytics | Error tracking is required, not optional |
| CI | GitHub Actions | typecheck, lint, unit tests, migration check on every PR |
| Backups | GitHub Actions weekly `pg_dump` → private repo/artifact + Supabase Storage copy | Free tier has NO automated backups |

**Repository layout:**

```
rk-erp/
├── app/
│   ├── (auth)/login/
│   ├── (dashboard)/
│   │   ├── dashboard/          # KPI home
│   │   ├── employees/
│   │   ├── attendance/
│   │   ├── payroll/
│   │   ├── loans/
│   │   ├── ledger/             # expenses/income
│   │   ├── products/
│   │   ├── bookings/
│   │   ├── customers/
│   │   ├── reports/
│   │   ├── audit/              # super admin only
│   │   └── settings/           # users, roles, org settings
│   ├── p/[id]/                 # PUBLIC product page (QR target)
│   └── api/
│       ├── keep-alive/         # cron target
│       └── health/
├── components/                 # shadcn + shared components
├── lib/
│   ├── supabase/               # server client, browser client, middleware helpers
│   ├── validators/             # zod schemas (single source of truth)
│   ├── payroll/                # pure salary-calculation functions (unit tested)
│   └── utils/
├── messages/                   # en.json, ur.json
├── supabase/
│   ├── migrations/             # SQL migrations, numbered, committed
│   └── seed.sql
└── tests/
```

---

## 3. SECURITY MODEL (PRODUCTION-GRADE, ENFORCED IN DB)

Security is layered. The UI hides things; the server actions check things; **the database enforces things.** Even if the anon key leaks, RLS makes it useless beyond a user's real permissions.

### 3.1 Authentication
- Supabase Auth, **email + password**, invite-only: there is NO public signup. Super Admin creates users from Settings → Users (via `supabase.auth.admin` on the server with the service-role key, never exposed to the client).
- Session handling via `@supabase/ssr` middleware pattern (httpOnly cookies). No tokens in localStorage.
- Password policy: min 10 chars enforced in Supabase Auth settings. Leaked-password protection ON.
- Rate limiting: Supabase Auth's built-in limits + middleware rate limit on login route.
- MFA (TOTP) optional for Super Admin — offer during onboarding.

### 3.2 Roles & RBAC
Three roles, hierarchical: `super_admin` > `admin` > `moderator`.

Implementation = **Custom Access Token Hook** (Supabase Auth Hook) that injects `user_role` into the JWT, + a SQL `authorize(permission text)` function that RLS policies call.

```sql
-- roles are a postgres enum for integrity
create type public.app_role as enum ('super_admin', 'admin', 'moderator');
create type public.app_permission as enum (
  'employees.read','employees.write','employees.delete',
  'attendance.read','attendance.write',
  'payroll.read','payroll.write','payroll.finalize',
  'loans.read','loans.write',
  'ledger.read','ledger.write','ledger.delete',
  'products.read','products.write','products.delete',
  'bookings.read','bookings.write','bookings.delete',
  'customers.read','customers.write',
  'reports.read',
  'users.manage','settings.manage','audit.read'
);
```

**Permission matrix (seed data in `role_permissions`):**

| Permission | super_admin | admin | moderator |
|---|---|---|---|
| employees.read / write | ✅ / ✅ | ✅ / ✅ | ✅ / ❌ |
| employees.delete (deactivate) | ✅ | ❌ | ❌ |
| attendance.read / write | ✅ / ✅ | ✅ / ✅ | ✅ / ✅ |
| payroll.read / write | ✅ / ✅ | ✅ / ✅ | ❌ / ❌ |
| payroll.finalize | ✅ | ❌ | ❌ |
| loans.read / write | ✅ / ✅ | ✅ / ✅ | ❌ / ❌ |
| ledger.read / write | ✅ / ✅ | ✅ / ✅ | ✅ / ✅ |
| ledger.delete (void) | ✅ | ✅ | ❌ |
| products.read / write | ✅ / ✅ | ✅ / ✅ | ✅ / ❌ |
| products.delete | ✅ | ✅ | ❌ |
| bookings.read / write | ✅ / ✅ | ✅ / ✅ | ✅ / ✅ |
| bookings.delete (cancel) | ✅ | ✅ | ❌ |
| customers.read / write | ✅ / ✅ | ✅ / ✅ | ✅ / ✅ |
| reports.read | ✅ | ✅ | ❌ |
| users.manage / settings.manage | ✅ | ❌ | ❌ |
| audit.read | ✅ | ✅ (read-only) | ❌ |

**Rules:**
- Moderator = data-entry role: attendance, ledger entries, bookings, customers. **Zero salary/loan visibility.**
- Only Super Admin finalizes payroll and manages users/settings.
- RLS on **every** table. Default deny. Public (anon) access exists on exactly one path: read-only product info for the QR page (§7.4).
- JWT staleness: when a role changes, force `refreshSession()` on the affected user's next request (store `role_version` in profiles; middleware compares JWT claim vs DB and refreshes on mismatch).

### 3.3 Application security checklist (must all be true before go-live)
- [ ] Service-role key used ONLY in server-side code paths; never in client bundles (verify with `next build` output grep).
- [ ] All mutations go through Server Actions that: (1) check auth, (2) check permission, (3) validate with Zod, (4) then write. No client-side Supabase writes to financial tables.
- [ ] RLS enabled + policies tested per table (write pgTAP or scripted tests: each role attempts each op).
- [ ] Soft delete everywhere (`deleted_at`); hard DELETE revoked from `authenticated` role on financial tables.
- [ ] Finalized payroll rows are immutable (trigger blocks UPDATE/DELETE where status='finalized' except by super_admin void-and-regenerate flow).
- [ ] All money stored as `numeric(12,2)`; never floats. All amounts validated `> 0` and `< configurable max` to catch typos (e.g. entering 5000000 instead of 50000 → confirm dialog).
- [ ] File uploads (photos, receipts): Supabase Storage, private buckets, signed URLs, type + size validation (images ≤ 2MB, compressed client-side).
- [ ] Security headers via `next.config` / middleware: CSP, X-Frame-Options DENY, Referrer-Policy, HSTS.
- [ ] No secrets in repo. `.env.example` documents every variable.
- [ ] Dependency audit in CI (`npm audit --audit-level=high` gate).
- [ ] Sentry wired for server + client errors with PII scrubbing.

### 3.4 Data protection
- CNIC and phone numbers are personal data: visible only to roles with the relevant `read` permission; masked in lists (`35202-*****12-3`), full value on detail page.
- Audit logs capture old/new values but the audit UI masks CNIC the same way.
- Backups (§12.4) stored in a **private** repo/bucket only.

---

## 4. DATABASE SCHEMA (COMPLETE)

Conventions: `uuid` PKs (`gen_random_uuid()`), `created_at timestamptz default now()`, `updated_at` maintained by trigger, `created_by uuid references profiles(id)`, soft delete via `deleted_at timestamptz`. All tables have RLS enabled. All migrations live in `supabase/migrations/` and are committed to git.

### 4.1 Identity & access

```sql
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null,
  phone text,
  role app_role not null default 'moderator',
  role_version int not null default 1,        -- bump to force JWT refresh
  is_active boolean not null default true,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table role_permissions (
  id bigint generated always as identity primary key,
  role app_role not null,
  permission app_permission not null,
  unique (role, permission)
);
```

### 4.2 Employees

```sql
create table employees (
  id uuid primary key default gen_random_uuid(),
  emp_code text not null unique,              -- e.g. RK-001, auto-suggested
  full_name text not null,
  father_name text,
  cnic text unique,                            -- 13 digits, format validated
  phone text,
  address text,
  designation text not null,                   -- e.g. Welder, Machinist, Foreman
  department text,                             -- e.g. Fabrication, Assembly, Office
  date_joined date not null,
  date_left date,
  employment_status text not null default 'active'
    check (employment_status in ('active','on_leave','terminated','resigned')),
  salary_type text not null default 'monthly'
    check (salary_type in ('monthly','daily')),
  base_salary numeric(12,2) not null check (base_salary >= 0),
  standard_monthly_days int not null default 26,   -- working days used for proration
  standard_daily_hours numeric(4,2) not null default 8,
  overtime_multiplier numeric(3,2) not null default 1.5,  -- configurable per employee
  photo_url text,
  emergency_contact text,
  notes text,
  created_by uuid references profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index on employees (employment_status) where deleted_at is null;
```

### 4.3 Attendance

```sql
create table attendance (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees(id),
  att_date date not null,
  status text not null
    check (status in ('present','absent','half_day','paid_leave','unpaid_leave','holiday')),
  check_in time,
  check_out time,
  overtime_hours numeric(4,2) not null default 0 check (overtime_hours between 0 and 12),
  note text,
  marked_by uuid not null references profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (employee_id, att_date)
);
create index on attendance (att_date);
create index on attendance (employee_id, att_date);
```

**Attendance rules:**
- One row per employee per day (upsert on conflict).
- Bulk mark: the attendance page shows all active employees for a selected date; default everyone to `present`; moderator flips exceptions. Save = one batched upsert.
- Editing attendance for a month whose payroll is already **finalized** is blocked by trigger (must void the payroll run first — super admin only).
- `holiday` counts as paid for monthly employees, unpaid-but-not-absent for daily-wagers (configurable in settings).

### 4.4 Payroll

```sql
create table salary_runs (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees(id),
  period_month date not null,                  -- always first of month, e.g. 2026-07-01
  -- snapshot of inputs (immutable history even if employee record changes later)
  base_salary_snapshot numeric(12,2) not null,
  salary_type_snapshot text not null,
  standard_days_snapshot int not null,
  -- computed attendance summary
  days_present numeric(5,2) not null,          -- half days count 0.5
  days_paid_leave numeric(5,2) not null,
  days_unpaid numeric(5,2) not null,
  overtime_hours numeric(6,2) not null,
  -- computed money
  earned_base numeric(12,2) not null,
  overtime_amount numeric(12,2) not null,
  bonus_total numeric(12,2) not null default 0,
  deduction_total numeric(12,2) not null default 0,
  loan_repayment numeric(12,2) not null default 0,
  net_pay numeric(12,2) not null,
  status text not null default 'draft'
    check (status in ('draft','finalized','paid','voided')),
  finalized_by uuid references profiles(id),
  finalized_at timestamptz,
  paid_at timestamptz,
  payment_method text check (payment_method in ('cash','bank','jazzcash','easypaisa','cheque')),
  void_reason text,
  created_by uuid references profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (employee_id, period_month)
);

create table salary_adjustments (
  id uuid primary key default gen_random_uuid(),
  salary_run_id uuid not null references salary_runs(id) on delete cascade,
  kind text not null check (kind in ('bonus','deduction')),
  label text not null,                          -- "Eid bonus", "Late fine", "Tool damage"
  amount numeric(12,2) not null check (amount > 0),
  created_by uuid references profiles(id),
  created_at timestamptz not null default now()
);
```

**Salary calculation (pure function in `lib/payroll/`, fully unit-tested):**

```
For monthly employees:
  daily_rate    = base_salary / standard_monthly_days
  hourly_rate   = daily_rate / standard_daily_hours
  paid_days     = days_present + days_paid_leave + holidays(if paid)
  earned_base   = min(paid_days, standard_monthly_days) * daily_rate
                  (capped so a 31-day month never overpays; configurable)
  overtime_amt  = overtime_hours * hourly_rate * overtime_multiplier
For daily-wage employees:
  earned_base   = days_present * base_salary   (base_salary = daily rate)
  overtime_amt  = overtime_hours * (base_salary / standard_daily_hours) * multiplier

net_pay = earned_base + overtime_amt + bonus_total
          - deduction_total - loan_repayment

Guard rails:
- If net_pay < 0 → block finalize, show error.
- If loan_repayment would push net_pay below org-configured floor
  (default: minimum wage PKR 40,700, editable in settings) → warn and
  require explicit override by super_admin, or reduce installment.
- All intermediate values rounded to 2dp with banker's rounding, final
  net_pay rounded to whole rupees (configurable).
```

**Payroll lifecycle:** `draft` (recompute anytime) → `finalized` (immutable snapshot; attendance for that month locks) → `paid` (records method + date; creates a ledger entry automatically, category "Salaries") → or `voided` (super admin only, reason required, unlocks attendance, audit-logged).

### 4.4.1 THE SETTLEMENT CASCADE (critical — one action settles everything)

When a salary is settled, the user does **one thing**; the system does **everything else** in a single database transaction (Postgres RPC `settle_salary(salary_run_id, payment_method, paid_date)`). Nothing is left half-done, and the next cycle starts automatically.

**On FINALIZE (per month, super admin, one click, one transaction):**
1. Attendance rows for that month are locked (trigger enforces it).
2. Every draft salary_run snapshots its inputs (base salary, days, rates) — future edits to the employee record can never change past payroll.
3. For each employee with active loans: `loan_repayments` row written, `loans.outstanding` decremented, loan auto-marked `settled` when it hits 0.
4. Salary adjustments (bonuses/deductions) freeze with the run.
5. Audit rows written for every change.
If ANY step fails, the whole transaction rolls back — the month is never in a half-finalized state.

**On MARK PAID (per employee):**
1. `salary_runs.status → paid`, payment method + date recorded.
2. Ledger expense entry auto-created (category "Salaries", source=`payroll`, linked back to the run) — the ledger and payroll can never disagree.
3. Employee's lifetime totals (see §5.2.1) reflect it instantly — "salaries drawn till now" is always live truth, computed from finalized/paid runs, never a manually maintained number.

**Next cycle opens itself:**
- The moment a month is finalized, the payroll screen's default month advances to the next unfinalized month.
- Attendance marking for the new month is already open (it always is — attendance never waits for payroll).
- Active loans automatically queue their next installment for the next run.
- Nothing to "reset", "carry forward", or clean up manually. The only manual actions in the entire monthly cycle are: mark attendance daily → click Finalize → click Paid per employee.

**On VOID (mistake recovery, super admin, reason required, one transaction):**
1. Run status → `voided`; attendance for the month unlocks.
2. Its loan repayment rows reverse (outstanding restored, loan un-settles if needed).
3. Its ledger entry auto-voids (strikethrough, linked reason).
4. Everything audit-logged. Regenerate the draft and finalize again. History of the voided run remains visible forever — transparency includes mistakes.

### 4.5 Loans & advances

```sql
create table loans (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees(id),
  kind text not null default 'advance' check (kind in ('advance','loan')),
  principal numeric(12,2) not null check (principal > 0),
  outstanding numeric(12,2) not null,
  installment_amount numeric(12,2) not null check (installment_amount > 0),
  start_period date not null,                  -- first month deduction applies
  reason text,
  status text not null default 'active'
    check (status in ('active','paused','settled','written_off')),
  approved_by uuid not null references profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table loan_repayments (
  id uuid primary key default gen_random_uuid(),
  loan_id uuid not null references loans(id),
  salary_run_id uuid references salary_runs(id),  -- null if repaid in cash
  amount numeric(12,2) not null check (amount > 0),
  period_month date,
  method text not null default 'salary_deduction'
    check (method in ('salary_deduction','cash','bank')),
  remaining_after numeric(12,2) not null,
  recorded_by uuid references profiles(id),
  created_at timestamptz not null default now()
);
```

**Loan rules:**
- Issuing a loan/advance also creates a ledger entry (expense, category "Employee Advances") — money left the business, transparency preserved.
- During payroll generation, active loans with `start_period <= period` auto-add `min(installment, outstanding)` as `loan_repayment` (splittable across multiple active loans oldest-first).
- Repayment rows are written only at payroll **finalize** time (not draft), inside the same DB transaction (RPC), decrementing `outstanding`. Voiding a payroll reverses its repayment rows in the same transaction.
- `outstanding = 0` → status auto `settled`.
- Cash repayments can be recorded anytime and also create a ledger income entry ("Advance Recovery").

### 4.6 Ledger (expenses & income)

```sql
create table ledger_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  name_ur text,
  kind text not null check (kind in ('expense','income','both')),
  color text not null default '#64748b',
  icon text,                                    -- lucide icon name
  is_system boolean not null default false,     -- "Salaries", "Employee Advances" etc.
  sort_order int not null default 100,
  deleted_at timestamptz
);

create table ledger_entries (
  id uuid primary key default gen_random_uuid(),
  entry_date date not null,
  kind text not null check (kind in ('expense','income')),
  category_id uuid not null references ledger_categories(id),
  amount numeric(12,2) not null check (amount > 0),
  payment_method text not null default 'cash'
    check (payment_method in ('cash','bank','jazzcash','easypaisa','cheque','credit')),
  party text,                                   -- vendor/customer name freetext
  description text,
  reference_no text,                            -- bill/receipt number
  attachment_url text,                          -- receipt photo (Storage, private)
  source text not null default 'manual'
    check (source in ('manual','payroll','loan','booking')),
  source_id uuid,                               -- link back to salary_run/loan/booking
  is_voided boolean not null default false,
  void_reason text,
  voided_by uuid references profiles(id),
  entered_by uuid not null references profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on ledger_entries (entry_date);
create index on ledger_entries (category_id, entry_date);
create index on ledger_entries (kind, entry_date) where is_voided = false;
```

**Ledger rules (transparency core):**
- Entries are **never hard-deleted**. Mistake? Void it (strikethrough in UI, excluded from totals, reason required). The record and who voided it remain visible forever.
- Editing an entry after 48 hours requires `ledger.delete` permission (i.e. admin+); every edit is captured in the audit log with old→new values.
- System-generated entries (payroll paid, loan issued) are read-only; they void only when their source voids.
- Seed categories: Raw Material (Steel/Iron), Workshop Consumables, Electricity, Fuel, Rent, Salaries*, Employee Advances*, Advance Recovery*, Transport, Food/Mess, Repairs & Maintenance, Marketing, Misc Expense, Product Sale*, Service Income, Other Income. (* = system)

### 4.7 Products & QR

```sql
create table products (
  id uuid primary key default gen_random_uuid(),
  sku text not null unique,                     -- RK-SS-01 (auto-suggested, editable)
  name text not null,
  name_ur text,
  category text not null,                       -- Seeders, Tillage, Crop Handling, Post-Harvest
  short_description text,
  description text,
  specs jsonb not null default '{}'::jsonb,     -- {"Working Width":"7 ft","HP Required":"85+", ...}
  price numeric(12,2),
  show_price_public boolean not null default false,
  subsidy_eligible boolean not null default false,
  subsidy_schemes text[] not null default '{}', -- {'PCAP','AFMP'}
  stock_qty int not null default 0 check (stock_qty >= 0),
  low_stock_threshold int not null default 1,
  status text not null default 'active'
    check (status in ('active','draft','discontinued')),
  images text[] not null default '{}',          -- Storage public bucket paths
  qr_scan_count int not null default 0,
  created_by uuid references profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table product_scans (                     -- lightweight scan analytics
  id bigint generated always as identity primary key,
  product_id uuid not null references products(id),
  scanned_at timestamptz not null default now(),
  user_agent text,
  is_internal boolean not null default false     -- logged-in staff vs public scan
);
```

**QR design:**
- QR payload = `https://erp.rkengineering.pk/p/{product_id}` — any phone camera app opens it, no special scanner app needed.
- `/p/[id]` is a **public, read-only, cached** page: product name (EN/UR), images, specs, category, subsidy badges, and price only if `show_price_public`. Served via anon-role RLS policy that exposes only `status='active'` products and only whitelisted columns (use a `public_products` view).
- Product detail page (internal) has "Download QR" → SVG/PNG at print sizes (5×5 cm sticker with SKU + name under the code) and "Print sheet" → PDF grid of QRs for a batch.
- Every public page hit inserts a `product_scans` row (fire-and-forget) → scan analytics per product.
- In-app scanner page (`/products/scan`) uses the camera to jump straight to internal product view for staff; falls back to typing the SKU.

### 4.8 Customers & bookings

```sql
create table customers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text,
  cnic text,
  city text,
  district text,
  address text,
  customer_type text not null default 'farmer'
    check (customer_type in ('farmer','dealer','government','other')),
  notes text,
  created_by uuid references profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table bookings (
  id uuid primary key default gen_random_uuid(),
  booking_no text not null unique,              -- RK-B-2026-0001 (sequence per year)
  customer_id uuid not null references customers(id),
  status text not null default 'inquiry'
    check (status in ('inquiry','confirmed','advance_received','in_production',
                      'ready','delivered','completed','cancelled')),
  subsidy_scheme text check (subsidy_scheme in ('PCAP','AFMP','PMA','none')),
  subsidy_ref text,                             -- ballot/allotment number
  booking_date date not null default current_date,
  expected_delivery date,
  delivered_date date,
  advance_amount numeric(12,2) not null default 0,
  total_amount numeric(12,2) not null default 0,
  notes text,
  created_by uuid references profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table booking_items (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references bookings(id) on delete cascade,
  product_id uuid not null references products(id),
  quantity int not null default 1 check (quantity > 0),
  unit_price numeric(12,2) not null check (unit_price >= 0),
  line_total numeric(12,2) generated always as (quantity * unit_price) stored
);

create table booking_events (                    -- status timeline = transparency
  id bigint generated always as identity primary key,
  booking_id uuid not null references bookings(id) on delete cascade,
  from_status text,
  to_status text not null,
  note text,
  changed_by uuid not null references profiles(id),
  created_at timestamptz not null default now()
);
```

**Booking rules ("single go" flow):**
- One screen: search-or-create customer → add product lines (scan QR or pick from list) → scheme + amounts → save. Under 60 seconds for a repeat customer.
- Status changes append `booking_events` rows automatically (trigger) → every booking shows a full timeline: who moved it, when, with optional note.
- Receiving an advance or final payment creates a ledger income entry (source='booking') automatically.
- Stock: on status → `delivered`, decrement `products.stock_qty` per line (transactional RPC); on cancel after delivery, super admin manual adjustment with note.
- Invoice PDF per booking: RK letterhead, items, amounts, scheme reference.

### 4.9 Audit log (transparency backbone)

```sql
create table audit_logs (
  id bigint generated always as identity primary key,
  table_name text not null,
  record_id uuid,
  action text not null check (action in ('INSERT','UPDATE','DELETE')),
  changed_by uuid,                              -- auth.uid() at time of change
  old_data jsonb,
  new_data jsonb,
  changed_fields text[],                        -- computed diff keys for fast display
  created_at timestamptz not null default now()
);
create index on audit_logs (table_name, record_id);
create index on audit_logs (created_at);
```

- Generic trigger function attached to: employees, attendance, salary_runs, salary_adjustments, loans, loan_repayments, ledger_entries, ledger_categories, products, customers, bookings, booking_items, profiles, org_settings.
- Audit UI (`/audit`, super admin; admin read-only): filterable by table, user, date range, record; shows human-readable diffs ("base_salary: 45,000 → 50,000 — changed by Ali, 12 Jul 2026 3:41 PM").
- Every record detail page has a "History" tab showing its own audit trail — transparency is in the flow of use, not buried in an admin screen.
- Retention: monthly job archives logs older than 18 months to a JSON file in Storage, then deletes rows (protects the 500 MB DB budget).

### 4.10 Settings & misc

```sql
create table org_settings (                      -- single row, key/value would also work
  id int primary key default 1 check (id = 1),
  org_name text not null default 'RK Engineering',
  org_phone text, org_address text, org_logo_url text,
  currency text not null default 'PKR',
  min_wage_floor numeric(12,2) not null default 40700,
  default_standard_days int not null default 26,
  default_overtime_multiplier numeric(3,2) not null default 1.5,
  week_start int not null default 1,             -- Monday
  holidays jsonb not null default '[]',          -- [{"date":"2026-08-14","name":"Independence Day"}]
  amount_typo_threshold numeric(12,2) not null default 500000, -- confirm dialog above this
  invoice_footer text,
  updated_by uuid references profiles(id),
  updated_at timestamptz not null default now()
);
```

---

## 5. MODULE SPECS (SCREENS & BEHAVIOR)

### 5.1 Dashboard (home)
- KPI cards: **This month's expenses**, **This month's income**, **Net (income − expense)**, **Payroll cost (last finalized month)**, **Active employees**, **Open bookings**, **Today's attendance** (e.g. 14/16 present), **Outstanding loans total**.
- Charts: expense vs income last 12 months (bar), expense breakdown by category this month (donut), bookings pipeline by status (funnel/bar).
- "Today" strip: quick actions — Mark Attendance, Add Expense, New Booking, Scan Product.
- All numbers respect role: moderator's dashboard hides payroll/loan cards entirely.

### 5.2 Employees
- List: photo, code, name, designation, department, status, base salary (role-gated column), quick actions. Search + filters. TanStack table.
- Detail tabs: **Profile** | **Attendance** (calendar heatmap month view) | **Salary history** (runs list → payslip PDF) | **Loans** | **History** (audit).

#### 5.2.1 Employee profile = live financial record (RPC `employee_summary(employee_id)`)

The employee detail page is not a static info card — it computes, live, everything about that person's relationship with the business:

**Identity block:** photo, name, father's name, CNIC (masked in lists, full here for permitted roles), phone, address, designation, department, date joined, tenure ("2 years 4 months").

**This month (live, updates as attendance is marked):**
- Presents so far / absents / half-days / paid & unpaid leaves / overtime hours
- **Money earned for days worked so far** = paid_days_to_date × daily_rate + OT_to_date × hourly_rate × multiplier — the running amount they've earned this month *before* payroll is even generated
- Projected month-end salary (if remaining days go present), minus known loan installment → projected net

**Lifetime totals (computed from finalized/paid salary_runs — never hand-maintained):**
- Total salaries drawn till now (sum of paid runs' net_pay), first-to-last paid month
- Total overtime earned, total bonuses received, total deductions
- Total loans taken / repaid / **current outstanding**
- Average monthly attendance rate

**Salary history tab:** every run — month, days present, gross, deductions, loan cut, net, status, paid date, payslip PDF. Row expand shows the full formula math for that month.

All of it flows from `attendance` + `salary_runs` + `loans` — one source of truth, so the profile can never contradict the payroll or the ledger.
- Create/edit: Zod-validated form; CNIC format `#####-#######-#`; photo upload with client-side compression.
- Deactivate (not delete): sets `employment_status`, keeps all history. Super admin only.

### 5.3 Attendance
- **Daily grid (primary screen):** date picker (default today) → all active employees as rows with big tap targets: P / A / ½ / PL / UL, overtime hours stepper, optional note. "Mark all present" then flip exceptions. One Save = batch upsert. Mobile-first: works one-handed on a phone at the factory gate.
- **Month view:** matrix employees × days, color-coded; totals column (present/absent/OT).
- Locked months (finalized payroll) show a lock icon; edits blocked with a clear message.

### 5.4 Payroll
- **Run screen:** pick month → table of all active employees with computed columns (days, OT, gross, adjustments, loan deduction, net). Everything recomputable while `draft`.
- Row expand: add bonuses/deductions (label + amount), see loan installment detail, see the exact formula breakdown ("26 days × 1,730.77 = 45,000…") — **show the math, that's transparency**.
- Actions: **Generate drafts** → **Finalize month** (super admin; confirmation with totals; single DB transaction via RPC: snapshot + lock attendance + write loan repayments) → per-employee **Mark paid** (method + date; auto ledger entry) → **Payslip PDF** (single or all-in-one).
- Payslip PDF: RK header, employee info, attendance summary, earnings/deductions table, loan balance before/after, net pay, generated-by + timestamp.

### 5.5 Loans & advances
- List with outstanding balances, progress bars (repaid/principal), status.
- Issue form: employee, kind, principal, installment, start month, reason → confirmation shows projected repayment schedule and months-to-settle.
- Detail: repayment history (each linked to its salary run or cash receipt), remaining balance, pause/resume installments (admin), settle early (cash repayment form).

### 5.6 Ledger (the attractive page — this is the one they'll use daily)
- **Entry form optimized for speed:** amount (big numeric keypad feel), kind toggle (expense/income), category chips (icon + color, most-used first), date (default today), payment method chips, optional party/description/photo. Save & add another. Target: 10 seconds per entry.
- **Views:** Day (chronological list with running balance), Week, Month, Year — switch via segmented control; period navigation arrows; each view shows total in / total out / net prominently.
- **Analytics tab:** category donut, daily trend line for the month, month-over-month comparison, top categories, cash vs bank split. Powered by indexed `date_trunc` aggregation queries (RPC functions returning ready-to-chart series).
- Filters: category, method, entered-by, amount range, search text. Export CSV/PDF of any filtered view.
- Voided entries visible with strikethrough + tooltip (who/why). Nothing disappears.

### 5.7 Products & QR
- Grid/list with image thumbnails, SKU, category, stock badge (red when ≤ threshold), status, scan count.
- Editor: name EN/UR, category, descriptions, dynamic spec rows (key/value → jsonb), price + public-price toggle, subsidy schemes, stock, up to 6 images (compressed, Storage).
- QR panel: preview, download SVG/PNG (sticker layout), print-sheet PDF for multiple products.
- `/products/scan`: full-screen camera scanner (dynamic import), auto-navigates on decode; manual SKU input fallback.
- Public `/p/[id]`: fast, cached, branded, bilingual, mobile-perfect. This page IS the demo.

### 5.8 Customers & bookings
- Customers: list + detail with full booking history and totals.
- New booking (single go): customer combobox with inline "create new", product lines (scan or search), qty/price (prefilled from product), scheme + ballot ref, advance. Save → booking number generated.
- Pipeline board or filterable list by status; status change modal (note optional) → timeline event.
- Detail: items, amounts, payments (ledger-linked), timeline, invoice PDF button.

### 5.9 Reports (admin+)
- Monthly expense report (by category, PDF/CSV)
- Payroll register per month (PDF/CSV)
- Attendance summary per month
- Bookings report (period, by status/scheme)
- Loan statement per employee
- Year summary: income vs expense by month, payroll trend
- Every report footer: generated by {user} on {timestamp} — accountability everywhere.

### 5.10 Settings (super admin)
- Users: invite (email + role), deactivate, reset password, change role (bumps `role_version`).
- Org settings: holidays calendar, wage floor, defaults, logo, invoice footer.
- Categories: manage ledger categories (system ones locked).
- Data: export all tables to CSV (zip), view last backup timestamp, storage usage meter (DB size vs 500 MB with alert at 400 MB).

---

## 6. ANALYTICS SPEC (TRANSPARENCY + INSIGHT)

All analytics are SQL RPC functions (security definer with permission check) returning chart-ready JSON; no client-side aggregation of raw rows.

| Metric | Source | Where shown |
|---|---|---|
| Expense/income by day/week/month/year | ledger_entries (`date_trunc`) | Ledger views, dashboard |
| Category breakdown (period) | ledger_entries × categories | Ledger analytics |
| Payroll cost trend (12 mo) | salary_runs (finalized) | Dashboard, reports |
| Overtime hours trend | attendance | Reports |
| Attendance rate per employee/month | attendance | Employee detail |
| Loans outstanding + issued vs recovered trend | loans, loan_repayments | Loans page |
| Bookings by status / by scheme / by month | bookings | Dashboard, bookings |
| Revenue by product category | booking_items × products | Reports |
| QR scans per product over time, internal vs public | product_scans | Product detail |
| Stock alerts | products | Dashboard badge |

Performance: composite indexes listed in §4 cover every aggregation; verify each RPC with `explain analyze` on seeded data (10k+ ledger rows, 3 years attendance) before launch. Add materialized views only if a query exceeds ~200 ms at that scale (unlikely).

---

## 7. NON-FUNCTIONAL REQUIREMENTS (PRODUCTION BAR)

### 7.1 Performance
- LCP < 2.5 s on a mid-range Android over 4G for all dashboard pages; < 1.5 s for `/p/[id]` (static + revalidate 300 s).
- Server Components + streaming; paginate every list (25/page); images via `next/image` with Supabase Storage transforms; bundle: no chart/scanner/PDF code in the shared bundle (dynamic imports).
- DB: every FK indexed; RPCs for multi-step writes (finalize payroll, deliver booking) so logic is transactional and one round-trip.

### 7.2 Reliability
- Health endpoint `/api/health` (checks DB reachability) monitored by UptimeRobot (free) every 5 min → email/WhatsApp-app alert to you.
- Keep-alive cron (§12.3) prevents Supabase free-tier pause.
- Graceful degradation: if camera unavailable → SKU input; if offline → clear banner, forms preserve state (react-hook-form persists until navigation).
- Error boundaries per route group; Sentry captures with user + route context.

### 7.3 Testing (CI-gated)
- **Unit (Vitest):** payroll math (proration, OT, half-days, daily-wage, loan capping, rounding, wage-floor guard) — exhaustive table-driven tests; Zod schemas; utils. Target: payroll lib 100% branch coverage.
- **DB tests:** RLS matrix script — for each role × table × operation, assert allow/deny. Trigger tests: finalized payroll immutability, attendance lock, booking event auto-append, audit rows written.
- **E2E (Playwright, critical paths only):** login/RBAC redirects; mark attendance → generate payroll → finalize → payslip; add ledger entry → totals update; create product → public QR page renders; create booking → status → invoice.
- CI: typecheck + lint + unit + build on every PR; E2E on main; migration dry-run against a shadow DB.

### 7.4 Public surface hardening
- Only `/p/[id]` + `/api/health` are unauthenticated. `public_products` view exposes whitelisted columns of active products only; anon role has SELECT on the view and INSERT on `product_scans` (rate-limited via middleware), nothing else.
- robots.txt: allow `/p/*`, disallow everything else.

### 7.5 Accessibility & UX
- WCAG AA contrast on the green theme; all actions keyboard-reachable; touch targets ≥ 44 px; loading skeletons everywhere; optimistic UI only for attendance toggles (safe upserts); destructive/financial actions always confirm with a summary of what will happen.
- Urdu: full `ur.json` catalog, `dir="rtl"` layout audit, Noto Nastaliq Urdu font subset.

---

## 8. BUILD PHASES (IMPLEMENTATION ORDER)

**Phase 0 — Foundation (3–4 days)**
Repo, Next.js 15 TS strict, Tailwind + shadcn theme, Supabase project, `@supabase/ssr` auth, migrations 0001–0003 (roles/permissions/profiles, auth hook, audit trigger fn), RLS baseline (default deny), middleware guards, layout shell + nav (role-aware), next-intl scaffold, Sentry, CI pipeline, keep-alive cron, seed script (roles, permissions, categories, org_settings, demo super admin).
**Exit:** login works, roles enforced, empty dashboard renders, CI green.

**Phase 1 — People & Money core (2 weeks)**
Employees module → Attendance module → Payroll (draft→finalize→paid, payslip PDF) → Loans (issue, auto-deduct, repayments). Payroll unit tests written BEFORE the UI.
**Exit:** full attendance→salary→payslip cycle works end-to-end with loans deducting correctly; RLS matrix tests pass.

**Phase 2 — Ledger & analytics (1 week)**
Categories, entry form (speed-optimized), day/week/month/year views, analytics RPCs + charts, void flow, CSV export, system entries wired from payroll/loans.
**Exit:** the "attractive ledger" demo works on a phone; totals reconcile with payroll entries.

**Phase 3 — Products, QR, bookings (1.5 weeks)**
Products CRUD + images + specs, QR generation + sticker/print-sheet PDFs, public `/p/[id]`, scan page, scan analytics; customers; bookings single-go flow + timeline + invoice PDF + stock decrement + ledger income links.
**Exit:** print a QR, scan with a phone, page loads < 1.5 s; booking → delivered → invoice cycle complete.

**Phase 4 — Polish & production (1 week)**
Dashboard KPIs/charts, reports module, audit UI + history tabs, settings module, Urdu catalog + RTL pass, PWA install (manifest + icons), backup automation, log retention job, E2E suite, performance pass (Lighthouse + explain analyze), security checklist sign-off (§3.3), UptimeRobot, deploy to `erp.rkengineering.pk`.
**Exit:** go-live checklist 100%; demo script (§10) rehearsed.

**Post-launch backlog (sell as add-ons):** WhatsApp notifications (paid per message), advance offline sync, multi-branch, biometric attendance device import, customer-facing booking status page, income tax/EOBI columns on payslips.

---

## 9. GO-LIVE CHECKLIST

- [ ] All §3.3 security items verified
- [ ] RLS matrix test suite green
- [ ] Payroll unit tests green (100% branch on lib/payroll)
- [ ] Backups: weekly pg_dump running, restore tested once (actually restore to a scratch project)
- [ ] Keep-alive + UptimeRobot active
- [ ] Sentry receiving events; alert email configured
- [ ] DB usage meter + 400 MB alert configured
- [ ] Custom domain + HTTPS on erp.rkengineering.pk (camera requires HTTPS)
- [ ] Seeded real data: employees, categories, initial products with printed QRs
- [ ] Client users created with correct roles; super admin MFA offered
- [ ] Deployed on Cloudflare Pages (free + commercial-compliant) — NOT Vercel Hobby
- [ ] Settlement cascade verified end-to-end on real-like data: finalize → loan decrements → mark paid → ledger entry appears → employee lifetime totals update → next month opens → void reverses everything
- [ ] 1-page Urdu/English quick-start guide handed to staff

---

## 10. DEMO SCRIPT (PITCH)

1. **QR wow (2 min):** hand them a printed sticker on a rotavator photo → they scan with their own phone → branded bilingual product page opens instantly. "Your customers and dealers can verify any machine like this."
2. **Ledger (3 min):** add a diesel expense on a phone in 10 seconds → month view updates → flip to year analytics. "Everything the business spends, one place, and you can see who entered every rupee."
3. **Attendance → salary (4 min):** mark today's attendance on the grid → open payroll → show the math breakdown per employee → finalize → payslip PDF with loan deduction visible. "Salaries calculate themselves and nobody can quietly change a finalized month."
4. **Booking (3 min):** scan a product into a new booking under PCAP with ballot ref → move status → invoice PDF. "Every subsidy booking with its allotment number, trackable start to finish."
5. **Transparency close (2 min):** open a record's History tab, show old→new values with names and timestamps. "This is why you can give staff access without worry — the system remembers everything."
6. **Ownership:** their domain, their data (exportable anytime), Urdu labels, works on the phones they already have.

---

## 11. ENVIRONMENT VARIABLES

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=        # server only — never NEXT_PUBLIC
SUPABASE_DB_URL=                  # for migrations/backup workflows (CI secrets)
NEXT_PUBLIC_APP_URL=https://erp.rkengineering.pk
SENTRY_DSN=
CRON_SECRET=                      # keep-alive route auth
```

---

## 12. OPERATIONS & COST NOTES

**12.1 Hosting (DECIDED — free):** **Cloudflare Pages/Workers** via the OpenNext Cloudflare adapter (`@opennextjs/cloudflare`). Free plan, commercial use allowed, unlimited static bandwidth, 100k Worker requests/day (a single factory's staff won't touch 5% of that), free SSL on `erp.rkengineering.pk`. This makes the ENTIRE stack $0/month: Cloudflare (hosting) + Supabase free (DB/auth/storage) + GitHub Actions free (CI, cron, backups) + Sentry free (errors) + UptimeRobot free (monitoring). Vercel is out: Hobby forbids commercial use, Pro costs money. Dev note: use `initOpenNextCloudflareForDev()` locally and verify Node APIs used are on Workers' supported list; `@react-pdf/renderer` runs client-side (download button) to stay clear of Worker CPU limits. You can still quote the client a small monthly for maintenance/backups — but it's margin, not cost recovery.

**12.2 Supabase free tier budget:** 500 MB DB / 1 GB Storage / 5 GB egress / 50k MAU — years of headroom for text data at one factory. Watch: audit log growth (retention job, §4.9), images (Storage not DB, compressed). Upgrade trigger: DB > 400 MB or client wants daily backups/SLA → Supabase Pro $25/mo.

**12.3 Keep-alive (mandatory):** free projects pause after 7 days of inactivity. `/api/keep-alive` (validates `CRON_SECRET`, runs `select 1` + a trivial read) hit by GitHub Actions schedule every 6 h AND UptimeRobot — two independent triggers so one failing doesn't take the client's business system down.

**12.4 Backups (mandatory):** weekly GitHub Actions: `pg_dump` → encrypted artifact + copy to a private Storage bucket; retain 8 weeks + 12 month-ends. Test restore quarterly. Also expose "Export all data (CSV zip)" in Settings so the client can self-serve — that's an ownership selling point.

**12.5 Monitoring:** UptimeRobot on `/api/health`; Sentry alerts to your email; monthly 10-minute ops review (DB size, error count, backup success).

---

*End of spec. Implementation starts at Phase 0. Any scope change gets written here first.*
