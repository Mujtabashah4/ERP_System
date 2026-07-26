"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Field, FieldError, FieldGroup, FieldLabel, FieldSet } from "@/components/ui/field";
import type { CustomerFormState } from "@/lib/actions/customers";
import type { Database } from "@/lib/supabase/database.types";

type Customer = Database["public"]["Tables"]["customers"]["Row"];

const FIELD_LABEL_KEY: Record<string, string> = {
  name: "name",
  phone: "phone",
  cnic: "cnic",
  city: "city",
  district: "district",
  address: "address",
  customer_type: "type",
  notes: "notes",
};

export function CustomerForm({
  action,
  customer,
}: {
  action: (state: CustomerFormState, formData: FormData) => Promise<CustomerFormState>;
  customer?: Customer;
}) {
  const t = useTranslations("Customers");
  const [state, formAction, pending] = useActionState(action, {});
  const errors = state.fieldErrors ?? {};
  const errorEntries = Object.entries(errors);

  return (
    <form action={formAction} className="flex flex-col gap-8">
      {state.error ? (
        <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{state.error}</p>
      ) : null}
      {errorEntries.length > 0 ? (
        <div className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          <p className="font-medium">{t("saveErrorHeading")}</p>
          <ul className="list-inside list-disc">
            {errorEntries.map(([field, message]) => (
              <li key={field}>
                {t(`fields.${FIELD_LABEL_KEY[field] ?? field}`)}: {message}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <FieldSet>
        <FieldGroup className="sm:grid sm:grid-cols-2 sm:gap-4 sm:space-y-0">
          <Field>
            <FieldLabel htmlFor="name">{t("fields.name")}</FieldLabel>
            <Input id="name" name="name" defaultValue={customer?.name} required />
            {errors.name ? <FieldError errors={[{ message: errors.name }]} /> : null}
          </Field>
          <Field>
            <FieldLabel htmlFor="customer_type">{t("fields.type")}</FieldLabel>
            <Select name="customer_type" defaultValue={customer?.customer_type ?? "farmer"}>
              <SelectTrigger id="customer_type" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="farmer">{t("type.farmer")}</SelectItem>
                <SelectItem value="dealer">{t("type.dealer")}</SelectItem>
                <SelectItem value="government">{t("type.government")}</SelectItem>
                <SelectItem value="other">{t("type.other")}</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel htmlFor="phone">{t("fields.phone")}</FieldLabel>
            <Input id="phone" name="phone" defaultValue={customer?.phone ?? ""} />
          </Field>
          <Field>
            <FieldLabel htmlFor="cnic">{t("fields.cnic")}</FieldLabel>
            <Input id="cnic" name="cnic" defaultValue={customer?.cnic ?? ""} />
          </Field>
          <Field>
            <FieldLabel htmlFor="city">{t("fields.city")}</FieldLabel>
            <Input id="city" name="city" defaultValue={customer?.city ?? ""} />
          </Field>
          <Field>
            <FieldLabel htmlFor="district">{t("fields.district")}</FieldLabel>
            <Input id="district" name="district" defaultValue={customer?.district ?? ""} />
          </Field>
        </FieldGroup>

        <Field>
          <FieldLabel htmlFor="address">{t("fields.address")}</FieldLabel>
          <Textarea id="address" name="address" defaultValue={customer?.address ?? ""} rows={2} />
        </Field>
        <Field>
          <FieldLabel htmlFor="notes">{t("fields.notes")}</FieldLabel>
          <Textarea id="notes" name="notes" defaultValue={customer?.notes ?? ""} rows={3} />
        </Field>
      </FieldSet>

      <Button type="submit" disabled={pending} className="self-start">
        {pending ? t("saving") : t("save")}
      </Button>
    </form>
  );
}
