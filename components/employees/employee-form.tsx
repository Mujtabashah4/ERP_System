"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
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
import { Field, FieldError, FieldGroup, FieldLabel, FieldSet } from "@/components/ui/field";
import type { EmployeeFormState } from "@/lib/actions/employees";
import type { Database } from "@/lib/supabase/database.types";

type Employee = Database["public"]["Tables"]["employees"]["Row"];

export function EmployeeForm({
  action,
  employee,
  suggestedCode,
}: {
  action: (state: EmployeeFormState, formData: FormData) => Promise<EmployeeFormState>;
  employee?: Employee;
  suggestedCode?: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const errors = state.fieldErrors ?? {};
  const errorEntries = Object.entries(errors);
  const t = useTranslations("Employees");

  return (
    <form action={formAction} className="flex flex-col gap-8">
      {state.error ? (
        <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {state.error}
        </p>
      ) : null}
      {errorEntries.length > 0 ? (
        <div className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          <p className="font-medium">{t("saveError")}</p>
          <ul className="list-inside list-disc">
            {errorEntries.map(([field, message]) => (
              <li key={field}>
                {field.replace(/_/g, " ")}: {message}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <FieldSet>
        <FieldGroup className="sm:grid sm:grid-cols-2 sm:gap-4 sm:space-y-0">
          <Field>
            <FieldLabel htmlFor="emp_code">{t("fields.empCode")}</FieldLabel>
            <Input
              id="emp_code"
              name="emp_code"
              defaultValue={employee?.emp_code ?? suggestedCode}
              required
            />
            {errors.emp_code ? <FieldError errors={[{ message: errors.emp_code }]} /> : null}
          </Field>
          <Field>
            <FieldLabel htmlFor="full_name">{t("fields.fullName")}</FieldLabel>
            <Input id="full_name" name="full_name" defaultValue={employee?.full_name} required />
            {errors.full_name ? <FieldError errors={[{ message: errors.full_name }]} /> : null}
          </Field>
          <Field>
            <FieldLabel htmlFor="father_name">{t("fields.fatherName")}</FieldLabel>
            <Input id="father_name" name="father_name" defaultValue={employee?.father_name ?? ""} />
          </Field>
          <Field>
            <FieldLabel htmlFor="cnic">{t("fields.cnic")}</FieldLabel>
            <Input
              id="cnic"
              name="cnic"
              placeholder={t("cnicFormatPlaceholder")}
              defaultValue={employee?.cnic ?? ""}
            />
            {errors.cnic ? <FieldError errors={[{ message: errors.cnic }]} /> : null}
          </Field>
          <Field>
            <FieldLabel htmlFor="phone">{t("fields.phone")}</FieldLabel>
            <Input id="phone" name="phone" defaultValue={employee?.phone ?? ""} />
          </Field>
          <Field>
            <FieldLabel htmlFor="emergency_contact">{t("fields.emergencyContact")}</FieldLabel>
            <Input
              id="emergency_contact"
              name="emergency_contact"
              defaultValue={employee?.emergency_contact ?? ""}
            />
          </Field>
        </FieldGroup>
        <Field>
          <FieldLabel htmlFor="address">{t("fields.address")}</FieldLabel>
          <Textarea id="address" name="address" defaultValue={employee?.address ?? ""} rows={2} />
        </Field>
      </FieldSet>

      <FieldSet>
        <FieldGroup className="sm:grid sm:grid-cols-2 sm:gap-4 sm:space-y-0">
          <Field>
            <FieldLabel htmlFor="designation">{t("fields.designation")}</FieldLabel>
            <Input id="designation" name="designation" defaultValue={employee?.designation} required />
            {errors.designation ? <FieldError errors={[{ message: errors.designation }]} /> : null}
          </Field>
          <Field>
            <FieldLabel htmlFor="department">{t("fields.department")}</FieldLabel>
            <Input id="department" name="department" defaultValue={employee?.department ?? ""} />
          </Field>
          <Field>
            <FieldLabel htmlFor="date_joined">{t("fields.dateJoined")}</FieldLabel>
            <Input
              id="date_joined"
              name="date_joined"
              type="date"
              defaultValue={employee?.date_joined}
              required
            />
            {errors.date_joined ? <FieldError errors={[{ message: errors.date_joined }]} /> : null}
          </Field>
          <Field>
            <FieldLabel htmlFor="employment_status">{t("fields.status")}</FieldLabel>
            <Select name="employment_status" defaultValue={employee?.employment_status ?? "active"}>
              <SelectTrigger id="employment_status" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="active">{t("status.active")}</SelectItem>
                <SelectItem value="on_leave">{t("status.onLeave")}</SelectItem>
                <SelectItem value="terminated">{t("status.terminated")}</SelectItem>
                <SelectItem value="resigned">{t("status.resigned")}</SelectItem>
              </SelectContent>
            </Select>
          </Field>
        </FieldGroup>
      </FieldSet>

      <FieldSet>
        <FieldGroup className="sm:grid sm:grid-cols-2 sm:gap-4 sm:space-y-0">
          <Field>
            <FieldLabel htmlFor="salary_type">{t("fields.salaryType")}</FieldLabel>
            <Select name="salary_type" defaultValue={employee?.salary_type ?? "monthly"}>
              <SelectTrigger id="salary_type" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="monthly">{t("salaryTypeOptions.monthly")}</SelectItem>
                <SelectItem value="daily">{t("salaryTypeOptions.daily")}</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel htmlFor="base_salary">{t("fields.baseSalaryHint")}</FieldLabel>
            <Input
              id="base_salary"
              name="base_salary"
              type="number"
              step="0.01"
              min="0"
              defaultValue={employee?.base_salary}
              required
            />
            {errors.base_salary ? <FieldError errors={[{ message: errors.base_salary }]} /> : null}
          </Field>
          <Field>
            <FieldLabel htmlFor="standard_monthly_days">{t("fields.standardMonthlyDays")}</FieldLabel>
            <Input
              id="standard_monthly_days"
              name="standard_monthly_days"
              type="number"
              min="1"
              max="31"
              defaultValue={employee?.standard_monthly_days ?? 26}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="standard_daily_hours">{t("fields.standardDailyHours")}</FieldLabel>
            <Input
              id="standard_daily_hours"
              name="standard_daily_hours"
              type="number"
              step="0.5"
              min="1"
              max="24"
              defaultValue={employee?.standard_daily_hours ?? 8}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="overtime_multiplier">{t("fields.overtimeMultiplier")}</FieldLabel>
            <Input
              id="overtime_multiplier"
              name="overtime_multiplier"
              type="number"
              step="0.1"
              min="1"
              max="5"
              defaultValue={employee?.overtime_multiplier ?? 1.5}
            />
          </Field>
        </FieldGroup>
      </FieldSet>

      <Field>
        <FieldLabel htmlFor="notes">{t("fields.notes")}</FieldLabel>
        <Textarea id="notes" name="notes" defaultValue={employee?.notes ?? ""} rows={3} />
      </Field>

      <div className="flex gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? t("saving") : employee ? t("saveChanges") : t("addEmployeeSubmit")}
        </Button>
      </div>
    </form>
  );
}
