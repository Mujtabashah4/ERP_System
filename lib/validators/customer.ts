import { z } from "zod";

export const CUSTOMER_TYPES = ["farmer", "dealer", "government", "other"] as const;

export const customerSchema = z.object({
  name: z.string().trim().min(1, "Name is required."),
  phone: z.string().trim().optional().or(z.literal("")),
  cnic: z.string().trim().optional().or(z.literal("")),
  city: z.string().trim().optional().or(z.literal("")),
  district: z.string().trim().optional().or(z.literal("")),
  address: z.string().trim().optional().or(z.literal("")),
  customer_type: z.enum(CUSTOMER_TYPES).default("farmer"),
  notes: z.string().trim().optional().or(z.literal("")),
});

export type CustomerInput = z.infer<typeof customerSchema>;
