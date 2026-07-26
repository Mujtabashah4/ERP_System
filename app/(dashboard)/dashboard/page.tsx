import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { CalendarCheck, PlusCircle, ClipboardList, ScanLine } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { hasPermission, type AppPermission } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";
import { getPeriodRange, todayKarachi } from "@/lib/ledger-period";
import { formatPkr } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type KpiKey =
  | "expenses"
  | "income"
  | "net"
  | "payrollCost"
  | "activeEmployees"
  | "openBookings"
  | "todayAttendance"
  | "outstandingLoans";

type Kpi = { key: KpiKey; permission?: AppPermission };

const KPIS: Kpi[] = [
  { key: "expenses" },
  { key: "income" },
  { key: "net" },
  { key: "payrollCost", permission: "payroll.read" },
  { key: "activeEmployees", permission: "employees.read" },
  { key: "openBookings", permission: "bookings.read" },
  { key: "todayAttendance", permission: "attendance.read" },
  { key: "outstandingLoans", permission: "loans.read" },
];

const QUICK_ACTIONS = [
  { href: "/attendance", key: "markAttendance" as const, icon: CalendarCheck, permission: "attendance.write" as const },
  { href: "/ledger", key: "addExpense" as const, icon: PlusCircle, permission: "ledger.write" as const },
  { href: "/bookings/new", key: "newBooking" as const, icon: ClipboardList, permission: "bookings.write" as const },
  { href: "/products/scan", key: "scanProduct" as const, icon: ScanLine, permission: "products.read" as const },
];

export default async function DashboardPage() {
  const user = await requireUser();
  const t = await getTranslations("Dashboard");
  const visibleKpis = KPIS.filter((k) => !k.permission || hasPermission(user.role, k.permission));
  const visibleActions = QUICK_ACTIONS.filter((a) => hasPermission(user.role, a.permission));

  const supabase = await createClient();
  const today = todayKarachi();
  const { start: monthStart, end: monthEnd } = getPeriodRange("month", today);

  const [
    { data: ledgerRows },
    { data: payrollRows },
    { count: activeEmployeesCount },
    { count: presentTodayCount },
    { data: loanRows },
    { count: openBookingsCount },
  ] = await Promise.all([
    supabase
      .from("ledger_entries")
      .select("kind, amount")
      .eq("is_voided", false)
      .gte("entry_date", monthStart)
      .lt("entry_date", monthEnd),
    supabase.from("salary_runs").select("period_month, net_pay").in("status", ["finalized", "paid"]),
    supabase
      .from("employees")
      .select("id", { count: "exact", head: true })
      .eq("employment_status", "active")
      .is("deleted_at", null),
    supabase
      .from("attendance")
      .select("id", { count: "exact", head: true })
      .eq("att_date", today)
      .in("status", ["present", "half_day"]),
    supabase.from("loans").select("outstanding").in("status", ["active", "paused"]),
    supabase
      .from("bookings")
      .select("id", { count: "exact", head: true })
      .not("status", "in", "(delivered,completed,cancelled)"),
  ]);

  const income = (ledgerRows ?? [])
    .filter((r) => r.kind === "income")
    .reduce((sum, r) => sum + r.amount, 0);
  const expenses = (ledgerRows ?? [])
    .filter((r) => r.kind === "expense")
    .reduce((sum, r) => sum + r.amount, 0);
  const net = income - expenses;

  const latestPayrollMonth = (payrollRows ?? []).reduce<string | null>(
    (latest, r) => (!latest || r.period_month > latest ? r.period_month : latest),
    null
  );
  const payrollCost = latestPayrollMonth
    ? (payrollRows ?? [])
        .filter((r) => r.period_month === latestPayrollMonth)
        .reduce((sum, r) => sum + r.net_pay, 0)
    : null;

  const outstandingLoans = (loanRows ?? []).reduce((sum, r) => sum + r.outstanding, 0);

  const kpiValues: Partial<Record<KpiKey, { value: string; sub?: string; colorClass?: string }>> = {
    expenses: { value: formatPkr(expenses), colorClass: "text-expense" },
    income: { value: formatPkr(income), colorClass: "text-income" },
    net: { value: formatPkr(net), colorClass: net >= 0 ? "text-income" : "text-expense" },
    activeEmployees: { value: String(activeEmployeesCount ?? 0) },
    todayAttendance: {
      value: `${presentTodayCount ?? 0}/${activeEmployeesCount ?? 0}`,
      sub: t("presentToday"),
    },
    outstandingLoans: { value: formatPkr(outstandingLoans) },
    openBookings: { value: String(openBookingsCount ?? 0) },
    ...(latestPayrollMonth
      ? {
          payrollCost: {
            value: formatPkr(payrollCost),
            sub: new Date(`${latestPayrollMonth}T00:00:00Z`).toLocaleDateString("en-PK", {
              month: "long",
              year: "numeric",
              timeZone: "UTC",
            }),
          },
        }
      : { payrollCost: { value: "—", sub: t("noFinalizedPayroll") } }),
  };

  return (
    <div className="flex flex-col gap-8 p-6">
      <div>
        <h1 className="font-display text-4xl text-primary">{t("title")}</h1>
        <p className="text-muted-foreground">{t("welcome", { name: user.fullName })}</p>
      </div>

      {visibleActions.length > 0 ? (
        <div className="flex flex-wrap gap-3">
          {visibleActions.map((action) => (
            <Button key={action.href} asChild variant="secondary">
              <Link href={action.href}>
                <action.icon className="size-4" />
                {t(`quickActions.${action.key}`)}
              </Link>
            </Button>
          ))}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {visibleKpis.map((kpi) => {
          const kv = kpiValues[kpi.key];
          return (
            <Card key={kpi.key}>
              <CardHeader>
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {t(`kpi.${kpi.key}`)}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {kv ? (
                  <>
                    <div className={`text-2xl font-semibold ${kv.colorClass ?? ""}`}>{kv.value}</div>
                    {kv.sub ? <p className="text-xs text-muted-foreground">{kv.sub}</p> : null}
                  </>
                ) : (
                  <>
                    <div className="text-2xl font-semibold text-muted-foreground">—</div>
                    <p className="text-xs text-muted-foreground">{t("notAvailable")}</p>
                  </>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
