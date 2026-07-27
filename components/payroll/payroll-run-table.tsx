"use client";

import { useActionState, useState } from "react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { formatPkr } from "@/lib/format";
import {
  markPaid,
  voidRun,
  addAdjustment,
  type PayrollActionState,
} from "@/lib/actions/payroll";
import { PayslipButton, type PayslipData } from "@/components/payroll/payslip-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Field, FieldLabel } from "@/components/ui/field";

type Employee = {
  id: string;
  emp_code: string;
  full_name: string;
  salary_type: string;
  designation: string;
  department: string | null;
};
type SalaryRun = {
  id: string;
  employee_id: string;
  period_month: string;
  salary_type_snapshot: string;
  base_salary_snapshot: number;
  standard_days_snapshot: number;
  days_present: number;
  days_paid_leave: number;
  days_unpaid: number;
  overtime_hours: number;
  earned_base: number;
  overtime_amount: number;
  bonus_total: number;
  deduction_total: number;
  loan_repayment: number;
  net_pay: number;
  status: string;
  paid_at: string | null;
  payment_method: string | null;
};
type Adjustment = { id: string; salary_run_id: string; kind: "bonus" | "deduction"; label: string; amount: number };
type LoanRepaymentInfo = { salaryRunId: string; label: string; before: number; repaid: number; after: number };

const STATUS_VARIANT: Record<string, "default" | "secondary" | "destructive"> = {
  draft: "secondary",
  finalized: "default",
  paid: "default",
  voided: "destructive",
};

export function PayrollRunTable({
  periodMonth,
  employees,
  runs,
  adjustments,
  loanRepayments,
  canWrite,
  canFinalize,
  org,
  generatedByName,
}: {
  periodMonth: string;
  employees: Employee[];
  runs: SalaryRun[];
  adjustments: Adjustment[];
  loanRepayments: LoanRepaymentInfo[];
  canWrite: boolean;
  canFinalize: boolean;
  org: { name: string; phone: string | null; address: string | null };
  generatedByName: string;
}) {
  const t = useTranslations("Payroll");
  const runByEmployee = new Map(runs.map((r) => [r.employee_id, r]));

  return (
    <div className="rounded-lg border border-border bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("table.employee")}</TableHead>
            <TableHead>{t("table.days")}</TableHead>
            <TableHead>{t("table.otHours")}</TableHead>
            <TableHead>{t("table.gross")}</TableHead>
            <TableHead>{t("table.adjustments")}</TableHead>
            <TableHead>{t("table.loan")}</TableHead>
            <TableHead>{t("table.netPay")}</TableHead>
            <TableHead>{t("table.status")}</TableHead>
            <TableHead className="text-right">{t("table.actions")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {employees.map((emp) => {
            const run = runByEmployee.get(emp.id);
            const runAdjustments = run ? adjustments.filter((a) => a.salary_run_id === run.id) : [];
            const gross = run ? run.earned_base + run.overtime_amount : null;

            return (
              <TableRow key={emp.id}>
                <TableCell>
                  <div className="font-medium">{emp.full_name}</div>
                  <div className="text-xs text-muted-foreground">{emp.emp_code}</div>
                </TableCell>
                <TableCell>
                  {run ? (
                    <span
                      title={t("table.daysTooltip", {
                        present: run.days_present,
                        paidLeave: run.days_paid_leave,
                      })}
                    >
                      {run.days_present + run.days_paid_leave}
                    </span>
                  ) : (
                    "—"
                  )}
                </TableCell>
                <TableCell>{run ? run.overtime_hours : "—"}</TableCell>
                <TableCell>
                  {gross !== null ? (
                    <span
                      title={t("table.grossTooltip", {
                        base: formatPkr(run!.earned_base),
                        overtime: formatPkr(run!.overtime_amount),
                      })}
                    >
                      {formatPkr(gross)}
                    </span>
                  ) : (
                    "—"
                  )}
                </TableCell>
                <TableCell>
                  {run ? (
                    <div className="flex items-center gap-1">
                      <span
                        className="text-xs"
                        title={runAdjustments.map((a) => `${a.label}: ${formatPkr(a.amount)}`).join(", ")}
                      >
                        {run.bonus_total > 0 ? `+${formatPkr(run.bonus_total)}` : ""}
                        {run.deduction_total > 0 ? ` -${formatPkr(run.deduction_total)}` : ""}
                        {run.bonus_total === 0 && run.deduction_total === 0 ? "—" : ""}
                      </span>
                      {canWrite && run.status === "draft" ? (
                        <AddAdjustmentDialog salaryRunId={run.id} />
                      ) : null}
                    </div>
                  ) : (
                    "—"
                  )}
                </TableCell>
                <TableCell>{run ? formatPkr(run.loan_repayment) : "—"}</TableCell>
                <TableCell className="font-semibold">{run ? formatPkr(run.net_pay) : "—"}</TableCell>
                <TableCell>
                  {run ? (
                    <Badge variant={STATUS_VARIANT[run.status] ?? "default"}>
                      {t(`status.${run.status}`)}
                    </Badge>
                  ) : (
                    <Badge variant="secondary">{t("table.notGenerated")}</Badge>
                  )}
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex items-center justify-end gap-2">
                    {run && (run.status === "finalized" || run.status === "paid") ? (
                      <PayslipButton
                        fileNameSuffix={`${emp.emp_code}-${run.period_month}`}
                        data={buildPayslipData({
                          employee: emp,
                          run,
                          adjustments: runAdjustments,
                          loanRepayments: loanRepayments.filter((l) => l.salaryRunId === run.id),
                          org,
                          generatedByName,
                          t,
                        })}
                      />
                    ) : null}
                    {run && run.status === "finalized" && canWrite ? (
                      <MarkPaidDialog salaryRunId={run.id} />
                    ) : null}
                    {run && (run.status === "finalized" || run.status === "paid") && canFinalize ? (
                      <VoidRunDialog salaryRunId={run.id} />
                    ) : null}
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
          {employees.length === 0 ? (
            <TableRow>
              <TableCell colSpan={9} className="h-24 text-center text-muted-foreground">
                {t("table.noActiveEmployees")}
              </TableCell>
            </TableRow>
          ) : null}
        </TableBody>
      </Table>
      <p className="p-3 text-xs text-muted-foreground">
        {t("table.periodSummary", { periodMonth })}
      </p>
    </div>
  );
}

function AddAdjustmentDialog({ salaryRunId }: { salaryRunId: string }) {
  const t = useTranslations("Payroll");
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(addAdjustment, {} as PayrollActionState);

  if (state.error) toast.error(state.error);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm">
          +
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("addAdjustment.title")}</DialogTitle>
          <DialogDescription>{t("addAdjustment.description")}</DialogDescription>
        </DialogHeader>
        <form
          action={async (formData) => {
            await formAction(formData);
            setOpen(false);
          }}
          className="flex flex-col gap-4"
        >
          <input type="hidden" name="salary_run_id" value={salaryRunId} />
          <Field>
            <FieldLabel htmlFor="kind">{t("addAdjustment.kindLabel")}</FieldLabel>
            <Select name="kind" defaultValue="bonus">
              <SelectTrigger id="kind" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="bonus">{t("addAdjustment.kindBonus")}</SelectItem>
                <SelectItem value="deduction">{t("addAdjustment.kindDeduction")}</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel htmlFor="label">{t("addAdjustment.labelLabel")}</FieldLabel>
            <Input
              id="label"
              name="label"
              placeholder={t("addAdjustment.labelPlaceholder")}
              required
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="amount">{t("addAdjustment.amountLabel")}</FieldLabel>
            <Input id="amount" name="amount" type="number" min="1" step="0.01" required />
          </Field>
          <DialogFooter>
            <Button type="submit" disabled={pending}>
              {pending ? t("addAdjustment.submitPending") : t("addAdjustment.submit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function MarkPaidDialog({ salaryRunId }: { salaryRunId: string }) {
  const t = useTranslations("Payroll");
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(markPaid, {} as PayrollActionState);

  if (state.error) toast.error(state.error);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">{t("markPaid.trigger")}</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("markPaid.title")}</DialogTitle>
          <DialogDescription>{t("markPaid.description")}</DialogDescription>
        </DialogHeader>
        <form
          action={async (formData) => {
            await formAction(formData);
            setOpen(false);
          }}
          className="flex flex-col gap-4"
        >
          <input type="hidden" name="salary_run_id" value={salaryRunId} />
          <Field>
            <FieldLabel htmlFor="payment_method">{t("markPaid.paymentMethodLabel")}</FieldLabel>
            <Select name="payment_method" defaultValue="cash">
              <SelectTrigger id="payment_method" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="cash">{t("paymentMethod.cash")}</SelectItem>
                <SelectItem value="bank">{t("paymentMethod.bank")}</SelectItem>
                <SelectItem value="jazzcash">{t("paymentMethod.jazzcash")}</SelectItem>
                <SelectItem value="easypaisa">{t("paymentMethod.easypaisa")}</SelectItem>
                <SelectItem value="cheque">{t("paymentMethod.cheque")}</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel htmlFor="paid_date">{t("markPaid.paidDateLabel")}</FieldLabel>
            <Input id="paid_date" name="paid_date" type="date" required />
          </Field>
          <DialogFooter>
            <Button type="submit" disabled={pending}>
              {pending ? t("markPaid.submitPending") : t("markPaid.submit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function VoidRunDialog({ salaryRunId }: { salaryRunId: string }) {
  const t = useTranslations("Payroll");
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(voidRun, {} as PayrollActionState);

  if (state.error) toast.error(state.error);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="destructive" size="sm" className="ml-2">
          {t("voidRun.trigger")}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("voidRun.title")}</DialogTitle>
          <DialogDescription>{t("voidRun.description")}</DialogDescription>
        </DialogHeader>
        <form
          action={async (formData) => {
            await formAction(formData);
            setOpen(false);
          }}
          className="flex flex-col gap-4"
        >
          <input type="hidden" name="salary_run_id" value={salaryRunId} />
          <Field>
            <FieldLabel htmlFor="reason">{t("voidRun.reasonLabel")}</FieldLabel>
            <Input id="reason" name="reason" required />
          </Field>
          <DialogFooter>
            <Button type="submit" variant="destructive" disabled={pending}>
              {pending ? t("voidRun.submitPending") : t("voidRun.submit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function buildPayslipData({
  employee,
  run,
  adjustments,
  loanRepayments,
  org,
  generatedByName,
  t,
}: {
  employee: Employee;
  run: SalaryRun;
  adjustments: Adjustment[];
  loanRepayments: LoanRepaymentInfo[];
  org: { name: string; phone: string | null; address: string | null };
  generatedByName: string;
  t: ReturnType<typeof useTranslations<"Payroll">>;
}): PayslipData {
  return {
    org,
    employee: {
      fullName: employee.full_name,
      empCode: employee.emp_code,
      designation: employee.designation,
      department: employee.department,
    },
    run: {
      periodLabel: run.period_month,
      standardDaysSnapshot: run.standard_days_snapshot,
      daysPresent: run.days_present,
      daysPaidLeave: run.days_paid_leave,
      daysUnpaid: run.days_unpaid,
      overtimeHours: run.overtime_hours,
      earnedBase: run.earned_base,
      overtimeAmount: run.overtime_amount,
      bonusTotal: run.bonus_total,
      deductionTotal: run.deduction_total,
      loanRepayment: run.loan_repayment,
      netPay: run.net_pay,
      statusLabel: t(`status.${run.status}`),
      paidAt: run.paid_at,
      paymentMethodLabel: run.payment_method ? t(`paymentMethod.${run.payment_method}`) : null,
    },
    adjustments: adjustments.map((a) => ({ kind: a.kind, label: a.label, amount: a.amount })),
    loanRepayments: loanRepayments.map((l) => ({ label: l.label, before: l.before, repaid: l.repaid, after: l.after })),
    generatedByName,
  };
}
