"use client";

import { useState } from "react";
import { Menu, Languages } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DashboardNav } from "@/components/dashboard-nav";
import { logout } from "@/lib/actions/auth";
import { setLocale } from "@/lib/actions/locale";
import type { AppRole } from "@/lib/permissions";

const ROLE_KEY: Record<AppRole, "roleSuperAdmin" | "roleAdmin" | "roleModerator"> = {
  super_admin: "roleSuperAdmin",
  admin: "roleAdmin",
  moderator: "roleModerator",
};

export function DashboardHeader({
  fullName,
  role,
}: {
  fullName: string;
  role: AppRole;
}) {
  const [open, setOpen] = useState(false);
  const t = useTranslations("Common");
  const locale = useLocale();

  return (
    <header className="flex h-14 items-center gap-3 border-b border-border bg-card px-4">
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <Button variant="ghost" size="icon" className="md:hidden">
            <Menu className="size-5" />
            <span className="sr-only">Open navigation</span>
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="w-64 bg-sidebar p-0 text-sidebar-foreground">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <div className="flex h-14 items-center px-4 font-display text-xl text-sidebar-primary">
            RK Engineering
          </div>
          <DashboardNav role={role} onNavigate={() => setOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className="flex-1" />

      <div className="flex items-center gap-3">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" aria-label={t("language")}>
              <Languages className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <form action={setLocale}>
              <input type="hidden" name="locale" value="en" />
              <DropdownMenuItem asChild>
                <button type="submit" className="w-full" disabled={locale === "en"}>
                  {t("english")}
                </button>
              </DropdownMenuItem>
            </form>
            <form action={setLocale}>
              <input type="hidden" name="locale" value="ur" />
              <DropdownMenuItem asChild>
                <button type="submit" className="w-full" disabled={locale === "ur"}>
                  {t("urdu")}
                </button>
              </DropdownMenuItem>
            </form>
          </DropdownMenuContent>
        </DropdownMenu>

        <div className="flex flex-col items-end leading-tight">
          <span className="text-sm font-medium">{fullName}</span>
          <Badge variant="secondary" className="text-xs">
            {t(ROLE_KEY[role])}
          </Badge>
        </div>
        <form action={logout}>
          <Button type="submit" variant="outline" size="sm">
            {t("signOut")}
          </Button>
        </form>
      </div>
    </header>
  );
}
