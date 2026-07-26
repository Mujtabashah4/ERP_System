import { z } from "zod";

export const APP_ROLES = ["super_admin", "admin", "moderator"] as const;

export const inviteUserSchema = z.object({
  email: z.email("Enter a valid email."),
  full_name: z.string().trim().min(1, "Full name is required."),
  role: z.enum(APP_ROLES),
});

export type InviteUserInput = z.infer<typeof inviteUserSchema>;
