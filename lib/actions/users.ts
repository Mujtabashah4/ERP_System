"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { APP_ROLES, inviteUserSchema } from "@/lib/validators/user";
import type { AppRole } from "@/lib/permissions";

export type UserActionState = { error?: string; success?: boolean };

export async function inviteUser(_prevState: UserActionState, formData: FormData): Promise<UserActionState> {
  await requirePermission("users.manage");

  const parsed = inviteUserSchema.safeParse({
    email: formData.get("email"),
    full_name: formData.get("full_name"),
    role: formData.get("role"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }

  const admin = createAdminClient();
  const { error } = await admin.auth.admin.inviteUserByEmail(parsed.data.email, {
    data: { full_name: parsed.data.full_name, role: parsed.data.role },
  });

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/settings");
  return { success: true };
}

export async function setUserActive(id: string, isActive: boolean): Promise<UserActionState> {
  await requirePermission("users.manage");

  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ is_active: isActive }).eq("id", id);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/settings");
  return { success: true };
}

export async function changeUserRole(id: string, role: string): Promise<UserActionState> {
  const user = await requirePermission("users.manage");

  if (id === user.id) {
    return { error: "You can't change your own role." };
  }

  if (!APP_ROLES.includes(role as AppRole)) {
    return { error: "Invalid role." };
  }
  const validRole = role as AppRole;

  const supabase = await createClient();
  const { data: current, error: fetchError } = await supabase
    .from("profiles")
    .select("role_version")
    .eq("id", id)
    .single();

  if (fetchError || !current) {
    return { error: fetchError?.message ?? "User not found." };
  }

  const { error } = await supabase
    .from("profiles")
    .update({ role: validRole, role_version: current.role_version + 1 })
    .eq("id", id);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/settings");
  return { success: true };
}

export async function resetUserPassword(email: string): Promise<UserActionState> {
  await requirePermission("users.manage");

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${process.env.NEXT_PUBLIC_APP_URL}/reset-password`,
  });

  if (error) {
    return { error: error.message };
  }

  return { success: true };
}
