"use client";

import { useActionState } from "react";
import { deactivateEmployee } from "@/lib/actions/employees";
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

export function DeactivateEmployeeForm({ employeeId }: { employeeId: string }) {
  const [state, formAction, pending] = useActionState(deactivateEmployee, {});

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="id" value={employeeId} />
      <p className="text-sm text-muted-foreground">
        This stops attendance and payroll for this employee going forward. Their full history
        (attendance, salary runs, loans) stays visible — nothing is deleted.
      </p>
      <FieldGroup className="sm:grid sm:grid-cols-2 sm:gap-4 sm:space-y-0">
        <Field>
          <FieldLabel htmlFor="employment_status">Reason</FieldLabel>
          <Select name="employment_status" defaultValue="resigned">
            <SelectTrigger id="employment_status" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="resigned">Resigned</SelectItem>
              <SelectItem value="terminated">Terminated</SelectItem>
            </SelectContent>
          </Select>
        </Field>
        <Field>
          <FieldLabel htmlFor="date_left">Date left</FieldLabel>
          <Input id="date_left" name="date_left" type="date" required />
        </Field>
      </FieldGroup>
      {state.error ? <FieldError errors={[{ message: state.error }]} /> : null}
      <div>
        <Button type="submit" variant="destructive" disabled={pending}>
          {pending ? "Deactivating…" : "Deactivate employee"}
        </Button>
      </div>
    </form>
  );
}
