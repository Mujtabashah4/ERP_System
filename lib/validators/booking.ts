import { z } from "zod";

export const SUBSIDY_SCHEMES = ["PCAP", "AFMP", "PMA", "none"] as const;
export const BOOKING_STATUSES = [
  "inquiry",
  "confirmed",
  "advance_received",
  "in_production",
  "ready",
  "delivered",
  "completed",
  "cancelled",
] as const;

export const bookingItemSchema = z.object({
  product_id: z.uuid(),
  quantity: z.coerce.number().int().min(1),
  unit_price: z.coerce.number().min(0),
});

export const bookingSchema = z.object({
  customer_id: z.uuid("Pick or create a customer."),
  subsidy_scheme: z.enum(SUBSIDY_SCHEMES).default("none"),
  subsidy_ref: z.string().trim().optional().or(z.literal("")),
  booking_date: z.string().min(1),
  expected_delivery: z.string().optional().or(z.literal("")),
  advance_amount: z.coerce.number().min(0).default(0),
  notes: z.string().trim().optional().or(z.literal("")),
  items: z.array(bookingItemSchema).min(1, "Add at least one product line."),
});

export type BookingInput = z.infer<typeof bookingSchema>;

export const paymentSchema = z.object({
  booking_id: z.uuid(),
  amount: z.coerce.number().positive("Amount must be greater than 0."),
  method: z.enum(["cash", "bank", "jazzcash", "easypaisa", "cheque"]).default("cash"),
  note: z.string().trim().optional().or(z.literal("")),
});

export const statusChangeSchema = z.object({
  booking_id: z.uuid(),
  new_status: z.enum(BOOKING_STATUSES),
  note: z.string().trim().optional().or(z.literal("")),
});
