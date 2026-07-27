import { getTranslations } from "next-intl/server";
import { requirePagePermission } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getPeriodRange, formatPeriodLabel, todayKarachi } from "@/lib/ledger-period";
import { formatPkr } from "@/lib/format";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ReportMonthNav } from "@/components/reports/report-month-nav";
import { ExpenseReportExport } from "@/components/reports/expense-report-export";

function resolveMonth(month: string | undefined): string {
  if (month && /^\d{4}-\d{2}-01$/.test(month)) return month;
  return getPeriodRange("month", todayKarachi()).start;
}

export default async function ExpenseReportPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const user = await requirePagePermission("reports.read");
  const t = await getTranslations("Reports");
  const { month } = await searchParams;
  const periodMonth = resolveMonth(month);
  const { start, end } = getPeriodRange("month", periodMonth);

  const supabase = await createClient();
  const [{ data: rows }, { data: org }] = await Promise.all([
    supabase.rpc("ledger_category_breakdown", { p_start: start, p_end: end, p_kind: "expense" }),
    supabase.from("org_settings").select("org_name").eq("id", 1).single(),
  ]);

  const categories = rows ?? [];
  const total = categories.reduce((sum, c) => sum + c.total, 0);
  const periodLabel = formatPeriodLabel("month", periodMonth);

  return (
    <div className="flex flex-col gap-6 p-6">
      <div>
        <h1 className="font-display text-4xl text-primary">{t("expenses.title")}</h1>
        <p className="text-muted-foreground">{t("expenses.description")}</p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <ReportMonthNav baseHref="/reports/expenses" periodMonth={periodMonth} />
        <ExpenseReportExport
          orgName={org?.org_name ?? "RK Engineering"}
          periodLabel={periodLabel}
          categories={categories}
          total={total}
          generatedBy={user.fullName}
        />
      </div>

      <div className="rounded-lg border border-border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("expenses.columns.category")}</TableHead>
              <TableHead className="text-right">{t("expenses.columns.amount")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {categories.length === 0 ? (
              <TableRow>
                <TableCell colSpan={2} className="text-center text-muted-foreground">
                  {t("expenses.noExpenses", { period: periodLabel })}
                </TableCell>
              </TableRow>
            ) : (
              categories.map((c) => (
                <TableRow key={c.category_id}>
                  <TableCell className="flex items-center gap-2">
                    <span className="size-3 rounded-full" style={{ backgroundColor: c.category_color }} />
                    {c.category_name}
                  </TableCell>
                  <TableCell className="text-right">{formatPkr(c.total)}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        {categories.length > 0 ? (
          <div className="flex items-center justify-between border-t border-border px-4 py-3 font-medium">
            <span>{t("expenses.total")}</span>
            <span>{formatPkr(total)}</span>
          </div>
        ) : null}
      </div>
    </div>
  );
}
