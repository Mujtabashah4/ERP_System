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

type ServerSupabase = Awaited<ReturnType<typeof createClient>>;

/**
 * Private bucket (spec §4.6) — returns the Storage PATH, not a public URL.
 * Every read goes through a server-generated signed URL instead, gated by
 * the same ledger.read permission as the row (see the "ledger-receipts:
 * ledger.read can view" RLS policy, 0019_ledger_receipts_storage.sql).
 */
async function uploadLedgerReceipt(
  supabase: ServerSupabase,
  entryId: string,
  file: File
): Promise<string> {
  const path = `${entryId}/${Date.now()}.jpg`;
  const { error } = await supabase.storage
    .from("ledger-receipts")
    .upload(path, file, { contentType: "image/jpeg", upsert: true });
  if (error) throw new Error(error.message);
  return path;
}

function extractReceiptFile(formData: FormData): File | null {
  const file = formData.get("receipt");
  return file instanceof File && file.size > 0 ? file : null;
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
  const { data, error } = await supabase
    .from("ledger_entries")
    .insert({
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
    })
    .select("id")
    .single();

  if (error) {
    return { error: error.message };
  }

  const receipt = extractReceiptFile(formData);
  if (receipt) {
    try {
      const path = await uploadLedgerReceipt(supabase, data.id, receipt);
      const { error: receiptError } = await supabase
        .from("ledger_entries")
        .update({ attachment_url: path })
        .eq("id", data.id);
      if (receiptError) return { error: receiptError.message };
    } catch (err) {
      return { error: err instanceof Error ? err.message : "Receipt upload failed." };
    }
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
