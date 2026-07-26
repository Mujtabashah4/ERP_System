"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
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
  const t = useTranslations("Employees");

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="id" value={employeeId} />
      <p className="text-sm text-muted-foreground">{t("deactivateDescription")}</p>
      <FieldGroup className="sm:grid sm:grid-cols-2 sm:gap-4 sm:space-y-0">
        <Field>
          <FieldLabel htmlFor="employment_status">{t("fields.reason")}</FieldLabel>
          <Select name="employment_status" defaultValue="resigned">
            <SelectTrigger id="employment_status" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="resigned">{t("status.resigned")}</SelectItem>
              <SelectItem value="terminated">{t("status.terminated")}</SelectItem>
            </SelectContent>
          </Select>
        </Field>
        <Field>
          <FieldLabel htmlFor="date_left">{t("fields.dateLeft")}</FieldLabel>
          <Input id="date_left" name="date_left" type="date" required />
        </Field>
      </FieldGroup>
      {state.error ? <FieldError errors={[{ message: state.error }]} /> : null}
      <div>
        <Button type="submit" variant="destructive" disabled={pending}>
          {pending ? t("deactivating") : t("deactivateSubmit")}
        </Button>
      </div>
    </form>
  );
}
