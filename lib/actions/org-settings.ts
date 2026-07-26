"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { orgSettingsSchema } from "@/lib/validators/org-settings";

export type OrgSettingsFormState = { error?: string; success?: boolean };

function optionalStr(formData: FormData, key: string): string | undefined {
  const value = formData.get(key);
  return typeof value === "string" && value !== "" ? value : undefined;
}

export async function updateOrgSettings(
  _prevState: OrgSettingsFormState,
  formData: FormData
): Promise<OrgSettingsFormState> {
  const user = await requirePermission("settings.manage");

  let holidays: unknown = [];
  try {
    holidays = JSON.parse((formData.get("holidays") as string | null) ?? "[]");
  } catch {
    holidays = [];
  }

  const parsed = orgSettingsSchema.safeParse({
    org_name: formData.get("org_name"),
    org_phone: optionalStr(formData, "org_phone"),
    org_address: optionalStr(formData, "org_address"),
    min_wage_floor: formData.get("min_wage_floor"),
    default_standard_days: formData.get("default_standard_days"),
    default_overtime_multiplier: formData.get("default_overtime_multiplier"),
    week_start: formData.get("week_start"),
    amount_typo_threshold: formData.get("amount_typo_threshold"),
    invoice_footer: optionalStr(formData, "invoice_footer"),
    holidays,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("org_settings")
    .update({
      org_name: parsed.data.org_name,
      org_phone: parsed.data.org_phone || null,
      org_address: parsed.data.org_address || null,
      min_wage_floor: parsed.data.min_wage_floor,
      default_standard_days: parsed.data.default_standard_days,
      default_overtime_multiplier: parsed.data.default_overtime_multiplier,
      week_start: parsed.data.week_start,
      amount_typo_threshold: parsed.data.amount_typo_threshold,
      invoice_footer: parsed.data.invoice_footer || null,
      holidays: parsed.data.holidays,
      updated_by: user.id,
    })
    .eq("id", 1);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/settings");
  return { success: true };
}
