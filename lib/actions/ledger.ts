"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createLedgerEntrySchema, voidLedgerEntrySchema } from "@/lib/validators/ledger";

export type LedgerActionState = { error?: string; success?: boolean };

function optionalStr(formData: FormData, key: string): string | undefined {
  const value = formData.get(key);
  return typeof value === "string" && value !== "" ? value : undefined;
}

export async function createLedgerEntry(
  _prevState: LedgerActionState,
  formData: FormData
): Promise<LedgerActionState> {
  const user = await requirePermission("ledger.write");

  const parsed = createLedgerEntrySchema.safeParse({
    entry_date: formData.get("entry_date"),
    kind: formData.get("kind"),
    category_id: formData.get("category_id"),
    amount: formData.get("amount"),
    payment_method: formData.get("payment_method"),
    party: optionalStr(formData, "party"),
    description: optionalStr(formData, "description"),
    reference_no: optionalStr(formData, "reference_no"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the form for errors." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("ledger_entries").insert({
    entry_date: parsed.data.entry_date,
    kind: parsed.data.kind,
    category_id: parsed.data.category_id,
    amount: parsed.data.amount,
    payment_method: parsed.data.payment_method,
    party: parsed.data.party || null,
    description: parsed.data.description || null,
    reference_no: parsed.data.reference_no || null,
    source: "manual",
    entered_by: user.id,
  });

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/ledger");
  return { success: true };
}

export async function voidLedgerEntry(
  _prevState: LedgerActionState,
  formData: FormData
): Promise<LedgerActionState> {
  await requirePermission("ledger.delete");

  const parsed = voidLedgerEntrySchema.safeParse({
    id: formData.get("id"),
    void_reason: formData.get("void_reason"),
  });

  if (!parsed.success) {
    return { error: "A void reason is required." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { error } = await supabase
    .from("ledger_entries")
    .update({ is_voided: true, void_reason: parsed.data.void_reason, voided_by: user?.id })
    .eq("id", parsed.data.id);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/ledger");
  return { success: true };
}
