import Link from "next/link";
import { Receipt, Users, CalendarCheck, ClipboardList, HandCoins, TrendingUp } from "lucide-react";
import { requirePermission } from "@/lib/auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const REPORTS = [
  {
    href: "/reports/expenses",
    icon: Receipt,
    title: "Monthly expenses",
    description: "Expense breakdown by category for a chosen month.",
  },
  {
    href: "/reports/payroll",
    icon: Users,
    title: "Payroll register",
    description: "Every salary run for a chosen month, with totals.",
  },
  {
    href: "/reports/attendance",
    icon: CalendarCheck,
    title: "Attendance summary",
    description: "Present/absent/leave counts and overtime per employee.",
  },
  {
    href: "/reports/bookings",
    icon: ClipboardList,
    title: "Bookings",
    description: "Bookings for a date range, by status and subsidy scheme.",
  },
  {
    href: "/reports/loans",
    icon: HandCoins,
    title: "Loan statement",
    description: "Full loan and repayment history for one employee.",
  },
  {
    href: "/reports/year-summary",
    icon: TrendingUp,
    title: "Year summary",
    description: "Income vs. expense and payroll cost, month by month.",
  },
];

export default async function ReportsPage() {
  await requirePermission("reports.read");

  return (
    <div className="flex flex-col gap-6 p-6">
      <div>
        <h1 className="font-display text-4xl text-primary">Reports</h1>
        <p className="text-muted-foreground">Export any report as PDF or CSV.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {REPORTS.map((r) => (
          <Link key={r.href} href={r.href}>
            <Card className="h-full transition-colors hover:bg-accent/50">
              <CardHeader>
                <r.icon className="size-6 text-primary" />
                <CardTitle className="mt-2">{r.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">{r.description}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
