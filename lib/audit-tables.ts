// Every table with the audit trigger attached (spec §4.9) — kept in sync by
// hand since Postgres has no single catalog query for "tables with trigger X"
// that's worth the round trip here.
export const AUDITED_TABLES = [
  { value: "profiles", label: "Users" },
  { value: "employees", label: "Employees" },
  { value: "attendance", label: "Attendance" },
  { value: "salary_runs", label: "Payroll (salary runs)" },
  { value: "salary_adjustments", label: "Payroll (bonuses/deductions)" },
  { value: "loans", label: "Loans" },
  { value: "loan_repayments", label: "Loan repayments" },
  { value: "ledger_entries", label: "Ledger entries" },
  { value: "ledger_categories", label: "Ledger categories" },
  { value: "products", label: "Products" },
  { value: "customers", label: "Customers" },
  { value: "bookings", label: "Bookings" },
  { value: "booking_items", label: "Booking items" },
  { value: "org_settings", label: "Org settings" },
] as const;

export function tableLabel(value: string): string {
  return AUDITED_TABLES.find((t) => t.value === value)?.label ?? value;
}
