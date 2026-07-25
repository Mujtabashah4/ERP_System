"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { saveAttendanceSchema, type AttendanceRow } from "@/lib/validators/attendance";

export type SaveAttendanceState = { error?: string; savedAt?: number };

export async function saveAttendance(
  attDate: string,
  rows: AttendanceRow[]
): Promise<SaveAttendanceState> {
  const user = await requirePermission("attendance.write");

  const parsed = saveAttendanceSchema.safeParse({ att_date: attDate, rows });
  if (!parsed.success) {
    return { error: "Some rows are invalid — check overtime hours and status." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("attendance").upsert(
    parsed.data.rows.map((row) => ({
      employee_id: row.employee_id,
      att_date: parsed.data.att_date,
      status: row.status,
      overtime_hours: row.overtime_hours,
      note: row.note || null,
      marked_by: user.id,
    })),
    { onConflict: "employee_id,att_date" }
  );

  if (error) {
    // Finalized-month lock trigger (added with the Payroll migration)
    // raises here — surface it as-is, it's already a plain-language message.
    return { error: error.message };
  }

  revalidatePath("/attendance");
  return { savedAt: Date.now() };
}
