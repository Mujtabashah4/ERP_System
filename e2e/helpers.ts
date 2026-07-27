import path from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../lib/supabase/database.types";

// Local dev super admin, seeded by scripts/seed-admin.mjs (see that file for
// why this is safe to hardcode — dev-only, same account the README tells
// humans to log in with).
export const ADMIN_EMAIL = "dev@rkengineering.pk";
export const ADMIN_PASSWORD = "DevPassword123!";

// Moderator test account the e2e suite manages itself (see global.setup.ts)
// so the RBAC-denial tests in auth.spec.ts don't depend on any pre-existing
// leftover data in whichever environment the suite runs against.
export const MODERATOR_EMAIL = "e2e-moderator@rkengineering.pk";
export const MODERATOR_PASSWORD = "E2EModerator123!";

export const ADMIN_STORAGE_STATE = path.join(__dirname, ".auth", "admin.json");
export const MODERATOR_STORAGE_STATE = path.join(__dirname, ".auth", "moderator.json");

let serviceClient: SupabaseClient<Database> | undefined;

/**
 * Service-role Supabase client for test *fixture* setup/teardown only —
 * creating the moderator account and arranging/cleaning up rows that sit
 * outside the critical path actually under test (e.g. the employee a
 * payroll test needs to already exist, or the product a booking test adds
 * to its cart). Bypasses RLS entirely; never used to assert app behavior —
 * every real assertion goes through the UI as the target role would see it.
 */
export function getServiceClient(): SupabaseClient<Database> {
  if (serviceClient) return serviceClient;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set to run the e2e suite " +
        "(local: already present in .env.local; CI: set as job env vars)."
    );
  }
  serviceClient = createClient<Database>(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  return serviceClient;
}

/**
 * Parses a lib/format.ts `formatPkr()` string (e.g. "PKR 5,000", "-PKR 500")
 * back to a plain number, so tests can assert totals arithmetic instead of
 * hardcoding a locale-specific currency string.
 */
export function parsePkr(text: string): number {
  const negative = text.includes("-") || text.includes("−");
  const digits = text.replace(/[^0-9.]/g, "");
  const value = digits ? Number(digits) : 0;
  return negative ? -value : value;
}

/** Short, timestamp-based suffix so parallel/repeated runs never collide on unique columns (SKU, emp_code, ...). */
export function uniqueSuffix(): string {
  return `${Date.now()}${Math.floor(Math.random() * 1000)}`;
}
