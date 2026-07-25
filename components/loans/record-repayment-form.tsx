"use client";

import { useActionState } from "react";
import { recordRepayment, type RepaymentState } from "@/lib/actions/loans";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";

export function RecordRepaymentForm({ loanId, outstanding }: { loanId: string; outstanding: number }) {
  const [state, formAction, pending] = useActionState(recordRepayment, {} as RepaymentState);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="loan_id" value={loanId} />
      <FieldGroup className="sm:grid sm:grid-cols-2 sm:gap-4 sm:space-y-0">
        <Field>
          <FieldLabel htmlFor="amount">Amount (PKR, up to {outstanding.toFixed(0)})</FieldLabel>
          <Input id="amount" name="amount" type="number" min="1" max={outstanding} step="0.01" required />
        </Field>
        <Field>
          <FieldLabel htmlFor="method">Method</FieldLabel>
          <Select name="method" defaultValue="cash">
            <SelectTrigger id="method" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="cash">Cash</SelectItem>
              <SelectItem value="bank">Bank</SelectItem>
            </SelectContent>
          </Select>
        </Field>
      </FieldGroup>
      {state.error ? <FieldError errors={[{ message: state.error }]} /> : null}
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Recording…" : "Record repayment"}
        </Button>
      </div>
    </form>
  );
}
