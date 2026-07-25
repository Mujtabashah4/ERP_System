"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  LayoutDashboard,
  Users,
  CalendarCheck,
  Wallet,
  HandCoins,
  BookOpen,
  Package,
  ClipboardList,
  Contact,
  FileBarChart,
  History,
  Settings,
} from "lucide-react";
import { hasPermission, type AppPermission, type AppRole } from "@/lib/permissions";
import { cn } from "@/lib/utils";

type NavItem = {
  href: string;
  labelKey: string;
  icon: React.ComponentType<{ className?: string }>;
  permission?: AppPermission;
};

const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", labelKey: "dashboard", icon: LayoutDashboard },
  { href: "/employees", labelKey: "employees", icon: Users, permission: "employees.read" },
  { href: "/attendance", labelKey: "attendance", icon: CalendarCheck, permission: "attendance.read" },
  { href: "/payroll", labelKey: "payroll", icon: Wallet, permission: "payroll.read" },
  { href: "/loans", labelKey: "loans", icon: HandCoins, permission: "loans.read" },
  { href: "/ledger", labelKey: "ledger", icon: BookOpen, permission: "ledger.read" },
  { href: "/products", labelKey: "products", icon: Package, permission: "products.read" },
  { href: "/bookings", labelKey: "bookings", icon: ClipboardList, permission: "bookings.read" },
  { href: "/customers", labelKey: "customers", icon: Contact, permission: "customers.read" },
  { href: "/reports", labelKey: "reports", icon: FileBarChart, permission: "reports.read" },
  { href: "/audit", labelKey: "audit", icon: History, permission: "audit.read" },
  { href: "/settings", labelKey: "settings", icon: Settings, permission: "settings.manage" },
];

export function DashboardNav({ role, onNavigate }: { role: AppRole; onNavigate?: () => void }) {
  const pathname = usePathname();
  const t = useTranslations("Nav");
  const items = NAV_ITEMS.filter((item) => !item.permission || hasPermission(role, item.permission));

  return (
    <nav className="flex flex-col gap-1 p-3">
      {items.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
              active
                ? "bg-sidebar-accent text-sidebar-accent-foreground"
                : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground"
            )}
          >
            <Icon className={cn("size-4", active && "text-sidebar-primary")} />
            {t(item.labelKey)}
          </Link>
        );
      })}
    </nav>
  );
}

export { NAV_ITEMS };
