import { z } from "zod";

export const issueLoanSchema = z.object({
  employee_id: z.uuid(),
  kind: z.enum(["advance", "loan"]).default("advance"),
  principal: z.coerce.number().positive("Principal must be greater than 0."),
  installment_amount: z.coerce.number().positive("Installment must be greater than 0."),
  start_period: z.iso.date(),
  reason: z.string().trim().max(500).optional(),
});

export const recordRepaymentSchema = z.object({
  loan_id: z.uuid(),
  amount: z.coerce.number().positive("Amount must be greater than 0."),
  method: z.enum(["cash", "bank"]),
});

export const updateLoanStatusSchema = z.object({
  loan_id: z.uuid(),
  status: z.enum(["active", "paused", "written_off"]),
});
