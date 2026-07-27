"use client";

import { Fragment, useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { formatPkr } from "@/lib/format";
import { PayslipButton, type PayslipData } from "@/components/payroll/payslip-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export type SalaryHistoryRun = {
  id: string;
  periodMonth: string;
  salaryTypeSnapshot: string;
  baseSalarySnapshot: number;
  standardDaysSnapshot: number;
  daysPresent: number;
  daysPaidLeave: number;
  daysUnpaid: number;
  overtimeHours: number;
  earnedBase: number;
  overtimeAmount: number;
  bonusTotal: number;
  deductionTotal: number;
  loanRepayment: number;
  netPay: number;
  status: string;
  paidAt: string | null;
  paymentMethod: string | null;
};

type Adjustment = { salaryRunId: string; kind: "bonus" | "deduction"; label: string; amount: number };
type LoanRepayment = { salaryRunId: string; label: string; before: number; repaid: number; after: number };

const STATUS_VARIANT: Record<string, "default" | "secondary" | "destructive"> = {
  draft: "secondary",
  finalized: "default",
  paid: "default",
  voided: "destructive",
};

export function SalaryHistoryTable({
  runs,
  adjustments,
  loanRepayments,
  employee,
  org,
  generatedByName,
}: {
  runs: SalaryHistoryRun[];
  adjustments: Adjustment[];
  loanRepayments: LoanRepayment[];
  employee: { fullName: string; empCode: string; designation: string; department: string | null };
  org: { name: string; phone: string | null; address: string | null };
  generatedByName: string;
}) {
  const t = useTranslations("Payroll");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  if (runs.length === 0) {
    return (
      <div className="rounded-lg border border-border bg-card p-8 text-center text-sm text-muted-foreground">
        {t("salaryHistory.empty")}
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-border bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-8" />
            <TableHead>{t("salaryHistory.month")}</TableHead>
            <TableHead>{t("salaryHistory.days")}</TableHead>
            <TableHead>{t("salaryHistory.gross")}</TableHead>
            <TableHead>{t("salaryHistory.deductions")}</TableHead>
            <TableHead>{t("salaryHistory.loan")}</TableHead>
            <TableHead>{t("salaryHistory.net")}</TableHead>
            <TableHead>{t("salaryHistory.status")}</TableHead>
            <TableHead>{t("salaryHistory.paidDate")}</TableHead>
            <TableHead className="text-right">{t("salaryHistory.payslip")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {runs.map((run) => {
            const gross = run.earnedBase + run.overtimeAmount;
            const isExpanded = expandedId === run.id;
            const runAdjustments = adjustments.filter((a) => a.salaryRunId === run.id);
            const runLoanRepayments = loanRepayments.filter((l) => l.salaryRunId === run.id);
            const canDownload = run.status === "finalized" || run.status === "paid";
            const dailyRate =
              run.salaryTypeSnapshot === "daily_wage"
                ? run.baseSalarySnapshot
                : run.baseSalarySnapshot / run.standardDaysSnapshot;
            const paidDays = Math.min(run.daysPresent + run.daysPaidLeave, run.standardDaysSnapshot);

            return (
              <Fragment key={run.id}>
                <TableRow className={isExpanded ? "border-b-0" : undefined}>
                  <TableCell>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-6"
                      onClick={() => setExpandedId(isExpanded ? null : run.id)}
                      aria-label={t("salaryHistory.expandMath")}
                    >
                      {isExpanded ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                    </Button>
                  </TableCell>
                  <TableCell>{run.periodMonth}</TableCell>
                  <TableCell>{run.daysPresent + run.daysPaidLeave}</TableCell>
                  <TableCell>{formatPkr(gross)}</TableCell>
                  <TableCell>{run.deductionTotal > 0 ? formatPkr(run.deductionTotal) : "—"}</TableCell>
                  <TableCell>{run.loanRepayment > 0 ? formatPkr(run.loanRepayment) : "—"}</TableCell>
                  <TableCell className="font-semibold">{formatPkr(run.netPay)}</TableCell>
                  <TableCell>
                    <Badge variant={STATUS_VARIANT[run.status] ?? "default"}>{t(`status.${run.status}`)}</Badge>
                  </TableCell>
                  <TableCell>{run.paidAt ?? "—"}</TableCell>
                  <TableCell className="text-right">
                    {canDownload ? (
                      <PayslipButton
                        fileNameSuffix={`${employee.empCode}-${run.periodMonth}`}
                        data={buildPayslipData({
                          employee,
                          org,
                          run,
                          adjustments: runAdjustments,
                          loanRepayments: runLoanRepayments,
                          generatedByName,
                          t,
                        })}
                      />
                    ) : null}
                  </TableCell>
                </TableRow>
                {isExpanded ? (
                  <TableRow>
                    <TableCell colSpan={10} className="bg-muted/30">
                      <dl className="grid grid-cols-2 gap-x-8 gap-y-1 p-3 text-xs sm:grid-cols-4">
                        <MathField label={t("salaryHistory.math.dailyRate")} value={formatPkr(dailyRate)} />
                        <MathField label={t("salaryHistory.math.paidDays")} value={String(paidDays)} />
                        <MathField
                          label={t("salaryHistory.math.earnedBase")}
                          value={`${paidDays} × ${formatPkr(dailyRate)} = ${formatPkr(run.earnedBase)}`}
                        />
                        <MathField
                          label={t("salaryHistory.math.overtime")}
                          value={`${run.overtimeHours}h → ${formatPkr(run.overtimeAmount)}`}
                        />
                        <MathField label={t("salaryHistory.math.gross")} value={formatPkr(gross)} />
                        {runAdjustments.map((a, i) => (
                          <MathField
                            key={i}
                            label={a.label}
                            value={`${a.kind === "bonus" ? "+" : "-"}${formatPkr(a.amount)}`}
                          />
                        ))}
                        <MathField label={t("salaryHistory.math.loanRepayment")} value={formatPkr(run.loanRepayment)} />
                        <MathField label={t("salaryHistory.math.netPay")} value={formatPkr(run.netPay)} />
                      </dl>
                    </TableCell>
                  </TableRow>
                ) : null}
              </Fragment>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

function MathField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}

function buildPayslipData({
  employee,
  org,
  run,
  adjustments,
  loanRepayments,
  generatedByName,
  t,
}: {
  employee: { fullName: string; empCode: string; designation: string; department: string | null };
  org: { name: string; phone: string | null; address: string | null };
  run: SalaryHistoryRun;
  adjustments: Adjustment[];
  loanRepayments: LoanRepayment[];
  generatedByName: string;
  t: ReturnType<typeof useTranslations<"Payroll">>;
}): PayslipData {
  return {
    org,
    employee,
    run: {
      periodLabel: run.periodMonth,
      standardDaysSnapshot: run.standardDaysSnapshot,
      daysPresent: run.daysPresent,
      daysPaidLeave: run.daysPaidLeave,
      daysUnpaid: run.daysUnpaid,
      overtimeHours: run.overtimeHours,
      earnedBase: run.earnedBase,
      overtimeAmount: run.overtimeAmount,
      bonusTotal: run.bonusTotal,
      deductionTotal: run.deductionTotal,
      loanRepayment: run.loanRepayment,
      netPay: run.netPay,
      statusLabel: t(`status.${run.status}`),
      paidAt: run.paidAt,
      paymentMethodLabel: run.paymentMethod ? t(`paymentMethod.${run.paymentMethod}`) : null,
    },
    adjustments: adjustments.map((a) => ({ kind: a.kind, label: a.label, amount: a.amount })),
    loanRepayments: loanRepayments.map((l) => ({ label: l.label, before: l.before, repaid: l.repaid, after: l.after })),
    generatedByName,
  };
}
