import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";
import { hasPermission, type AppPermission, type AppRole } from "./permissions";

export type SessionUser = {
  id: string;
  email: string;
  fullName: string;
  role: AppRole;
};

/**
 * Reads and verifies the current user's JWT claims (including the
 * `user_role` claim injected by the custom access token hook, spec §3.2).
 * Returns null when there's no valid session — callers decide whether that
 * means "render logged-out UI" or "redirect".
 */
export async function getCurrentUser(): Promise<SessionUser | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();

  if (error || !data?.claims) {
    return null;
  }

  const claims = data.claims as Record<string, unknown>;
  const role = claims.user_role as AppRole | undefined;

  if (!role) {
    return null;
  }

  const userMetadata = (claims.user_metadata as Record<string, unknown> | undefined) ?? {};

  return {
    id: claims.sub as string,
    email: (claims.email as string | undefined) ?? "",
    fullName: (userMetadata.full_name as string | undefined) ?? (claims.email as string) ?? "",
    role,
  };
}

/** For Server Components / layouts: redirect to /login if not authenticated. */
export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  return user;
}

/**
 * For Server Actions / Route Handlers: throw rather than redirect, since
 * those don't render a page. The UI-convenience check here backs up (never
 * replaces) the RLS policy that actually enforces the permission in the
 * database.
 */
export async function requirePermission(permission: AppPermission): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error("Not authenticated");
  }
  if (!hasPermission(user.role, permission)) {
    throw new Error(`Missing permission: ${permission}`);
  }
  return user;
}

/**
 * For Server Component pages: redirect (not throw) when the check fails,
 * same idea as requireUser()'s not-logged-in redirect (spec §7.3 "RBAC
 * redirects"). requirePermission() throwing here instead — its intended use
 * is Server Actions/Route Handlers, which have no page to redirect from —
 * left every gated page one uncaught error away from Next's generic crash
 * screen instead of a clean bounce back to /dashboard.
 */
export async function requirePagePermission(permission: AppPermission): Promise<SessionUser> {
  const user = await requireUser();
  if (!hasPermission(user.role, permission)) {
    redirect("/dashboard");
  }
  return user;
}
