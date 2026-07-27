import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requirePagePermission } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatPkr } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LoanProgress } from "@/components/loans/loan-progress";
import { RecordRepaymentForm } from "@/components/loans/record-repayment-form";
import { LoanStatusActions } from "@/components/loans/loan-status-actions";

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

const METHOD_KEY: Record<string, string> = {
  cash: "cash",
  bank: "bank",
  salary_deduction: "salaryDeduction",
};

export default async function LoanDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePagePermission("loans.read");
  const { id } = await params;
  const t = await getTranslations("Loans");
  const supabase = await createClient();

  const { data: loan } = await supabase
    .from("loans")
    .select("*, employees(full_name, emp_code)")
    .eq("id", id)
    .single();

  if (!loan) {
    notFound();
  }

  const { data: repayments } = await supabase
    .from("loan_repayments")
    .select("*")
    .eq("loan_id", id)
    .order("created_at", { ascending: false });

  const isSettled = loan.status === "settled" || loan.status === "written_off";

  return (
    <div className="flex flex-col gap-6 p-6">
      <div className="flex items-center gap-3">
        <h1 className="font-display text-4xl text-primary">{loan.employees?.full_name}</h1>
        <Badge variant={STATUS_VARIANT[loan.status] ?? "default"}>
          {t(`status.${STATUS_KEY[loan.status] ?? loan.status}`)}
        </Badge>
      </div>
      <p className="text-muted-foreground">
        {t("meta", {
          empCode: loan.employees?.emp_code ?? "",
          kind: loan.kind === "loan" ? t("kindLoan") : t("kindAdvance"),
          date: new Date(loan.created_at).toLocaleDateString("en-PK", { dateStyle: "medium" }),
        })}
      </p>

      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle>{t("balance")}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-semibold">{formatPkr(loan.outstanding)}</span>
            <span className="text-sm text-muted-foreground">
              {t("outstandingOf", { amount: formatPkr(loan.principal) })}
            </span>
          </div>
          <LoanProgress principal={loan.principal} outstanding={loan.outstanding} />
          <p className="text-sm text-muted-foreground">
            {t("installmentLine", {
              amount: formatPkr(loan.installment_amount),
              date: new Date(loan.start_period).toLocaleDateString("en-PK", { dateStyle: "medium" }),
            })}
          </p>
          {loan.reason ? (
            <p className="text-sm text-muted-foreground">{t("reasonLine", { reason: loan.reason })}</p>
          ) : null}
          <LoanStatusActions loanId={loan.id} status={loan.status} />
        </CardContent>
      </Card>

      {!isSettled ? (
        <Card className="max-w-2xl">
          <CardHeader>
            <CardTitle>{t("settleEarlyTitle")}</CardTitle>
          </CardHeader>
          <CardContent>
            <RecordRepaymentForm loanId={loan.id} outstanding={loan.outstanding} />
          </CardContent>
        </Card>
      ) : null}

      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle>{t("repaymentHistoryTitle")}</CardTitle>
        </CardHeader>
        <CardContent>
          {repayments && repayments.length > 0 ? (
            <ul className="flex flex-col gap-2 text-sm">
              {repayments.map((r) => (
                <li key={r.id} className="flex items-center justify-between border-b border-border pb-2">
                  <div>
                    <span className="font-medium">{formatPkr(r.amount)}</span>{" "}
                    <span className="text-muted-foreground">
                      {t("viaMethod", {
                        method: METHOD_KEY[r.method] ? t(`method.${METHOD_KEY[r.method]}`) : r.method,
                      })}
                    </span>
                  </div>
                  <div className="text-right text-xs text-muted-foreground">
                    <div>{new Date(r.created_at).toLocaleDateString("en-PK", { dateStyle: "medium" })}</div>
                    <div>{t("remainingAfter", { amount: formatPkr(r.remaining_after) })}</div>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">{t("noRepayments")}</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
