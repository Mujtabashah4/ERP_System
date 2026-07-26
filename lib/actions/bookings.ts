"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { bookingSchema, paymentSchema, statusChangeSchema } from "@/lib/validators/booking";

export type BookingFormState = {
  error?: string;
  fieldErrors?: Record<string, string>;
};

function optionalStr(formData: FormData, key: string): string | undefined {
  const value = formData.get(key);
  return typeof value === "string" && value !== "" ? value : undefined;
}

function parseItems(formData: FormData): unknown[] {
  const raw = formData.get("items");
  if (typeof raw !== "string" || !raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function createBooking(
  _prevState: BookingFormState,
  formData: FormData
): Promise<BookingFormState> {
  await requirePermission("bookings.write");

  const parsed = bookingSchema.safeParse({
    customer_id: formData.get("customer_id"),
    subsidy_scheme: optionalStr(formData, "subsidy_scheme") ?? "none",
    subsidy_ref: optionalStr(formData, "subsidy_ref"),
    booking_date: formData.get("booking_date"),
    expected_delivery: optionalStr(formData, "expected_delivery"),
    advance_amount: optionalStr(formData, "advance_amount") ?? 0,
    notes: optionalStr(formData, "notes"),
    items: parseItems(formData),
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      fieldErrors[issue.path[0]?.toString() ?? "form"] = issue.message;
    }
    return { fieldErrors };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_booking", {
    p_customer_id: parsed.data.customer_id,
    p_subsidy_scheme: parsed.data.subsidy_scheme,
    p_booking_date: parsed.data.booking_date,
    p_advance_amount: parsed.data.advance_amount,
    p_items: parsed.data.items,
    ...(parsed.data.subsidy_ref ? { p_subsidy_ref: parsed.data.subsidy_ref } : {}),
    ...(parsed.data.expected_delivery ? { p_expected_delivery: parsed.data.expected_delivery } : {}),
    ...(parsed.data.notes ? { p_notes: parsed.data.notes } : {}),
  });

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/bookings");
  redirect(`/bookings/${data}`);
}

export type SimpleActionState = { error?: string; success?: boolean };

export async function recordPayment(
  _prevState: SimpleActionState,
  formData: FormData
): Promise<SimpleActionState> {
  await requirePermission("bookings.write");

  const parsed = paymentSchema.safeParse({
    booking_id: formData.get("booking_id"),
    amount: formData.get("amount"),
    method: optionalStr(formData, "method") ?? "cash",
    note: optionalStr(formData, "note"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid payment." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("record_booking_payment", {
    p_booking_id: parsed.data.booking_id,
    p_amount: parsed.data.amount,
    p_method: parsed.data.method,
    ...(parsed.data.note ? { p_note: parsed.data.note } : {}),
  });

  if (error) {
    return { error: error.message };
  }

  revalidatePath(`/bookings/${parsed.data.booking_id}`);
  return { success: true };
}

export async function changeBookingStatus(
  _prevState: SimpleActionState,
  formData: FormData
): Promise<SimpleActionState> {
  await requirePermission("bookings.write");

  const parsed = statusChangeSchema.safeParse({
    booking_id: formData.get("booking_id"),
    new_status: formData.get("new_status"),
    note: optionalStr(formData, "note"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid status change." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("update_booking_status", {
    p_booking_id: parsed.data.booking_id,
    p_new_status: parsed.data.new_status,
    ...(parsed.data.note ? { p_note: parsed.data.note } : {}),
  });

  if (error) {
    return { error: error.message };
  }

  revalidatePath(`/bookings/${parsed.data.booking_id}`);
  revalidatePath("/bookings");
  return { success: true };
}
