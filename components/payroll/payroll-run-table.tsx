"use client";

import { useActionState, useState } from "react";
import { toast } from "sonner";
import { formatPkr } from "@/lib/format";
import {
  markPaid,
  voidRun,
  addAdjustment,
  type PayrollActionState,
} from "@/lib/actions/payroll";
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

type Employee = { id: string; emp_code: string; full_name: string; salary_type: string };
type SalaryRun = {
  id: string;
  employee_id: string;
  days_present: number;
  days_paid_leave: number;
  overtime_hours: number;
  earned_base: number;
  overtime_amount: number;
  bonus_total: number;
  deduction_total: number;
  loan_repayment: number;
  net_pay: number;
  status: string;
};
type Adjustment = { id: string; salary_run_id: string; kind: string; label: string; amount: number };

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
  canWrite,
  canFinalize,
}: {
  periodMonth: string;
  employees: Employee[];
  runs: SalaryRun[];
  adjustments: Adjustment[];
  canWrite: boolean;
  canFinalize: boolean;
}) {
  const runByEmployee = new Map(runs.map((r) => [r.employee_id, r]));

  return (
    <div className="rounded-lg border border-border bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Employee</TableHead>
            <TableHead>Days</TableHead>
            <TableHead>OT hrs</TableHead>
            <TableHead>Gross</TableHead>
            <TableHead>Adjustments</TableHead>
            <TableHead>Loan</TableHead>
            <TableHead>Net pay</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Actions</TableHead>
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
                    <span title={`${run.days_present} present, ${run.days_paid_leave} paid leave`}>
                      {run.days_present + run.days_paid_leave}
                    </span>
                  ) : (
                    "—"
                  )}
                </TableCell>
                <TableCell>{run ? run.overtime_hours : "—"}</TableCell>
                <TableCell>
                  {gross !== null ? (
                    <span title={`${formatPkr(run!.earned_base)} base + ${formatPkr(run!.overtime_amount)} OT`}>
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
                    <Badge variant={STATUS_VARIANT[run.status] ?? "default"}>{run.status}</Badge>
                  ) : (
                    <Badge variant="secondary">not generated</Badge>
                  )}
                </TableCell>
                <TableCell className="text-right">
                  {run && run.status === "finalized" && canWrite ? (
                    <MarkPaidDialog salaryRunId={run.id} />
                  ) : null}
                  {run && (run.status === "finalized" || run.status === "paid") && canFinalize ? (
                    <VoidRunDialog salaryRunId={run.id} />
                  ) : null}
                </TableCell>
              </TableRow>
            );
          })}
          {employees.length === 0 ? (
            <TableRow>
              <TableCell colSpan={9} className="h-24 text-center text-muted-foreground">
                No active employees.
              </TableCell>
            </TableRow>
          ) : null}
        </TableBody>
      </Table>
      <p className="p-3 text-xs text-muted-foreground">
        Period: {periodMonth} · showing the math: gross = earned base + overtime; net pay = gross +
        adjustments − loan repayment.
      </p>
    </div>
  );
}

function AddAdjustmentDialog({ salaryRunId }: { salaryRunId: string }) {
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
          <DialogTitle>Add bonus or deduction</DialogTitle>
          <DialogDescription>Shows up in the payslip breakdown for this run only.</DialogDescription>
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
            <FieldLabel htmlFor="kind">Kind</FieldLabel>
            <Select name="kind" defaultValue="bonus">
              <SelectTrigger id="kind" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="bonus">Bonus</SelectItem>
                <SelectItem value="deduction">Deduction</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel htmlFor="label">Label</FieldLabel>
            <Input id="label" name="label" placeholder="e.g. Eid bonus" required />
          </Field>
          <Field>
            <FieldLabel htmlFor="amount">Amount (PKR)</FieldLabel>
            <Input id="amount" name="amount" type="number" min="1" step="0.01" required />
          </Field>
          <DialogFooter>
            <Button type="submit" disabled={pending}>
              {pending ? "Adding…" : "Add"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function MarkPaidDialog({ salaryRunId }: { salaryRunId: string }) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(markPaid, {} as PayrollActionState);

  if (state.error) toast.error(state.error);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">Mark paid</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Mark as paid</DialogTitle>
          <DialogDescription>Creates the matching ledger expense entry automatically.</DialogDescription>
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
            <FieldLabel htmlFor="payment_method">Payment method</FieldLabel>
            <Select name="payment_method" defaultValue="cash">
              <SelectTrigger id="payment_method" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="cash">Cash</SelectItem>
                <SelectItem value="bank">Bank</SelectItem>
                <SelectItem value="jazzcash">JazzCash</SelectItem>
                <SelectItem value="easypaisa">Easypaisa</SelectItem>
                <SelectItem value="cheque">Cheque</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel htmlFor="paid_date">Paid date</FieldLabel>
            <Input id="paid_date" name="paid_date" type="date" required />
          </Field>
          <DialogFooter>
            <Button type="submit" disabled={pending}>
              {pending ? "Marking…" : "Mark paid"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function VoidRunDialog({ salaryRunId }: { salaryRunId: string }) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(voidRun, {} as PayrollActionState);

  if (state.error) toast.error(state.error);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="destructive" size="sm" className="ml-2">
          Void
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Void this run</DialogTitle>
          <DialogDescription>
            Reverses any loan repayment and voids the linked ledger entry if it was paid. Attendance
            for this employee&apos;s month unlocks. History remains visible forever.
          </DialogDescription>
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
            <FieldLabel htmlFor="reason">Reason</FieldLabel>
            <Input id="reason" name="reason" required />
          </Field>
          <DialogFooter>
            <Button type="submit" variant="destructive" disabled={pending}>
              {pending ? "Voiding…" : "Void"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
