export type AttendanceStatus =
  | "present"
  | "absent"
  | "half_day"
  | "paid_leave"
  | "unpaid_leave"
  | "holiday";

export type AttendanceSummaryRow = {
  status: AttendanceStatus;
  overtime_hours: number;
};

export type AttendanceSummary = {
  daysPresent: number;
  daysPaidLeave: number;
  daysUnpaid: number;
  overtimeHours: number;
};

export type HolidayPolicy = {
  /** Spec §4.3: holiday counts as paid for monthly employees... */
  paidForMonthly: boolean;
  /** ...unpaid-but-not-absent for daily-wagers (configurable in settings). */
  paidForDaily: boolean;
};

export const DEFAULT_HOLIDAY_POLICY: HolidayPolicy = {
  paidForMonthly: true,
  paidForDaily: false,
};

/**
 * Rolls a month's attendance rows into the summary numbers salary
 * calculation needs. Half-days count 0.5 toward days present (spec §4.4
 * "half days count 0.5"); holiday treatment depends on salary type per the
 * configurable policy above. Unpaid holidays for daily-wagers are excluded
 * from both days_present and days_unpaid — "unpaid-but-not-absent" means
 * they simply don't count as a working day at all, not that they penalize
 * the employee the way an absence does.
 */
export function summarizeAttendance(
  rows: AttendanceSummaryRow[],
  salaryType: "monthly" | "daily",
  holidayPolicy: HolidayPolicy = DEFAULT_HOLIDAY_POLICY
): AttendanceSummary {
  let daysPresent = 0;
  let daysPaidLeave = 0;
  let daysUnpaid = 0;
  let overtimeHours = 0;

  const holidayIsPaid = salaryType === "monthly" ? holidayPolicy.paidForMonthly : holidayPolicy.paidForDaily;

  for (const row of rows) {
    overtimeHours += row.overtime_hours;

    switch (row.status) {
      case "present":
        daysPresent += 1;
        break;
      case "half_day":
        daysPresent += 0.5;
        break;
      case "paid_leave":
        daysPaidLeave += 1;
        break;
      case "unpaid_leave":
      case "absent":
        daysUnpaid += 1;
        break;
      case "holiday":
        if (holidayIsPaid) {
          daysPaidLeave += 1;
        }
        // else: unpaid-but-not-absent — doesn't add to any bucket.
        break;
    }
  }

  return { daysPresent, daysPaidLeave, daysUnpaid, overtimeHours };
}
