import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/auth";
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

export default async function LoanDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePermission("loans.read");
  const { id } = await params;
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
        <Badge variant={STATUS_VARIANT[loan.status] ?? "default"}>{loan.status}</Badge>
      </div>
      <p className="text-muted-foreground">
        {loan.employees?.emp_code} · {loan.kind === "loan" ? "Loan" : "Advance"} · issued{" "}
        {new Date(loan.created_at).toLocaleDateString("en-PK", { dateStyle: "medium" })}
      </p>

      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle>Balance</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-semibold">{formatPkr(loan.outstanding)}</span>
            <span className="text-sm text-muted-foreground">of {formatPkr(loan.principal)} outstanding</span>
          </div>
          <LoanProgress principal={loan.principal} outstanding={loan.outstanding} />
          <p className="text-sm text-muted-foreground">
            Installment: {formatPkr(loan.installment_amount)}/month starting{" "}
            {new Date(loan.start_period).toLocaleDateString("en-PK", { dateStyle: "medium" })}
          </p>
          {loan.reason ? <p className="text-sm text-muted-foreground">Reason: {loan.reason}</p> : null}
          <LoanStatusActions loanId={loan.id} status={loan.status} />
        </CardContent>
      </Card>

      {!isSettled ? (
        <Card className="max-w-2xl">
          <CardHeader>
            <CardTitle>Settle early / record repayment</CardTitle>
          </CardHeader>
          <CardContent>
            <RecordRepaymentForm loanId={loan.id} outstanding={loan.outstanding} />
          </CardContent>
        </Card>
      ) : null}

      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle>Repayment history</CardTitle>
        </CardHeader>
        <CardContent>
          {repayments && repayments.length > 0 ? (
            <ul className="flex flex-col gap-2 text-sm">
              {repayments.map((r) => (
                <li key={r.id} className="flex items-center justify-between border-b border-border pb-2">
                  <div>
                    <span className="font-medium">{formatPkr(r.amount)}</span>{" "}
                    <span className="text-muted-foreground">
                      via {r.method === "salary_deduction" ? "salary deduction" : r.method}
                    </span>
                  </div>
                  <div className="text-right text-xs text-muted-foreground">
                    <div>{new Date(r.created_at).toLocaleDateString("en-PK", { dateStyle: "medium" })}</div>
                    <div>{formatPkr(r.remaining_after)} remaining</div>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">No repayments recorded yet.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
