// @vitest-environment node
//
// RLS integration tests — spec RK_ERP_MASTER_SPEC.md §3.2, §4.x, §7.4.
//
// Unlike the rest of the suite (jsdom, mocked), this file makes real HTTP
// calls against a locally running Supabase stack (`npx supabase start`) and
// asserts on the ACTUAL row_permissions matrix + RLS policies in
// supabase/migrations/*.sql — lib/permissions.ts is a client-side mirror,
// not the thing under test here.
//
// Environment override: this file forces `node` via the pragma above
// instead of the project-wide jsdom default (vitest.config.ts). Two
// independent reasons:
//   1. It's a pure network/API integration test with no DOM involved, so
//      jsdom buys nothing and node is the more predictable environment for
//      raw fetch traffic.
//   2. lib/supabase/admin.ts (and anything importing it) pulls in the
//      `server-only` package, whose guard is a hard `throw` at module scope
//      regardless of `window`/environment (it depends on a bundler
//      "react-server" export condition Vite/Vitest doesn't apply) — so it
//      cannot be imported here under ANY vitest environment. This file
//      does NOT import lib/supabase/admin.ts; it builds the equivalent
//      service-role client inline (see `createServiceRoleClient` below).
//
// Env vars: NODE_ENV=test makes Next's own env loader (@next/env) skip
// .env.local by design (see its docs — testing tools should see the same
// defaults for everyone), and this project's local Supabase URL/keys live
// only in .env.local (no `.env`/`.env.test`). `loadDotEnvLocalIfNeeded()`
// below reads that file by hand before anything touches process.env, using
// the well-known local dev keys already committed there — never real
// credentials.

import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

loadDotEnvLocalIfNeeded();

function loadDotEnvLocalIfNeeded() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!existsSync(envPath) || process.env.NEXT_PUBLIC_SUPABASE_URL) return;
  for (const line of readFileSync(envPath, "utf-8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = value;
  }
}

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;

if (!SUPABASE_URL || !ANON_KEY || !SERVICE_ROLE_KEY) {
  throw new Error(
    "Missing Supabase local dev env vars — run `npx supabase start` and confirm .env.local is populated."
  );
}

// Mirrors lib/supabase/admin.ts's createAdminClient(), inlined so this file
// never imports the `server-only`-guarded module (see file header). Used
// ONLY for test setup/teardown — never for the assertions themselves.
function createServiceRoleClient(): SupabaseClient<Database> {
  return createClient<Database>(SUPABASE_URL, SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

function createAnonClient(): SupabaseClient<Database> {
  return createClient<Database>(SUPABASE_URL, ANON_KEY, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
}

async function signInAs(email: string, password: string): Promise<SupabaseClient<Database>> {
  const client = createAnonClient();
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`Sign-in failed for ${email}: ${error.message}`);
  return client;
}

const TEST_PASSWORD = "Rls-Test-P@ssw0rd-2026!";
const TEST_PREFIX = "RLSTEST";
const EMAILS = {
  superAdmin: "rls-test-super-admin@rk-erp-test.local",
  admin: "rls-test-admin@rk-erp-test.local",
  moderator: "rls-test-moderator@rk-erp-test.local",
  roleChangeTarget: "rls-test-role-change-target@rk-erp-test.local",
};

// Creates (or re-creates) a user by email so the suite is idempotent across
// runs even if a previous run crashed before its afterAll cleanup executed.
async function ensureFreshUser(
  admin: SupabaseClient<Database>,
  email: string,
  metadata: { full_name: string; role: string }
): Promise<User> {
  const { data: list, error: listError } = await admin.auth.admin.listUsers({ perPage: 1000 });
  if (listError) throw listError;
  const stale = list.users.find((u) => u.email === email);
  if (stale) {
    await admin.auth.admin.deleteUser(stale.id);
  }
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: TEST_PASSWORD,
    email_confirm: true,
    user_metadata: metadata,
  });
  if (error || !data.user) throw new Error(`createUser(${email}) failed: ${error?.message}`);
  return data.user;
}

let service: SupabaseClient<Database>;
let anon: SupabaseClient<Database>;
let superAdmin: SupabaseClient<Database>;
let admin: SupabaseClient<Database>;
let moderator: SupabaseClient<Database>;

let superAdminUser: User;
let adminUser: User;
let moderatorUser: User;
let roleChangeTargetUser: User;

let employeeId: string;
let disposableEmployeeId: string; // soft-deleted mid-suite, never restored
let loanId: string;
let salaryRunId: string;
let categoryId: string; // throwaway ledger_categories row, soft-deleted mid-suite
let productId: string;
let customerId: string;
let bookingId: string;
let moderatorAttendanceId: string;
let moderatorLedgerEntryId: string;

let originalOrgName: string;

beforeAll(async () => {
  service = createServiceRoleClient();
  anon = createAnonClient();

  // Defensive pre-cleanup in case an earlier run crashed before its afterAll.
  await service.from("employees").delete().like("emp_code", `${TEST_PREFIX}%`);
  await service.from("products").delete().like("sku", `${TEST_PREFIX}%`);
  await service.from("customers").delete().like("name", `${TEST_PREFIX}%`);
  await service.from("ledger_categories").delete().like("name", `${TEST_PREFIX}%`);

  superAdminUser = await ensureFreshUser(service, EMAILS.superAdmin, {
    full_name: "RLS Test Super Admin",
    role: "super_admin",
  });
  adminUser = await ensureFreshUser(service, EMAILS.admin, {
    full_name: "RLS Test Admin",
    role: "admin",
  });
  moderatorUser = await ensureFreshUser(service, EMAILS.moderator, {
    full_name: "RLS Test Moderator",
    role: "moderator",
  });
  roleChangeTargetUser = await ensureFreshUser(service, EMAILS.roleChangeTarget, {
    full_name: "RLS Test Role Change Target",
    role: "moderator",
  });

  superAdmin = await signInAs(EMAILS.superAdmin, TEST_PASSWORD);
  admin = await signInAs(EMAILS.admin, TEST_PASSWORD);
  moderator = await signInAs(EMAILS.moderator, TEST_PASSWORD);

  // --- baseline test data, created as super_admin (has every write permission) ---
  const { data: employee, error: employeeError } = await superAdmin
    .from("employees")
    .insert({
      emp_code: `${TEST_PREFIX}-EMP-${Date.now()}`,
      full_name: "RLS Test Employee",
      designation: "Welder",
      date_joined: "2024-01-01",
      base_salary: 30000,
      created_by: superAdminUser.id,
    })
    .select()
    .single();
  if (employeeError) throw employeeError;
  employeeId = employee.id;

  const { data: disposableEmployee, error: disposableEmployeeError } = await superAdmin
    .from("employees")
    .insert({
      emp_code: `${TEST_PREFIX}-EMP-DISPOSABLE-${Date.now()}`,
      full_name: "RLS Test Disposable Employee",
      designation: "Helper",
      date_joined: "2024-01-01",
      base_salary: 25000,
      created_by: superAdminUser.id,
    })
    .select()
    .single();
  if (disposableEmployeeError) throw disposableEmployeeError;
  disposableEmployeeId = disposableEmployee.id;

  const { data: loan, error: loanError } = await superAdmin
    .from("loans")
    .insert({
      employee_id: employeeId,
      principal: 5000,
      outstanding: 5000,
      installment_amount: 1000,
      start_period: "2026-01-01",
      approved_by: superAdminUser.id,
    })
    .select()
    .single();
  if (loanError) throw loanError;
  loanId = loan.id;

  const { error: repaymentError } = await superAdmin.from("loan_repayments").insert({
    loan_id: loanId,
    amount: 1000,
    method: "cash",
    recorded_by: superAdminUser.id,
  });
  if (repaymentError) throw repaymentError;

  const { data: salaryRun, error: salaryRunError } = await superAdmin
    .from("salary_runs")
    .insert({
      employee_id: employeeId,
      period_month: "2026-06-01",
      base_salary_snapshot: 30000,
      salary_type_snapshot: "monthly",
      standard_days_snapshot: 26,
      days_present: 26,
      days_paid_leave: 0,
      days_unpaid: 0,
      overtime_hours: 0,
      earned_base: 30000,
      overtime_amount: 0,
      net_pay: 30000,
      status: "draft",
      created_by: superAdminUser.id,
    })
    .select()
    .single();
  if (salaryRunError) throw salaryRunError;
  salaryRunId = salaryRun.id;

  const { data: category, error: categoryError } = await superAdmin
    .from("ledger_categories")
    .insert({ name: `${TEST_PREFIX}-Category-${Date.now()}`, kind: "expense" })
    .select()
    .single();
  if (categoryError) throw categoryError;
  categoryId = category.id;

  const { data: product, error: productError } = await superAdmin
    .from("products")
    .insert({
      sku: `${TEST_PREFIX}-SKU-${Date.now()}`,
      name: "RLS Test Product",
      category: "Test",
      status: "active",
    })
    .select()
    .single();
  if (productError) throw productError;
  productId = product.id;

  const { data: customer, error: customerError } = await superAdmin
    .from("customers")
    .insert({ name: `${TEST_PREFIX}-Customer-${Date.now()}`, customer_type: "farmer" })
    .select()
    .single();
  if (customerError) throw customerError;
  customerId = customer.id;

  const { data: orgSettings } = await service.from("org_settings").select("org_name").eq("id", 1).single();
  originalOrgName = orgSettings?.org_name ?? "RK Engineering";
}, 30000);

afterAll(async () => {
  // Restore the singleton row mutated by the settings.manage test.
  await service.from("org_settings").update({ org_name: originalOrgName }).eq("id", 1);

  // Delete children before parents to satisfy FK constraints (loans and
  // salary_runs are RESTRICT, not CASCADE, on loan_repayments).
  await service.from("ledger_entries").delete().eq("source", "loan").eq("source_id", loanId);
  if (moderatorLedgerEntryId) await service.from("ledger_entries").delete().eq("id", moderatorLedgerEntryId);
  await service.from("loan_repayments").delete().eq("loan_id", loanId);
  if (bookingId) await service.from("bookings").delete().eq("id", bookingId); // cascades booking_items/booking_events
  await service.from("product_scans").delete().eq("product_id", productId);
  if (moderatorAttendanceId) await service.from("attendance").delete().eq("id", moderatorAttendanceId);
  await service.from("loans").delete().eq("id", loanId);
  await service.from("salary_runs").delete().eq("id", salaryRunId);
  await service.from("products").delete().eq("id", productId);
  await service.from("customers").delete().eq("id", customerId);
  await service.from("employees").delete().in("id", [employeeId, disposableEmployeeId]);
  await service.from("ledger_categories").delete().eq("id", categoryId);

  const userIds = [superAdminUser, adminUser, moderatorUser, roleChangeTargetUser]
    .filter(Boolean)
    .map((u) => u.id);
  if (userIds.length > 0) {
    await service.from("audit_logs").delete().in("changed_by", userIds);
  }

  // Deleting the auth user cascades to its profiles row (0001: `id ...
  // references auth.users (id) on delete cascade`).
  for (const user of [superAdminUser, adminUser, moderatorUser, roleChangeTargetUser]) {
    if (user) await service.auth.admin.deleteUser(user.id);
  }
}, 30000);

// ---------------------------------------------------------------------------
// spec §3.2 matrix: moderator has ZERO salary/loan visibility.
// supabase/migrations/0001_roles_permissions_profiles.sql lines 115-121 give
// moderator neither payroll.read nor loans.read.
// ---------------------------------------------------------------------------
describe("moderator: zero salary/loan visibility", () => {
  it("moderator cannot select the test salary_run (0009_payroll.sql: payroll.read gate)", async () => {
    const { data } = await moderator.from("salary_runs").select("id").eq("id", salaryRunId);
    expect(data).toHaveLength(0);
  });

  it("super_admin CAN see that same salary_run row (proves it exists, moderator's 0 isn't vacuous)", async () => {
    const { data } = await superAdmin.from("salary_runs").select("id").eq("id", salaryRunId);
    expect(data).toHaveLength(1);
  });

  it("moderator cannot select salary_adjustments for the test run", async () => {
    const { data } = await moderator.from("salary_adjustments").select("id").eq("salary_run_id", salaryRunId);
    expect(data).toHaveLength(0);
  });

  it("moderator cannot select the test loan (0008_loans.sql: loans.read gate)", async () => {
    const { data } = await moderator.from("loans").select("id").eq("id", loanId);
    expect(data).toHaveLength(0);
  });

  it("admin CAN see that same loan row (proves it exists, moderator's 0 isn't vacuous)", async () => {
    const { data } = await admin.from("loans").select("id").eq("id", loanId);
    expect(data).toHaveLength(1);
  });

  it("moderator cannot select loan_repayments for the test loan", async () => {
    const { data } = await moderator.from("loan_repayments").select("id").eq("loan_id", loanId);
    expect(data).toHaveLength(0);
  });

  it("super_admin CAN see that same loan_repayment row (proves it exists, moderator's 0 isn't vacuous)", async () => {
    const { data } = await superAdmin.from("loan_repayments").select("id").eq("loan_id", loanId);
    expect(data).toHaveLength(1);
  });
});

// ---------------------------------------------------------------------------
// spec §3.2 matrix: moderator IS the data-entry role — full read/write on
// attendance, ledger_entries, bookings, customers.
// ---------------------------------------------------------------------------
describe("moderator: data-entry access", () => {
  it("moderator can insert attendance (0006_attendance.sql: attendance.write)", async () => {
    const { data, error } = await moderator
      .from("attendance")
      .insert({
        employee_id: employeeId,
        att_date: "2026-01-15",
        status: "present",
        marked_by: moderatorUser.id,
      })
      .select()
      .single();
    expect(error).toBeFalsy();
    expect(data?.id).toBeTruthy();
    moderatorAttendanceId = data!.id;
  });

  it("moderator can select the attendance row it just inserted (attendance.read)", async () => {
    const { data } = await moderator.from("attendance").select("id").eq("id", moderatorAttendanceId);
    expect(data).toHaveLength(1);
  });

  it("moderator can insert a manual ledger_entries row (0007_ledger_entries.sql: ledger.write)", async () => {
    const { data: category } = await moderator
      .from("ledger_categories")
      .select("id")
      .eq("name", "Misc Expense")
      .single();
    const { data, error } = await moderator
      .from("ledger_entries")
      .insert({
        entry_date: "2026-01-15",
        kind: "expense",
        category_id: category!.id,
        amount: 500,
        entered_by: moderatorUser.id,
      })
      .select()
      .single();
    expect(error).toBeFalsy();
    expect(data?.id).toBeTruthy();
    moderatorLedgerEntryId = data!.id;
  });

  it("moderator can select ledger_entries (ledger.read)", async () => {
    const { data } = await moderator.from("ledger_entries").select("id").eq("id", moderatorLedgerEntryId);
    expect(data).toHaveLength(1);
  });

  it("moderator can select customers (customers.read)", async () => {
    const { data } = await moderator.from("customers").select("id").eq("id", customerId);
    expect(data).toHaveLength(1);
  });

  it("moderator can insert customers (customers.write)", async () => {
    const { data, error } = await moderator
      .from("customers")
      .insert({ name: `${TEST_PREFIX}-Moderator-Customer-${Date.now()}`, customer_type: "farmer" })
      .select()
      .single();
    expect(error).toBeFalsy();
    expect(data?.id).toBeTruthy();
    await service.from("customers").delete().eq("id", data!.id);
  });

  it("moderator can create a booking via create_booking() (0013_bookings.sql: bookings.write)", async () => {
    const { data, error } = await moderator.rpc("create_booking", {
      p_customer_id: customerId,
      p_subsidy_scheme: "none",
      p_booking_date: "2026-01-15",
      p_advance_amount: 0,
      p_items: [{ product_id: productId, quantity: 1, unit_price: 1000 }],
    });
    expect(error).toBeFalsy();
    expect(data).toBeTruthy();
    bookingId = data as string;
  });

  it("moderator can select the booking it just created (bookings.read)", async () => {
    const { data } = await moderator.from("bookings").select("id").eq("id", bookingId);
    expect(data).toHaveLength(1);
  });
});

// ---------------------------------------------------------------------------
// spec §3.2: users.manage / settings.manage are super_admin-exclusive.
// 0004_org_settings_and_categories.sql (org_settings update policy) and
// 0001_roles_permissions_profiles.sql lines 177-181 (profiles update policy).
// ---------------------------------------------------------------------------
describe("settings.manage / users.manage: super_admin only", () => {
  it("moderator cannot update org_settings", async () => {
    const { data } = await moderator.from("org_settings").update({ org_name: "Hacked by moderator" }).eq("id", 1).select();
    expect(data).toHaveLength(0);
  });

  it("admin cannot update org_settings (admin lacks settings.manage per the matrix)", async () => {
    const { data } = await admin.from("org_settings").update({ org_name: "Hacked by admin" }).eq("id", 1).select();
    expect(data).toHaveLength(0);
  });

  it("super_admin CAN update org_settings", async () => {
    const { data, error } = await superAdmin
      .from("org_settings")
      .update({ org_name: "RLS Test Org Name" })
      .eq("id", 1)
      .select();
    expect(error).toBeFalsy();
    expect(data).toHaveLength(1);
    expect(data?.[0].org_name).toBe("RLS Test Org Name");
  });

  it("moderator cannot change another user's profiles.role", async () => {
    const { data } = await moderator
      .from("profiles")
      .update({ role: "admin" })
      .eq("id", roleChangeTargetUser.id)
      .select();
    expect(data).toHaveLength(0);
  });

  it("admin cannot change another user's profiles.role (admin lacks users.manage)", async () => {
    const { data } = await admin
      .from("profiles")
      .update({ role: "admin" })
      .eq("id", roleChangeTargetUser.id)
      .select();
    expect(data).toHaveLength(0);
  });

  it("super_admin CAN change another user's profiles.role", async () => {
    const { data, error } = await superAdmin
      .from("profiles")
      .update({ role: "admin" })
      .eq("id", roleChangeTargetUser.id)
      .select();
    expect(error).toBeFalsy();
    expect(data).toHaveLength(1);
    expect(data?.[0].role).toBe("admin");
  });

  it("moderator can only select its own profiles row, never another user's", async () => {
    const { data } = await moderator
      .from("profiles")
      .select("id")
      .in("id", [superAdminUser.id, adminUser.id]);
    expect(data).toHaveLength(0);
  });

  it("super_admin can select every test user's profiles row (users.manage grants full read)", async () => {
    const { data } = await superAdmin
      .from("profiles")
      .select("id")
      .in("id", [superAdminUser.id, adminUser.id, moderatorUser.id]);
    expect(data).toHaveLength(3);
  });

  it("moderator cannot call get_db_size() (0014_settings_helpers.sql: settings.manage)", async () => {
    const { error } = await moderator.rpc("get_db_size");
    expect(error).toBeTruthy();
    expect(error?.message).toMatch(/settings\.manage/);
  });

  it("super_admin CAN call get_db_size()", async () => {
    const { data, error } = await superAdmin.rpc("get_db_size");
    expect(error).toBeFalsy();
    expect(typeof data).toBe("number");
  });
});

// ---------------------------------------------------------------------------
// spec §4.4/§4.4.1: admin has payroll.read/payroll.write but NOT
// payroll.finalize — only super_admin can finalize (or void) a payroll
// month. 0009_payroll.sql's finalize_payroll_month()/void_salary_run()
// both gate on authorize('payroll.finalize') as their first statement.
// ---------------------------------------------------------------------------
describe("payroll.finalize: super_admin only (admin reads but cannot finalize)", () => {
  it("admin CAN select the draft salary_run (payroll.read)", async () => {
    const { data } = await admin.from("salary_runs").select("id, status").eq("id", salaryRunId);
    expect(data).toHaveLength(1);
    expect(data?.[0].status).toBe("draft");
  });

  it("admin CAN select the test loan (loans.read)", async () => {
    const { data } = await admin.from("loans").select("id").eq("id", loanId);
    expect(data).toHaveLength(1);
  });

  const finalizeArgs = {
    p_period_month: "2026-06-01",
    p_runs: [
      {
        employee_id: "",
        base_salary_snapshot: 30000,
        salary_type_snapshot: "monthly",
        standard_days_snapshot: 26,
        days_present: 26,
        days_paid_leave: 0,
        days_unpaid: 0,
        overtime_hours: 0,
        earned_base: 30000,
        overtime_amount: 0,
        bonus_total: 0,
        deduction_total: 0,
        loan_repayment: 0,
        net_pay: 30000,
      },
    ],
  };

  it("admin CANNOT finalize_payroll_month (no payroll.finalize permission)", async () => {
    const args = { ...finalizeArgs, p_runs: [{ ...finalizeArgs.p_runs[0], employee_id: employeeId }] };
    const { error } = await admin.rpc("finalize_payroll_month", args);
    expect(error).toBeTruthy();
    expect(error?.message).toMatch(/payroll\.finalize/);
  });

  it("moderator CANNOT finalize_payroll_month either", async () => {
    const args = { ...finalizeArgs, p_runs: [{ ...finalizeArgs.p_runs[0], employee_id: employeeId }] };
    const { error } = await moderator.rpc("finalize_payroll_month", args);
    expect(error).toBeTruthy();
    expect(error?.message).toMatch(/payroll\.finalize/);
  });

  it("admin CANNOT call void_salary_run either (same payroll.finalize gate)", async () => {
    const { error } = await admin.rpc("void_salary_run", { p_salary_run_id: salaryRunId, p_reason: "test" });
    expect(error).toBeTruthy();
    expect(error?.message).toMatch(/payroll\.finalize/);
  });

  it("super_admin CAN finalize_payroll_month", async () => {
    const args = { ...finalizeArgs, p_runs: [{ ...finalizeArgs.p_runs[0], employee_id: employeeId }] };
    const { error } = await superAdmin.rpc("finalize_payroll_month", args);
    expect(error).toBeFalsy();

    const { data } = await superAdmin.from("salary_runs").select("status").eq("id", salaryRunId).single();
    expect(data?.status).toBe("finalized");
  });
});

// ---------------------------------------------------------------------------
// spec §7.4: "Public (anon) access exists on exactly one path" — the
// public_products view (select) and the log_product_scan() RPC (insert),
// both granted in 0011_products.sql. Everything else denies anon outright.
// ---------------------------------------------------------------------------
describe("anon: default-deny except the public product path", () => {
  it("anon is denied on employees", async () => {
    const { error } = await anon.from("employees").select("id").limit(1);
    expect(error).toBeTruthy();
  });

  it("anon is denied on customers", async () => {
    const { error } = await anon.from("customers").select("id").limit(1);
    expect(error).toBeTruthy();
  });

  it("anon is denied on ledger_entries", async () => {
    const { error } = await anon.from("ledger_entries").select("id").limit(1);
    expect(error).toBeTruthy();
  });

  it("anon is denied on salary_runs", async () => {
    const { error } = await anon.from("salary_runs").select("id").limit(1);
    expect(error).toBeTruthy();
  });

  it("anon is denied on loans", async () => {
    const { error } = await anon.from("loans").select("id").limit(1);
    expect(error).toBeTruthy();
  });

  it("anon is denied on profiles", async () => {
    const { error } = await anon.from("profiles").select("id").limit(1);
    expect(error).toBeTruthy();
  });

  it("anon is denied on org_settings", async () => {
    const { error } = await anon.from("org_settings").select("id").limit(1);
    expect(error).toBeTruthy();
  });

  it("anon is denied a direct select on the base products table", async () => {
    const { error } = await anon.from("products").select("id").eq("id", productId);
    expect(error).toBeTruthy();
  });

  it("anon is denied a direct insert into products", async () => {
    const { error } = await anon.from("products").insert({ sku: "anon-hack", name: "x", category: "x" });
    expect(error).toBeTruthy();
  });

  it("anon is denied a direct insert into product_scans (only log_product_scan() may write it)", async () => {
    const { error } = await anon.from("product_scans").insert({ product_id: productId });
    expect(error).toBeTruthy();
  });

  it("anon CAN select the test product through public_products", async () => {
    const { data, error } = await anon.from("public_products").select("id, sku").eq("id", productId);
    expect(error).toBeFalsy();
    expect(data).toHaveLength(1);
  });

  it("anon CAN call log_product_scan() — the one public write path", async () => {
    const { error } = await anon.rpc("log_product_scan", { p_product_id: productId });
    expect(error).toBeFalsy();

    const { data } = await service.from("products").select("qr_scan_count").eq("id", productId).single();
    expect(data?.qr_scan_count).toBeGreaterThan(0);
  });
});

// ---------------------------------------------------------------------------
// Soft-delete visibility. ledger_categories and employees both widen their
// SELECT policy to "deleted_at is null or authorize('<the delete-gating
// permission>')" (0015_fix_ledger_categories_soft_delete_rls.sql,
// 0017_fix_soft_delete_rls_returning.sql) so PostgREST's implicit-RETURNING
// check on the soft-delete UPDATE itself doesn't self-reject — Postgres
// evaluates a table's SELECT policy against the post-update row to build
// UPDATE's RETURNING result even when the client didn't ask for
// representation. Only the role holding that delete-gating permission
// (settings.manage for categories, employees.delete for employees — in this
// app only super_admin, per 0001's role_permissions) can still see the row
// after it's soft-deleted; every other role is denied same as before.
// ---------------------------------------------------------------------------
describe("soft-deleted rows stay hidden from normal SELECTs", () => {
  // Fixed by 0017_fix_soft_delete_rls_returning.sql — was a genuine bug
  // (see final report from the RLS-matrix agent): employees never got the
  // 0015 treatment, so this soft-delete UPDATE 42501'd for every role,
  // including super_admin, even though super_admin holds employees.delete.
  it("employees: a soft-delete UPDATE succeeds for super_admin (0017 fix)", async () => {
    const { error: updateError } = await superAdmin
      .from("employees")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", disposableEmployeeId);
    expect(updateError).toBeFalsy();

    const { data } = await superAdmin.from("employees").select("id").eq("id", disposableEmployeeId);
    expect(data).toHaveLength(1);
  });

  it("employees: admin (no employees.delete) does NOT see that same soft-deleted row", async () => {
    const { data } = await admin.from("employees").select("id").eq("id", disposableEmployeeId);
    expect(data).toHaveLength(0);
  });

  it("employees: moderator does NOT see it either", async () => {
    const { data } = await moderator.from("employees").select("id").eq("id", disposableEmployeeId);
    expect(data).toHaveLength(0);
  });

  it("ledger_categories: super_admin (settings.manage) still sees its own soft-deleted row (0015 fix)", async () => {
    const { error: updateError } = await superAdmin
      .from("ledger_categories")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", categoryId);
    expect(updateError).toBeFalsy();

    const { data } = await superAdmin.from("ledger_categories").select("id").eq("id", categoryId);
    expect(data).toHaveLength(1);
  });

  it("ledger_categories: admin (no settings.manage) does NOT see that same soft-deleted row", async () => {
    const { data } = await admin.from("ledger_categories").select("id").eq("id", categoryId);
    expect(data).toHaveLength(0);
  });

  it("ledger_categories: moderator does NOT see it either", async () => {
    const { data } = await moderator.from("ledger_categories").select("id").eq("id", categoryId);
    expect(data).toHaveLength(0);
  });
});
