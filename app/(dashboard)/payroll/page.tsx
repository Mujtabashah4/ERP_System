import { getTranslations } from "next-intl/server";
import { requirePagePermission } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";
import { PayrollRunTable } from "@/components/payroll/payroll-run-table";
import { PayrollToolbar } from "@/components/payroll/payroll-toolbar";

function currentPeriodMonth(): string {
  const now = new Date(Date.now() + 5 * 60 * 60 * 1000); // Asia/Karachi, UTC+5
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString().slice(0, 10);
}

function shiftMonth(periodMonth: string, months: number): string {
  const d = new Date(`${periodMonth}T00:00:00Z`);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + months, 1)).toISOString().slice(0, 10);
}

export default async function PayrollPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const user = await requirePagePermission("payroll.read");
  const t = await getTranslations("Payroll");
  const { month } = await searchParams;
  const periodMonth = month && /^\d{4}-\d{2}-01$/.test(month) ? month : currentPeriodMonth();

  const supabase = await createClient();

  const [{ data: employees }, { data: runs }, { data: orgSettings }] = await Promise.all([
    supabase
      .from("employees")
      .select("id, emp_code, full_name, salary_type, designation, department")
      .eq("employment_status", "active")
      .order("full_name"),
    supabase.from("salary_runs").select("*").eq("period_month", periodMonth),
    supabase.from("org_settings").select("org_name, org_phone, org_address").eq("id", 1).single(),
  ]);

  const runIds = (runs ?? []).map((r) => r.id);
  const [{ data: adjustments }, { data: loanRepaymentRows }] =
    runIds.length > 0
      ? await Promise.all([
          supabase.from("salary_adjustments").select("*").in("salary_run_id", runIds),
          supabase
            .from("loan_repayments")
            .select("salary_run_id, amount, remaining_after, loans(kind, reason)")
            .in("salary_run_id", runIds),
        ])
      : [{ data: [] }, { data: [] }];

  // remaining_after is the post-repayment loan balance (set by a DB
  // trigger); the pre-repayment balance is that plus this repayment's
  // amount, so no extra query is needed to show before/after on the payslip.
  // salary_run_id is nullable in the schema generally, but every row here
  // came back from a `.in("salary_run_id", runIds)` filter.
  const loanRepayments = (loanRepaymentRows ?? []).map((r) => ({
    salaryRunId: r.salary_run_id as string,
    label: r.loans?.reason || t(`salaryHistory.loanKind.${r.loans?.kind ?? "loan"}`),
    before: r.remaining_after + r.amount,
    repaid: r.amount,
    after: r.remaining_after,
  }));

  // kind is a checked text column ('bonus' | 'deduction'), narrower than the
  // generated `string` type — safe to assert.
  const typedAdjustments = (adjustments ?? []).map((a) => ({
    ...a,
    kind: a.kind as "bonus" | "deduction",
  }));

  const canFinalize = hasPermission(user.role, "payroll.finalize");

  return (
    <div className="flex flex-col gap-6 p-6">
      <div>
        <h1 className="font-display text-4xl text-primary">{t("title")}</h1>
        <p className="text-muted-foreground">{t("description")}</p>
      </div>

      <PayrollToolbar
        periodMonth={periodMonth}
        prevMonth={shiftMonth(periodMonth, -1)}
        nextMonth={shiftMonth(periodMonth, 1)}
        canFinalize={canFinalize}
        hasDrafts={(runs ?? []).some((r) => r.status === "draft")}
      />

      <PayrollRunTable
        periodMonth={periodMonth}
        employees={employees ?? []}
        runs={runs ?? []}
        adjustments={typedAdjustments}
        loanRepayments={loanRepayments}
        canWrite={hasPermission(user.role, "payroll.write")}
        canFinalize={canFinalize}
        org={{
          name: orgSettings?.org_name ?? "RK Engineering",
          phone: orgSettings?.org_phone ?? null,
          address: orgSettings?.org_address ?? null,
        }}
        generatedByName={user.fullName}
      />
    </div>
  );
}
