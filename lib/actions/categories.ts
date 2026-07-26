"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { categorySchema } from "@/lib/validators/category";

export type CategoryActionState = { error?: string; success?: boolean };

function optionalStr(formData: FormData, key: string): string | undefined {
  const value = formData.get(key);
  return typeof value === "string" && value !== "" ? value : undefined;
}

export async function createCategory(
  _prevState: CategoryActionState,
  formData: FormData
): Promise<CategoryActionState> {
  await requirePermission("settings.manage");

  const parsed = categorySchema.safeParse({
    name: formData.get("name"),
    name_ur: optionalStr(formData, "name_ur"),
    kind: formData.get("kind"),
    color: optionalStr(formData, "color") ?? "#64748b",
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const supabase = await createClient();
  const { data: maxSort } = await supabase
    .from("ledger_categories")
    .select("sort_order")
    .order("sort_order", { ascending: false })
    .limit(1)
    .single();

  const { error } = await supabase.from("ledger_categories").insert({
    name: parsed.data.name,
    name_ur: parsed.data.name_ur || null,
    kind: parsed.data.kind,
    color: parsed.data.color,
    sort_order: (maxSort?.sort_order ?? 0) + 10,
  });

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/settings");
  return { success: true };
}

export async function softDeleteCategory(id: string): Promise<CategoryActionState> {
  await requirePermission("settings.manage");

  const supabase = await createClient();
  const { data: category } = await supabase.from("ledger_categories").select("is_system").eq("id", id).single();

  if (category?.is_system) {
    return { error: "System categories can't be removed." };
  }

  const { error } = await supabase
    .from("ledger_categories")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/settings");
  return { success: true };
}
