import { z } from "zod";

export const holidaySchema = z.object({
  date: z.string().min(1),
  name: z.string().trim().min(1),
});

export const orgSettingsSchema = z.object({
  org_name: z.string().trim().min(1, "Organization name is required."),
  org_phone: z.string().trim().optional().or(z.literal("")),
  org_address: z.string().trim().optional().or(z.literal("")),
  min_wage_floor: z.coerce.number().min(0),
  default_standard_days: z.coerce.number().int().min(1).max(31),
  default_overtime_multiplier: z.coerce.number().min(1).max(5),
  week_start: z.coerce.number().int().min(0).max(6),
  amount_typo_threshold: z.coerce.number().min(0),
  invoice_footer: z.string().trim().optional().or(z.literal("")),
  holidays: z.array(holidaySchema).default([]),
});

export type OrgSettingsInput = z.infer<typeof orgSettingsSchema>;
