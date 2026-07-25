import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { CalendarCheck, PlusCircle, ClipboardList, ScanLine } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { hasPermission, type AppPermission } from "@/lib/permissions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type Kpi = {
  key: "expenses" | "income" | "net" | "payrollCost" | "activeEmployees" | "openBookings" | "todayAttendance" | "outstandingLoans";
  permission?: AppPermission;
};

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
  { href: "/bookings", key: "newBooking" as const, icon: ClipboardList, permission: "bookings.write" as const },
  { href: "/products/scan", key: "scanProduct" as const, icon: ScanLine, permission: "products.read" as const },
];

export default async function DashboardPage() {
  const user = await requireUser();
  const t = await getTranslations("Dashboard");
  const visibleKpis = KPIS.filter((k) => !k.permission || hasPermission(user.role, k.permission));
  const visibleActions = QUICK_ACTIONS.filter((a) => hasPermission(user.role, a.permission));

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
        {visibleKpis.map((kpi) => (
          <Card key={kpi.key}>
            <CardHeader>
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {t(`kpi.${kpi.key}`)}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-semibold text-muted-foreground">—</div>
              <p className="text-xs text-muted-foreground">{t("notAvailable")}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
