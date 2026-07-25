import { z } from "zod";

export const ATTENDANCE_STATUSES = [
  "present",
  "absent",
  "half_day",
  "paid_leave",
  "unpaid_leave",
  "holiday",
] as const;

export const attendanceRowSchema = z.object({
  employee_id: z.uuid(),
  status: z.enum(ATTENDANCE_STATUSES),
  overtime_hours: z.coerce.number().min(0).max(12).default(0),
  note: z.string().trim().max(500).optional(),
});

export const saveAttendanceSchema = z.object({
  att_date: z.iso.date(),
  rows: z.array(attendanceRowSchema).min(1),
});

export type AttendanceRow = z.infer<typeof attendanceRowSchema>;
