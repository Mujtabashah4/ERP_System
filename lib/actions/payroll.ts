"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import {
  summarizeAttendance,
  calculateMonthlySalary,
  calculateDailyWageSalary,
  allocateLoanRepayments,
  totalLoanRepayment,
  computeNetPay,
  type AttendanceSummaryRow,
  type ActiveLoan,
} from "@/lib/payroll";
import {
  generateDraftsSchema,
  markPaidSchema,
  voidRunSchema,
  addAdjustmentSchema,
} from "@/lib/validators/payroll";

export type PayrollActionState = { error?: string };

function monthRange(periodMonth: string) {
  const start = new Date(`${periodMonth}T00:00:00Z`);
  const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1));
  return { start: start.toISOString().slice(0, 10), end: end.toISOString().slice(0, 10) };
}

export async function generateDrafts(
  _prevState: PayrollActionState,
  formData: FormData
): Promise<PayrollActionState> {
  await requirePermission("payroll.write");

  const parsed = generateDraftsSchema.safeParse({ period_month: formData.get("period_month") });
  if (!parsed.success) {
    return { error: "Invalid period month." };
  }
  const periodMonth = parsed.data.period_month;
  const { start, end } = monthRange(periodMonth);

  const supabase = await createClient();

  const [{ data: employees }, { data: attendanceRows }, { data: loans }, { data: existingRuns }] =
    await Promise.all([
      supabase
        .from("employees")
        .select(
          "id, salary_type, base_salary, standard_monthly_days, standard_daily_hours, overtime_multiplier"
        )
        .eq("employment_status", "active"),
      supabase
        .from("attendance")
        .select("employee_id, status, overtime_hours")
        .gte("att_date", start)
        .lt("att_date", end),
      supabase
        .from("loans")
        .select("id, employee_id, outstanding, installment_amount, start_period")
        .eq("status", "active")
        .lte("start_period", periodMonth),
      supabase
        .from("salary_runs")
        .select("employee_id, status, bonus_total, deduction_total")
        .eq("period_month", periodMonth),
    ]);

  if (!employees) {
    return { error: "Couldn't load employees." };
  }

  const existingByEmployee = new Map((existingRuns ?? []).map((r) => [r.employee_id, r]));
  const attendanceByEmployee = new Map<string, AttendanceSummaryRow[]>();
  for (const row of attendanceRows ?? []) {
    const list = attendanceByEmployee.get(row.employee_id) ?? [];
    list.push({ status: row.status as AttendanceSummaryRow["status"], overtime_hours: row.overtime_hours });
    attendanceByEmployee.set(row.employee_id, list);
  }
  const loansByEmployee = new Map<string, ActiveLoan[]>();
  for (const loan of loans ?? []) {
    const list = loansByEmployee.get(loan.employee_id) ?? [];
    list.push({
      id: loan.id,
      outstanding: loan.outstanding,
      installmentAmount: loan.installment_amount,
      startPeriod: loan.start_period,
    });
    loansByEmployee.set(loan.employee_id, list);
  }

  const rows = [];
  for (const emp of employees) {
    const existing = existingByEmployee.get(emp.id);
    if (existing && existing.status !== "draft") continue; // never touch finalized/paid/voided runs

    const attendance = attendanceByEmployee.get(emp.id) ?? [];
    const summary = summarizeAttendance(attendance, emp.salary_type as "monthly" | "daily");

    const calc =
      emp.salary_type === "monthly"
        ? calculateMonthlySalary({
            baseSalary: emp.base_salary,
            standardMonthlyDays: emp.standard_monthly_days,
            standardDailyHours: emp.standard_daily_hours,
            overtimeMultiplier: emp.overtime_multiplier,
            daysPresent: summary.daysPresent,
            daysPaidLeave: summary.daysPaidLeave,
            overtimeHours: summary.overtimeHours,
          })
        : calculateDailyWageSalary({
            baseSalary: emp.base_salary,
            standardDailyHours: emp.standard_daily_hours,
            overtimeMultiplier: emp.overtime_multiplier,
            daysPresent: summary.daysPresent,
            overtimeHours: summary.overtimeHours,
          });

    const allocations = allocateLoanRepayments(loansByEmployee.get(emp.id) ?? []);
    const loanRepayment = totalLoanRepayment(allocations);
    const bonusTotal = existing?.bonus_total ?? 0;
    const deductionTotal = existing?.deduction_total ?? 0;

    const netPayResult = computeNetPay({
      earnedBase: calc.earnedBase,
      overtimeAmount: calc.overtimeAmount,
      bonusTotal,
      deductionTotal,
      loanRepayment,
    });

    rows.push({
      employee_id: emp.id,
      period_month: periodMonth,
      base_salary_snapshot: emp.base_salary,
      salary_type_snapshot: emp.salary_type,
      standard_days_snapshot: emp.standard_monthly_days,
      days_present: summary.daysPresent,
      days_paid_leave: summary.daysPaidLeave,
      days_unpaid: summary.daysUnpaid,
      overtime_hours: summary.overtimeHours,
      earned_base: calc.earnedBase,
      overtime_amount: calc.overtimeAmount,
      bonus_total: bonusTotal,
      deduction_total: deductionTotal,
      loan_repayment: loanRepayment,
      net_pay: netPayResult.netPay,
      status: "draft" as const,
    });
  }

  if (rows.length > 0) {
    const { error } = await supabase
      .from("salary_runs")
      .upsert(rows, { onConflict: "employee_id,period_month" });
    if (error) {
      return { error: error.message };
    }
  }

  revalidatePath("/payroll");
  return {};
}

export async function finalizeMonth(
  _prevState: PayrollActionState,
  formData: FormData
): Promise<PayrollActionState> {
  await requirePermission("payroll.finalize");

  const parsed = generateDraftsSchema.safeParse({ period_month: formData.get("period_month") });
  if (!parsed.success) {
    return { error: "Invalid period month." };
  }
  const periodMonth = parsed.data.period_month;

  const supabase = await createClient();

  const { data: draftRuns, error: draftError } = await supabase
    .from("salary_runs")
    .select("*")
    .eq("period_month", periodMonth)
    .eq("status", "draft");

  if (draftError) {
    return { error: draftError.message };
  }
  if (!draftRuns || draftRuns.length === 0) {
    return { error: "No draft runs to finalize — generate drafts first." };
  }
  if (draftRuns.some((r) => r.net_pay < 0)) {
    return { error: "One or more employees have negative net pay — fix bonuses/deductions before finalizing." };
  }

  const { data: loans } = await supabase
    .from("loans")
    .select("id, employee_id, outstanding, installment_amount, start_period")
    .eq("status", "active")
    .lte("start_period", periodMonth);

  const loansByEmployee = new Map<string, ActiveLoan[]>();
  for (const loan of loans ?? []) {
    const list = loansByEmployee.get(loan.employee_id) ?? [];
    list.push({
      id: loan.id,
      outstanding: loan.outstanding,
      installmentAmount: loan.installment_amount,
      startPeriod: loan.start_period,
    });
    loansByEmployee.set(loan.employee_id, list);
  }

  const runs = draftRuns.map((run) => {
    const allocations = allocateLoanRepayments(loansByEmployee.get(run.employee_id) ?? []);
    return {
      employee_id: run.employee_id,
      base_salary_snapshot: run.base_salary_snapshot,
      salary_type_snapshot: run.salary_type_snapshot,
      standard_days_snapshot: run.standard_days_snapshot,
      days_present: run.days_present,
      days_paid_leave: run.days_paid_leave,
      days_unpaid: run.days_unpaid,
      overtime_hours: run.overtime_hours,
      earned_base: run.earned_base,
      overtime_amount: run.overtime_amount,
      bonus_total: run.bonus_total,
      deduction_total: run.deduction_total,
      loan_repayment: totalLoanRepayment(allocations),
      net_pay: run.net_pay,
      loan_allocations: allocations.map((a) => ({ loan_id: a.loanId, amount: a.amount })),
    };
  });

  const { error } = await supabase.rpc("finalize_payroll_month", {
    p_period_month: periodMonth,
    p_runs: runs,
  });

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/payroll");
  return {};
}

export async function markPaid(
  _prevState: PayrollActionState,
  formData: FormData
): Promise<PayrollActionState> {
  await requirePermission("payroll.write");

  const parsed = markPaidSchema.safeParse({
    salary_run_id: formData.get("salary_run_id"),
    payment_method: formData.get("payment_method"),
    paid_date: formData.get("paid_date"),
  });
  if (!parsed.success) {
    return { error: "Pick a payment method and date." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("settle_salary", {
    p_salary_run_id: parsed.data.salary_run_id,
    p_payment_method: parsed.data.payment_method,
    p_paid_date: parsed.data.paid_date,
  });

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/payroll");
  return {};
}

export async function voidRun(
  _prevState: PayrollActionState,
  formData: FormData
): Promise<PayrollActionState> {
  await requirePermission("payroll.finalize");

  const parsed = voidRunSchema.safeParse({
    salary_run_id: formData.get("salary_run_id"),
    reason: formData.get("reason"),
  });
  if (!parsed.success) {
    return { error: "A void reason is required." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("void_salary_run", {
    p_salary_run_id: parsed.data.salary_run_id,
    p_reason: parsed.data.reason,
  });

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/payroll");
  return {};
}

export async function addAdjustment(
  _prevState: PayrollActionState,
  formData: FormData
): Promise<PayrollActionState> {
  await requirePermission("payroll.write");

  const parsed = addAdjustmentSchema.safeParse({
    salary_run_id: formData.get("salary_run_id"),
    kind: formData.get("kind"),
    label: formData.get("label"),
    amount: formData.get("amount"),
  });
  if (!parsed.success) {
    return { error: "Enter a label and a positive amount." };
  }

  const supabase = await createClient();
  const user = await requirePermission("payroll.write");

  const { error: insertError } = await supabase.from("salary_adjustments").insert({
    salary_run_id: parsed.data.salary_run_id,
    kind: parsed.data.kind,
    label: parsed.data.label,
    amount: parsed.data.amount,
    created_by: user.id,
  });
  if (insertError) {
    return { error: insertError.message };
  }

  const { data: adjustments } = await supabase
    .from("salary_adjustments")
    .select("kind, amount")
    .eq("salary_run_id", parsed.data.salary_run_id);

  const bonusTotal = (adjustments ?? [])
    .filter((a) => a.kind === "bonus")
    .reduce((sum, a) => sum + a.amount, 0);
  const deductionTotal = (adjustments ?? [])
    .filter((a) => a.kind === "deduction")
    .reduce((sum, a) => sum + a.amount, 0);

  const { data: run } = await supabase
    .from("salary_runs")
    .select("earned_base, overtime_amount, loan_repayment")
    .eq("id", parsed.data.salary_run_id)
    .single();

  if (run) {
    const netPayResult = computeNetPay({
      earnedBase: run.earned_base,
      overtimeAmount: run.overtime_amount,
      bonusTotal,
      deductionTotal,
      loanRepayment: run.loan_repayment,
    });

    await supabase
      .from("salary_runs")
      .update({ bonus_total: bonusTotal, deduction_total: deductionTotal, net_pay: netPayResult.netPay })
      .eq("id", parsed.data.salary_run_id);
  }

  revalidatePath("/payroll");
  return {};
}
