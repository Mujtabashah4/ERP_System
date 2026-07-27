import { test, expect } from "@playwright/test";
import { getServiceClient, uniqueSuffix } from "./helpers";

// Spec §7.3 critical path: "mark attendance -> generate payroll -> finalize
// -> payslip". The app has no per-employee payslip document anywhere yet
// (grep for "payslip" turns up only a rounding-comment reference, and
// employees/[id]'s Salary tab still shows the static placeholder "Salary run
// history and payslips will show here once the Payroll module is built" —
// app/(dashboard)/employees/[id]/page.tsx:149-151 — even though payroll
// itself is fully built). So this test verifies the path as far as the UI
// actually goes: attendance -> draft -> finalized.
//
// The employee fixture is seeded directly (service role), not through the
// employees/new UI — creating an employee isn't itself part of this
// critical path, and doing it via API keeps this spec independent of the
// Employees module's own form.

test.describe.configure({ mode: "serial" });

let employeeId: string;
let fullName: string;

test.beforeAll(async () => {
  const supabase = getServiceClient();
  const suffix = uniqueSuffix();
  fullName = `E2E Payroll Employee ${suffix}`;

  const { data, error } = await supabase
    .from("employees")
    .insert({
      emp_code: `E2E-${suffix}`,
      full_name: fullName,
      designation: "E2E Tester",
      date_joined: new Date().toISOString().slice(0, 10),
      employment_status: "active",
      salary_type: "monthly",
      base_salary: 60000,
      standard_monthly_days: 26,
      standard_daily_hours: 8,
      overtime_multiplier: 1.5,
    })
    .select("id")
    .single();

  if (error || !data) throw new Error(`Failed to seed test employee: ${error?.message}`);
  employeeId = data.id;
});

test.afterAll(async () => {
  if (!employeeId) return;
  const supabase = getServiceClient();

  // Children before parent: salary_adjustments -> salary_runs -> attendance -> employees.
  const { data: runs } = await supabase.from("salary_runs").select("id").eq("employee_id", employeeId);
  const runIds = (runs ?? []).map((r) => r.id);
  if (runIds.length > 0) {
    await supabase.from("salary_adjustments").delete().in("salary_run_id", runIds);
  }
  await supabase.from("salary_runs").delete().eq("employee_id", employeeId);
  await supabase.from("attendance").delete().eq("employee_id", employeeId);
  await supabase.from("employees").delete().eq("id", employeeId);
});

test("mark attendance, generate a draft, and finalize the month", async ({ page }) => {
  // 1. Mark today's attendance as present.
  await page.goto("/attendance");
  await expect(page.getByRole("heading", { name: "Attendance" })).toBeVisible();

  const attendanceRow = page.getByText(fullName, { exact: true }).locator("xpath=..").locator("xpath=..");
  await attendanceRow.getByRole("button", { name: "Present" }).click();
  await page.getByRole("button", { name: "Save", exact: true }).first().click();
  await expect(page.getByText(/Attendance saved for/)).toBeVisible();

  // 2. Generate payroll drafts for the current month.
  await page.goto("/payroll");
  await expect(page.getByRole("heading", { name: "Payroll" })).toBeVisible();

  const payrollRow = page.getByRole("row").filter({ hasText: fullName });
  await expect(payrollRow).toContainText("not generated");

  await page.getByRole("button", { name: "Generate drafts" }).click();
  await expect(payrollRow).toContainText("Draft", { timeout: 15_000 });

  // 3. Finalize the month (behind a confirm dialog per spec §7.5 "destructive/
  //    financial actions always confirm with a summary of what will happen").
  await page.getByRole("button", { name: "Finalize month" }).click();
  const confirmDialog = page.getByRole("alertdialog");
  await expect(confirmDialog).toBeVisible();
  await confirmDialog.getByRole("button", { name: "Finalize", exact: true }).click();

  await expect(payrollRow).toContainText("Finalized", { timeout: 15_000 });
});
