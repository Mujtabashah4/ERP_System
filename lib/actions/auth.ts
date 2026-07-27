"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const loginSchema = z.object({
  email: z.email(),
  password: z.string().min(1, "Password is required."),
});

export type LoginState = { errorKey?: "errorInvalid" | "errorCredentials" };

export async function login(_prevState: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { errorKey: "errorInvalid" };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);

  if (error) {
    return { errorKey: "errorCredentials" };
  }

  const next = formData.get("next");
  // Only ever redirect to a same-app path — a leading "/" but not "//" (a
  // protocol-relative URL, the classic open-redirect trick) rules out
  // anywhere off-site even though `next` only ever comes from proxy.ts's own
  // redirect in practice.
  const isSafeInternalPath = typeof next === "string" && next.startsWith("/") && !next.startsWith("//");
  redirect(isSafeInternalPath ? next : "/dashboard");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
