import { getTranslations } from "next-intl/server";
import { requirePagePermission } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { todayKarachi } from "@/lib/ledger-period";
import { formatPkr } from "@/lib/format";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { YearSummaryChart } from "@/components/reports/year-summary-chart";
import { YearSummaryExport } from "@/components/reports/year-summary-export";

function last12Months(): string[] {
  const today = new Date(`${todayKarachi()}T00:00:00Z`);
  const months: string[] = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - i, 1));
    months.push(d.toISOString().slice(0, 10));
  }
  return months;
}

export default async function YearSummaryReportPage() {
  const user = await requirePagePermission("reports.read");
  const t = await getTranslations("Reports");
  const months = last12Months();
  const earliestMonth = months[0];

  const supabase = await createClient();
  const [{ data: monthOverMonth }, { data: salaryRuns }, { data: org }] = await Promise.all([
    supabase.rpc("ledger_month_over_month", { p_months: 12 }),
    supabase
      .from("salary_runs")
      .select("period_month, net_pay")
      .in("status", ["finalized", "paid"])
      .gte("period_month", earliestMonth),
    supabase.from("org_settings").select("org_name").eq("id", 1).single(),
  ]);

  const payrollByMonth = new Map<string, number>();
  for (const run of salaryRuns ?? []) {
    payrollByMonth.set(run.period_month, (payrollByMonth.get(run.period_month) ?? 0) + run.net_pay);
  }
  const incomeExpenseByMonth = new Map((monthOverMonth ?? []).map((m) => [m.month, m]));

  const rows = months.map((month) => {
    const ie = incomeExpenseByMonth.get(month);
    return {
      month,
      income: ie?.income ?? 0,
      expense: ie?.expense ?? 0,
      payrollCost: payrollByMonth.get(month) ?? 0,
    };
  });

  const totals = rows.reduce(
    (acc, r) => ({
      income: acc.income + r.income,
      expense: acc.expense + r.expense,
      payrollCost: acc.payrollCost + r.payrollCost,
    }),
    { income: 0, expense: 0, payrollCost: 0 }
  );

  return (
    <div className="flex flex-col gap-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl text-primary">{t("yearSummary.title")}</h1>
          <p className="text-muted-foreground">{t("yearSummary.description")}</p>
        </div>
        <YearSummaryExport
          orgName={org?.org_name ?? "RK Engineering"}
          rows={rows}
          totals={totals}
          generatedBy={user.fullName}
        />
      </div>

      <YearSummaryChart rows={rows} />

      <div className="overflow-x-auto rounded-lg border border-border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("yearSummary.columns.month")}</TableHead>
              <TableHead className="text-right">{t("yearSummary.columns.income")}</TableHead>
              <TableHead className="text-right">{t("yearSummary.columns.expense")}</TableHead>
              <TableHead className="text-right">{t("yearSummary.columns.net")}</TableHead>
              <TableHead className="text-right">{t("yearSummary.columns.payrollCost")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.month}>
                <TableCell>
                  {new Date(`${r.month}T00:00:00Z`).toLocaleDateString("en-PK", {
                    month: "long",
                    year: "numeric",
                    timeZone: "UTC",
                  })}
                </TableCell>
                <TableCell className="text-right">{formatPkr(r.income)}</TableCell>
                <TableCell className="text-right">{formatPkr(r.expense)}</TableCell>
                <TableCell className="text-right">{formatPkr(r.income - r.expense)}</TableCell>
                <TableCell className="text-right">{formatPkr(r.payrollCost)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <div className="flex items-center justify-between border-t border-border px-4 py-3 font-medium">
          <span>{t("yearSummary.total")}</span>
          <span>
            {t("yearSummary.totalSummary", {
              income: formatPkr(totals.income),
              expense: formatPkr(totals.expense),
              payrollCost: formatPkr(totals.payrollCost),
            })}
          </span>
        </div>
      </div>
    </div>
  );
}
