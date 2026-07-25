"use client";

import { useActionState, useMemo, useState } from "react";
import { issueLoan, type LoanFormState } from "@/lib/actions/loans";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";

type Employee = { id: string; full_name: string; emp_code: string };

const initialState: LoanFormState = {};

export function IssueLoanForm({ employees }: { employees: Employee[] }) {
  const [state, formAction, pending] = useActionState(issueLoan, initialState);
  const [principal, setPrincipal] = useState("");
  const [installment, setInstallment] = useState("");
  const errors = state.fieldErrors ?? {};

  const monthsToSettle = useMemo(() => {
    const p = Number(principal);
    const i = Number(installment);
    if (!p || !i) return null;
    return Math.ceil(p / i);
  }, [principal, installment]);

  return (
    <form action={formAction} className="flex flex-col gap-6">
      {state.error ? (
        <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{state.error}</p>
      ) : null}

      <FieldGroup className="sm:grid sm:grid-cols-2 sm:gap-4 sm:space-y-0">
        <Field>
          <FieldLabel htmlFor="employee_id">Employee</FieldLabel>
          <Select name="employee_id" required>
            <SelectTrigger id="employee_id" className="w-full">
              <SelectValue placeholder="Select employee" />
            </SelectTrigger>
            <SelectContent>
              {employees.map((emp) => (
                <SelectItem key={emp.id} value={emp.id}>
                  {emp.full_name} ({emp.emp_code})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {errors.employee_id ? <FieldError errors={[{ message: errors.employee_id }]} /> : null}
        </Field>

        <Field>
          <FieldLabel htmlFor="kind">Kind</FieldLabel>
          <Select name="kind" defaultValue="advance">
            <SelectTrigger id="kind" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="advance">Advance</SelectItem>
              <SelectItem value="loan">Loan</SelectItem>
            </SelectContent>
          </Select>
        </Field>

        <Field>
          <FieldLabel htmlFor="principal">Principal (PKR)</FieldLabel>
          <Input
            id="principal"
            name="principal"
            type="number"
            min="1"
            step="0.01"
            value={principal}
            onChange={(e) => setPrincipal(e.target.value)}
            required
          />
          {errors.principal ? <FieldError errors={[{ message: errors.principal }]} /> : null}
        </Field>

        <Field>
          <FieldLabel htmlFor="installment_amount">Installment per month (PKR)</FieldLabel>
          <Input
            id="installment_amount"
            name="installment_amount"
            type="number"
            min="1"
            step="0.01"
            value={installment}
            onChange={(e) => setInstallment(e.target.value)}
            required
          />
          {errors.installment_amount ? (
            <FieldError errors={[{ message: errors.installment_amount }]} />
          ) : null}
        </Field>

        <Field>
          <FieldLabel htmlFor="start_period">First deduction month</FieldLabel>
          <Input id="start_period" name="start_period" type="date" required />
          {errors.start_period ? <FieldError errors={[{ message: errors.start_period }]} /> : null}
        </Field>
      </FieldGroup>

      <Field>
        <FieldLabel htmlFor="reason">Reason</FieldLabel>
        <Textarea id="reason" name="reason" rows={2} placeholder="e.g. Eid advance" />
      </Field>

      {monthsToSettle ? (
        <p className="rounded-md bg-muted px-3 py-2 text-sm text-muted-foreground">
          Projected: ~{monthsToSettle} month{monthsToSettle === 1 ? "" : "s"} to settle at this installment.
        </p>
      ) : null}

      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Issuing…" : "Issue"}
        </Button>
      </div>
    </form>
  );
}
