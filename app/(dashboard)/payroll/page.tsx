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

  const [{ data: employees }, { data: runs }] = await Promise.all([
    supabase
      .from("employees")
      .select("id, emp_code, full_name, salary_type")
      .eq("employment_status", "active")
      .order("full_name"),
    supabase.from("salary_runs").select("*").eq("period_month", periodMonth),
  ]);

  const runIds = (runs ?? []).map((r) => r.id);
  const { data: adjustments } =
    runIds.length > 0
      ? await supabase.from("salary_adjustments").select("*").in("salary_run_id", runIds)
      : { data: [] };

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
        adjustments={adjustments ?? []}
        canWrite={hasPermission(user.role, "payroll.write")}
        canFinalize={canFinalize}
      />
    </div>
  );
}
