import { z } from "zod";

export const generateDraftsSchema = z.object({
  period_month: z.iso.date(),
});

export const markPaidSchema = z.object({
  salary_run_id: z.uuid(),
  payment_method: z.enum(["cash", "bank", "jazzcash", "easypaisa", "cheque"]),
  paid_date: z.iso.date(),
});

export const voidRunSchema = z.object({
  salary_run_id: z.uuid(),
  reason: z.string().trim().min(1, "A void reason is required."),
});

export const addAdjustmentSchema = z.object({
  salary_run_id: z.uuid(),
  kind: z.enum(["bonus", "deduction"]),
  label: z.string().trim().min(1, "Label is required."),
  amount: z.coerce.number().positive("Amount must be greater than 0."),
});
