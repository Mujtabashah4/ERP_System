import { getTranslations } from "next-intl/server";
import { requirePagePermission } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getPeriodRange, formatPeriodLabel, todayKarachi } from "@/lib/ledger-period";
import { formatPkr } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ReportMonthNav } from "@/components/reports/report-month-nav";
import { PayrollReportExport } from "@/components/reports/payroll-report-export";

function resolveMonth(month: string | undefined): string {
  if (month && /^\d{4}-\d{2}-01$/.test(month)) return month;
  return getPeriodRange("month", todayKarachi()).start;
}

const STATUS_VARIANT: Record<string, "default" | "secondary" | "destructive"> = {
  draft: "secondary",
  finalized: "default",
  paid: "default",
  voided: "destructive",
};

export default async function PayrollReportPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const user = await requirePagePermission("reports.read");
  const t = await getTranslations("Reports");
  const { month } = await searchParams;
  const periodMonth = resolveMonth(month);
  const periodLabel = formatPeriodLabel("month", periodMonth);

  const supabase = await createClient();
  const [{ data: runs }, { data: employees }, { data: org }] = await Promise.all([
    supabase.from("salary_runs").select("*").eq("period_month", periodMonth),
    supabase.from("employees").select("id, emp_code, full_name"),
    supabase.from("org_settings").select("org_name").eq("id", 1).single(),
  ]);

  const employeeById = new Map((employees ?? []).map((e) => [e.id, e]));
  const rows = (runs ?? [])
    .map((r) => ({ ...r, employee: employeeById.get(r.employee_id) }))
    .sort((a, b) => (a.employee?.full_name ?? "").localeCompare(b.employee?.full_name ?? ""));

  const totals = rows.reduce(
    (acc, r) => ({
      earned_base: acc.earned_base + r.earned_base,
      overtime_amount: acc.overtime_amount + r.overtime_amount,
      bonus_total: acc.bonus_total + r.bonus_total,
      deduction_total: acc.deduction_total + r.deduction_total,
      loan_repayment: acc.loan_repayment + r.loan_repayment,
      net_pay: acc.net_pay + r.net_pay,
    }),
    { earned_base: 0, overtime_amount: 0, bonus_total: 0, deduction_total: 0, loan_repayment: 0, net_pay: 0 }
  );

  return (
    <div className="flex flex-col gap-6 p-6">
      <div>
        <h1 className="font-display text-4xl text-primary">{t("payroll.title")}</h1>
        <p className="text-muted-foreground">{t("payroll.description")}</p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <ReportMonthNav baseHref="/reports/payroll" periodMonth={periodMonth} />
        <PayrollReportExport
          orgName={org?.org_name ?? "RK Engineering"}
          periodLabel={periodLabel}
          rows={rows}
          totals={totals}
          generatedBy={user.fullName}
        />
      </div>

      <div className="overflow-x-auto rounded-lg border border-border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("payroll.columns.employee")}</TableHead>
              <TableHead className="text-right">{t("payroll.columns.earnedBase")}</TableHead>
              <TableHead className="text-right">{t("payroll.columns.overtime")}</TableHead>
              <TableHead className="text-right">{t("payroll.columns.bonus")}</TableHead>
              <TableHead className="text-right">{t("payroll.columns.deduction")}</TableHead>
              <TableHead className="text-right">{t("payroll.columns.loanRepay")}</TableHead>
              <TableHead className="text-right">{t("payroll.columns.netPay")}</TableHead>
              <TableHead>{t("payroll.columns.status")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center text-muted-foreground">
                  {t("payroll.noRuns", { period: periodLabel })}
                </TableCell>
              </TableRow>
            ) : (
              rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>
                    {r.employee?.full_name ?? "—"}{" "}
                    <span className="text-muted-foreground">({r.employee?.emp_code})</span>
                  </TableCell>
                  <TableCell className="text-right">{formatPkr(r.earned_base)}</TableCell>
                  <TableCell className="text-right">{formatPkr(r.overtime_amount)}</TableCell>
                  <TableCell className="text-right">{formatPkr(r.bonus_total)}</TableCell>
                  <TableCell className="text-right">{formatPkr(r.deduction_total)}</TableCell>
                  <TableCell className="text-right">{formatPkr(r.loan_repayment)}</TableCell>
                  <TableCell className="text-right font-medium">{formatPkr(r.net_pay)}</TableCell>
                  <TableCell>
                    <Badge variant={STATUS_VARIANT[r.status] ?? "secondary"}>{t(`payroll.status.${r.status}`)}</Badge>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        {rows.length > 0 ? (
          <div className="flex items-center justify-between border-t border-border px-4 py-3 font-medium">
            <span>{t("payroll.totalRow", { count: rows.length })}</span>
            <span>{formatPkr(totals.net_pay)}</span>
          </div>
        ) : null}
      </div>
    </div>
  );
}
