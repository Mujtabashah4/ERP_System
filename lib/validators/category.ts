import { z } from "zod";

export const categorySchema = z.object({
  name: z.string().trim().min(1, "Name is required."),
  name_ur: z.string().trim().optional().or(z.literal("")),
  kind: z.enum(["expense", "income", "both"]),
  color: z.string().trim().min(1).default("#64748b"),
});

export type CategoryInput = z.infer<typeof categorySchema>;
