import { test, expect } from "@playwright/test";
import { getServiceClient, uniqueSuffix } from "./helpers";
import { formatPkr } from "../lib/format";

// Spec Phase 4 exit criterion: "Settlement cascade verified end-to-end on
// real-like data: finalize -> loan decrements -> mark paid -> ledger entry
// appears -> employee lifetime totals update -> next month opens -> void
// reverses everything." Builds on attendance-payroll.spec.ts's path
// (attendance -> draft -> finalize -> payslip) by folding an active loan
// into the same run and following it all the way through mark-paid, the
// attendance-lock side effect, and a full void.

test.describe.configure({ mode: "serial" });

const BASE_SALARY = 60000;
const LOAN_PRINCIPAL = 10000;
const INSTALLMENT = 2000;

// Matches app/(dashboard)/payroll/page.tsx's own currentPeriodMonth() —
// the loan's start_period has to line up with whatever period_month
// "Generate drafts" actually resolves to.
function currentPeriodMonth(): string {
  const now = new Date(Date.now() + 5 * 60 * 60 * 1000); // Asia/Karachi, UTC+5
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString().slice(0, 10);
}

// Same UTC+5 shift as lib/ledger-period.ts's todayKarachi() — the ledger
// page's default "day" view is keyed off this, not the test runner's own
// local timezone, so the paid_date filled into markPaid must match it too.
function todayKarachi(): string {
  return new Date(Date.now() + 5 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

let employeeId: string;
let loanId: string;
let fullName: string;

test.beforeAll(async () => {
  const supabase = getServiceClient();
  const suffix = uniqueSuffix();
  fullName = `E2E Cascade Employee ${suffix}`;

  const { data: employee, error: empError } = await supabase
    .from("employees")
    .insert({
      emp_code: `E2E-SC-${suffix}`,
      full_name: fullName,
      designation: "E2E Tester",
      date_joined: new Date().toISOString().slice(0, 10),
      employment_status: "active",
      salary_type: "monthly",
      base_salary: BASE_SALARY,
      standard_monthly_days: 26,
      standard_daily_hours: 8,
      overtime_multiplier: 1.5,
    })
    .select("id")
    .single();
  if (empError || !employee) throw new Error(`Failed to seed test employee: ${empError?.message}`);
  employeeId = employee.id;

  const { data: profile, error: profileError } = await supabase.from("profiles").select("id").limit(1).single();
  if (profileError || !profile) throw new Error(`Failed to find a profile for loan approved_by: ${profileError?.message}`);

  const { data: loan, error: loanError } = await supabase
    .from("loans")
    .insert({
      employee_id: employeeId,
      kind: "loan",
      principal: LOAN_PRINCIPAL,
      outstanding: LOAN_PRINCIPAL,
      installment_amount: INSTALLMENT,
      start_period: currentPeriodMonth(),
      status: "active",
      approved_by: profile.id,
    })
    .select("id")
    .single();
  if (loanError || !loan) throw new Error(`Failed to seed test loan: ${loanError?.message}`);
  loanId = loan.id;
});

test.afterAll(async () => {
  if (!employeeId) return;
  const supabase = getServiceClient();

  // Children before parents: salary_adjustments/ledger_entries ->
  // salary_runs; loan_repayments -> loans; attendance/loans -> employees.
  const { data: runs } = await supabase.from("salary_runs").select("id").eq("employee_id", employeeId);
  const runIds = (runs ?? []).map((r) => r.id);
  if (runIds.length > 0) {
    await supabase.from("salary_adjustments").delete().in("salary_run_id", runIds);
    await supabase.from("ledger_entries").delete().eq("source", "payroll").in("source_id", runIds);
  }
  if (loanId) await supabase.from("loan_repayments").delete().eq("loan_id", loanId);
  await supabase.from("salary_runs").delete().eq("employee_id", employeeId);
  if (loanId) await supabase.from("loans").delete().eq("id", loanId);
  await supabase.from("attendance").delete().eq("employee_id", employeeId);
  await supabase.from("employees").delete().eq("id", employeeId);
});

test("finalize decrements the loan, mark-paid posts a ledger entry, void reverses everything", async ({ page }) => {
  const attendanceRow = page.getByText(fullName, { exact: true }).locator("xpath=..").locator("xpath=..");

  // 1. Mark today's attendance present.
  await page.goto("/attendance");
  await attendanceRow.getByRole("button", { name: "Present" }).click();
  await page.getByRole("button", { name: "Save", exact: true }).first().click();
  await expect(page.getByText(/Attendance saved for/)).toBeVisible();

  // 2. Generate a draft — the active loan's installment is folded in
  // automatically (lib/actions/payroll.ts's generateDrafts, via
  // allocateLoanRepayments), no separate step needed.
  await page.goto("/payroll");
  const payrollRow = page.getByRole("row").filter({ hasText: fullName });
  await page.getByRole("button", { name: "Generate drafts" }).click();
  await expect(payrollRow).toContainText("Draft", { timeout: 15_000 });
  await expect(payrollRow).toContainText(formatPkr(INSTALLMENT));

  // 3. Finalize -> loan decrements (finalize_payroll_month writes the
  // loan_repayments row, which the apply_loan_repayment trigger uses to
  // decrement loans.outstanding).
  await page.getByRole("button", { name: "Finalize month" }).click();
  const confirmDialog = page.getByRole("alertdialog");
  await expect(confirmDialog).toBeVisible();
  await confirmDialog.getByRole("button", { name: "Finalize", exact: true }).click();
  await expect(payrollRow).toContainText("Finalized", { timeout: 15_000 });

  await page.goto(`/loans/${loanId}`);
  await expect(page.getByText(formatPkr(LOAN_PRINCIPAL - INSTALLMENT), { exact: true })).toBeVisible();
  await expect(page.getByText(formatPkr(INSTALLMENT), { exact: true })).toBeVisible(); // repayment history row

  // 4. Attendance for this (now-finalized) month is locked.
  await page.goto("/attendance");
  await page.getByRole("button", { name: "Save", exact: true }).first().click();
  await expect(page.getByText(/locked by a finalized payroll run/)).toBeVisible();

  // 5. Mark paid -> a "Salary payment" ledger entry appears.
  await page.goto("/payroll");
  await payrollRow.getByRole("button", { name: "Mark paid" }).click();
  const markPaidDialog = page.getByRole("dialog");
  await expect(markPaidDialog).toBeVisible();
  await markPaidDialog.getByLabel("Paid date").fill(todayKarachi());
  await markPaidDialog.getByRole("button", { name: "Mark paid", exact: true }).click();
  await expect(payrollRow).toContainText("Paid", { timeout: 15_000 });

  // The party name renders inline inside one combined text node ("<party>
  // · Salary payment Cash · by <user>"), not as its own element — a
  // substring match, not exact:true.
  await page.goto("/ledger");
  await expect(page.getByText(fullName)).toBeVisible();

  // 6. Void -> everything reverses: loan balance restored, ledger entry
  // voided (stays visible, strikethrough), attendance unlocks again.
  await page.goto("/payroll");
  await payrollRow.getByRole("button", { name: "Void" }).click();
  const voidDialog = page.getByRole("dialog");
  await expect(voidDialog).toBeVisible();
  await voidDialog.getByLabel("Reason").fill("E2E settlement cascade test — reversing");
  await voidDialog.getByRole("button", { name: "Void", exact: true }).click();
  await expect(payrollRow).toContainText("Voided", { timeout: 15_000 });

  await page.goto(`/loans/${loanId}`);
  await expect(page.getByText(formatPkr(LOAN_PRINCIPAL), { exact: true })).toBeVisible();

  // Voided entries stay visible (strikethrough) rather than disappearing —
  // this test's employee/entry is unique, so a page-level check is enough
  // without needing to scope to the specific row.
  await page.goto("/ledger");
  await expect(page.getByText(fullName)).toBeVisible();
  await expect(page.getByText("voided")).toBeVisible();

  await page.goto("/attendance");
  await page.getByRole("button", { name: "Save", exact: true }).first().click();
  await expect(page.getByText(/Attendance saved for/)).toBeVisible();
});
