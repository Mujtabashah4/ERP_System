import type { Database } from "./supabase/database.types";

export type AppRole = Database["public"]["Enums"]["app_role"];
export type AppPermission = Database["public"]["Enums"]["app_permission"];

/**
 * UI-convenience mirror of the `role_permissions` seed in
 * supabase/migrations/0001_roles_permissions_profiles.sql — used to decide
 * what to render (nav items, buttons) without a round trip. This is NOT the
 * security boundary: RLS (enforced in the database via `authorize()`) is.
 * If this ever drifts from the migration, RLS still wins — worst case here
 * is a UI element that's visible but 403s on the actual write.
 */
export const ROLE_PERMISSIONS: Record<AppRole, ReadonlySet<AppPermission>> = {
  super_admin: new Set([
    "employees.read", "employees.write", "employees.delete",
    "attendance.read", "attendance.write",
    "payroll.read", "payroll.write", "payroll.finalize",
    "loans.read", "loans.write",
    "ledger.read", "ledger.write", "ledger.delete",
    "products.read", "products.write", "products.delete",
    "bookings.read", "bookings.write", "bookings.delete",
    "customers.read", "customers.write",
    "reports.read",
    "users.manage", "settings.manage", "audit.read",
  ]),
  admin: new Set([
    "employees.read", "employees.write",
    "attendance.read", "attendance.write",
    "payroll.read", "payroll.write",
    "loans.read", "loans.write",
    "ledger.read", "ledger.write", "ledger.delete",
    "products.read", "products.write", "products.delete",
    "bookings.read", "bookings.write", "bookings.delete",
    "customers.read", "customers.write",
    "reports.read",
    "audit.read",
  ]),
  moderator: new Set([
    "employees.read",
    "attendance.read", "attendance.write",
    "ledger.read", "ledger.write",
    "products.read",
    "bookings.read", "bookings.write",
    "customers.read", "customers.write",
  ]),
};

export function hasPermission(role: AppRole, permission: AppPermission): boolean {
  return ROLE_PERMISSIONS[role].has(permission);
}
