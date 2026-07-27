import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Plus } from "lucide-react";
import { requirePagePermission } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatPkr } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { LoanProgress } from "@/components/loans/loan-progress";

const STATUS_VARIANT: Record<string, "default" | "secondary" | "destructive"> = {
  active: "default",
  paused: "secondary",
  settled: "secondary",
  written_off: "destructive",
};

const STATUS_KEY: Record<string, string> = {
  active: "active",
  paused: "paused",
  settled: "settled",
  written_off: "writtenOff",
};

export default async function LoansPage() {
  await requirePagePermission("loans.read");
  const t = await getTranslations("Loans");
  const supabase = await createClient();

  const { data: loans, error } = await supabase
    .from("loans")
    .select("id, kind, principal, outstanding, status, employees(full_name, emp_code)")
    .order("created_at", { ascending: false });

  return (
    <div className="flex flex-col gap-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-4xl text-primary">{t("title")}</h1>
          <p className="text-muted-foreground">{t("description")}</p>
        </div>
        <Button asChild>
          <Link href="/loans/new">
            <Plus className="size-4" />
            {t("issueLoan")}
          </Link>
        </Button>
      </div>

      {error ? (
        <p className="text-sm text-destructive">{t("loadError", { message: error.message })}</p>
      ) : loans && loans.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {loans.map((loan) => (
            <Link key={loan.id} href={`/loans/${loan.id}`}>
              <Card className="h-full transition-colors hover:border-primary/40">
                <CardContent className="flex flex-col gap-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-medium">{loan.employees?.full_name}</p>
                      <p className="text-xs text-muted-foreground">{loan.employees?.emp_code}</p>
                    </div>
                    <Badge variant={STATUS_VARIANT[loan.status] ?? "default"}>
                      {t(`status.${STATUS_KEY[loan.status] ?? loan.status}`)}
                    </Badge>
                  </div>
                  <div className="flex items-baseline justify-between">
                    <span className="text-lg font-semibold">{formatPkr(loan.outstanding)}</span>
                    <span className="text-xs text-muted-foreground">
                      {t("ofAmount", { amount: formatPkr(loan.principal) })}
                    </span>
                  </div>
                  <LoanProgress principal={loan.principal} outstanding={loan.outstanding} />
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      ) : (
        <p className="rounded-lg border border-border bg-card p-8 text-center text-sm text-muted-foreground">
          {t("emptyState")}
        </p>
      )}
    </div>
  );
}
