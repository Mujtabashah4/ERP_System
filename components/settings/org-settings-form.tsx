"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Plus, X } from "lucide-react";
import { updateOrgSettings } from "@/lib/actions/org-settings";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import type { Database } from "@/lib/supabase/database.types";

type OrgSettings = Database["public"]["Tables"]["org_settings"]["Row"];

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function OrgSettingsForm({ settings }: { settings: OrgSettings }) {
  const [state, formAction, pending] = useActionState(updateOrgSettings, {});
  const [holidays, setHolidays] = useState<{ date: string; name: string }[]>(
    () => (settings.holidays as { date: string; name: string }[] | null) ?? []
  );

  useEffect(() => {
    if (state.error) toast.error(state.error);
    else if (state.success) toast.success("Settings saved.");
  }, [state]);

  const holidaysJson = useMemo(() => JSON.stringify(holidays), [holidays]);

  function addHoliday() {
    setHolidays((h) => [...h, { date: "", name: "" }]);
  }

  function updateHoliday(index: number, field: "date" | "name", value: string) {
    setHolidays((h) => h.map((row, i) => (i === index ? { ...row, [field]: value } : row)));
  }

  function removeHoliday(index: number) {
    setHolidays((h) => h.filter((_, i) => i !== index));
  }

  return (
    <form action={formAction} className="flex flex-col gap-6">
      <input type="hidden" name="holidays" value={holidaysJson} />

      <FieldGroup className="sm:grid sm:grid-cols-2 sm:gap-4 sm:space-y-0">
        <Field>
          <FieldLabel htmlFor="org_name">Organization name</FieldLabel>
          <Input id="org_name" name="org_name" defaultValue={settings.org_name} required />
        </Field>
        <Field>
          <FieldLabel htmlFor="org_phone">Phone</FieldLabel>
          <Input id="org_phone" name="org_phone" defaultValue={settings.org_phone ?? ""} />
        </Field>
      </FieldGroup>

      <Field>
        <FieldLabel htmlFor="org_address">Address</FieldLabel>
        <Textarea id="org_address" name="org_address" defaultValue={settings.org_address ?? ""} rows={2} />
      </Field>

      <FieldGroup className="sm:grid sm:grid-cols-2 sm:gap-4 sm:space-y-0">
        <Field>
          <FieldLabel htmlFor="min_wage_floor">Minimum wage floor (PKR)</FieldLabel>
          <Input
            id="min_wage_floor"
            name="min_wage_floor"
            type="number"
            min="0"
            step="0.01"
            defaultValue={settings.min_wage_floor}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="default_standard_days">Default standard monthly days</FieldLabel>
          <Input
            id="default_standard_days"
            name="default_standard_days"
            type="number"
            min="1"
            max="31"
            defaultValue={settings.default_standard_days}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="default_overtime_multiplier">Default overtime multiplier</FieldLabel>
          <Input
            id="default_overtime_multiplier"
            name="default_overtime_multiplier"
            type="number"
            min="1"
            max="5"
            step="0.1"
            defaultValue={settings.default_overtime_multiplier}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="week_start">Week starts on</FieldLabel>
          <select
            id="week_start"
            name="week_start"
            defaultValue={settings.week_start}
            className="h-9 rounded-lg border border-input bg-transparent px-2.5 text-sm"
          >
            {WEEKDAYS.map((day, i) => (
              <option key={day} value={i}>
                {day}
              </option>
            ))}
          </select>
        </Field>
        <Field>
          <FieldLabel htmlFor="amount_typo_threshold">Amount typo-confirm threshold (PKR)</FieldLabel>
          <Input
            id="amount_typo_threshold"
            name="amount_typo_threshold"
            type="number"
            min="0"
            step="0.01"
            defaultValue={settings.amount_typo_threshold}
          />
        </Field>
      </FieldGroup>

      <Field>
        <FieldLabel htmlFor="invoice_footer">Invoice footer</FieldLabel>
        <Textarea id="invoice_footer" name="invoice_footer" defaultValue={settings.invoice_footer ?? ""} rows={2} />
      </Field>

      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">Holidays</span>
        {holidays.map((h, i) => (
          <div key={i} className="flex items-center gap-2">
            <Input
              type="date"
              value={h.date}
              onChange={(e) => updateHoliday(i, "date", e.target.value)}
              className="w-44"
            />
            <Input
              placeholder="Holiday name"
              value={h.name}
              onChange={(e) => updateHoliday(i, "name", e.target.value)}
              className="flex-1"
            />
            <Button type="button" variant="ghost" size="icon-sm" onClick={() => removeHoliday(i)}>
              <X className="size-4" />
            </Button>
          </div>
        ))}
        <Button type="button" variant="outline" size="sm" onClick={addHoliday} className="self-start">
          <Plus className="size-3.5" />
          Add holiday
        </Button>
      </div>

      <Button type="submit" disabled={pending} className="self-start">
        {pending ? "Saving…" : "Save settings"}
      </Button>
    </form>
  );
}
