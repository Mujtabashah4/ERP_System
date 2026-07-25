import { describe, expect, it } from "vitest";
import { hasPermission } from "@/lib/permissions";

// Mirrors the RLS matrix seeded in
// supabase/migrations/0001_roles_permissions_profiles.sql — spec §3.2.
describe("hasPermission", () => {
  it("gives super_admin every permission, including users.manage", () => {
    expect(hasPermission("super_admin", "users.manage")).toBe(true);
    expect(hasPermission("super_admin", "payroll.finalize")).toBe(true);
    expect(hasPermission("super_admin", "employees.delete")).toBe(true);
  });

  it("gives admin full operational access but not users.manage or payroll.finalize", () => {
    expect(hasPermission("admin", "payroll.write")).toBe(true);
    expect(hasPermission("admin", "ledger.delete")).toBe(true);
    expect(hasPermission("admin", "users.manage")).toBe(false);
    expect(hasPermission("admin", "settings.manage")).toBe(false);
    expect(hasPermission("admin", "payroll.finalize")).toBe(false);
  });

  it("keeps moderator to data entry with zero salary/loan visibility", () => {
    expect(hasPermission("moderator", "attendance.write")).toBe(true);
    expect(hasPermission("moderator", "ledger.write")).toBe(true);
    expect(hasPermission("moderator", "bookings.write")).toBe(true);
    expect(hasPermission("moderator", "payroll.read")).toBe(false);
    expect(hasPermission("moderator", "loans.read")).toBe(false);
    expect(hasPermission("moderator", "employees.write")).toBe(false);
    expect(hasPermission("moderator", "audit.read")).toBe(false);
  });
});
