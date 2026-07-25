import { z } from "zod";

export const createLedgerEntrySchema = z.object({
  entry_date: z.iso.date(),
  kind: z.enum(["expense", "income"]),
  category_id: z.uuid(),
  amount: z.coerce.number().positive("Amount must be greater than 0."),
  payment_method: z.enum(["cash", "bank", "jazzcash", "easypaisa", "cheque", "credit"]),
  party: z.string().trim().max(200).optional(),
  description: z.string().trim().max(500).optional(),
  reference_no: z.string().trim().max(100).optional(),
});

export const voidLedgerEntrySchema = z.object({
  id: z.uuid(),
  void_reason: z.string().trim().min(1, "A void reason is required."),
});

export const updateLedgerEntrySchema = createLedgerEntrySchema.extend({
  id: z.uuid(),
});
