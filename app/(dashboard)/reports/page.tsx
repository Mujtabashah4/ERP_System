import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Receipt, Users, CalendarCheck, ClipboardList, HandCoins, TrendingUp } from "lucide-react";
import { requirePagePermission } from "@/lib/auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const REPORTS = [
  { href: "/reports/expenses", icon: Receipt, key: "expenses" as const },
  { href: "/reports/payroll", icon: Users, key: "payroll" as const },
  { href: "/reports/attendance", icon: CalendarCheck, key: "attendance" as const },
  { href: "/reports/bookings", icon: ClipboardList, key: "bookings" as const },
  { href: "/reports/loans", icon: HandCoins, key: "loans" as const },
  { href: "/reports/year-summary", icon: TrendingUp, key: "yearSummary" as const },
];

export default async function ReportsPage() {
  await requirePagePermission("reports.read");
  const t = await getTranslations("Reports");

  return (
    <div className="flex flex-col gap-6 p-6">
      <div>
        <h1 className="font-display text-4xl text-primary">{t("index.title")}</h1>
        <p className="text-muted-foreground">{t("index.description")}</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {REPORTS.map((r) => (
          <Link key={r.href} href={r.href}>
            <Card className="h-full transition-colors hover:bg-accent/50">
              <CardHeader>
                <r.icon className="size-6 text-primary" />
                <CardTitle className="mt-2">{t(`index.cards.${r.key}.title`)}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">{t(`index.cards.${r.key}.description`)}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
