import { z } from "zod";

// #####-#######-# — spec §5.2 "CNIC format `#####-#######-#`"
const CNIC_PATTERN = /^\d{5}-\d{7}-\d$/;

export const employeeSchema = z.object({
  emp_code: z.string().trim().min(1, "Employee code is required."),
  full_name: z.string().trim().min(1, "Full name is required."),
  father_name: z.string().trim().optional().or(z.literal("")),
  cnic: z
    .string()
    .trim()
    .regex(CNIC_PATTERN, "CNIC must be in the form 12345-1234567-1.")
    .optional()
    .or(z.literal("")),
  phone: z.string().trim().optional().or(z.literal("")),
  address: z.string().trim().optional().or(z.literal("")),
  designation: z.string().trim().min(1, "Designation is required."),
  department: z.string().trim().optional().or(z.literal("")),
  date_joined: z.string().min(1, "Date joined is required."),
  date_left: z.string().optional().or(z.literal("")),
  employment_status: z.enum(["active", "on_leave", "terminated", "resigned"]).default("active"),
  salary_type: z.enum(["monthly", "daily"]).default("monthly"),
  base_salary: z.coerce.number().min(0, "Base salary must be 0 or more."),
  standard_monthly_days: z.coerce.number().int().min(1).max(31).default(26),
  standard_daily_hours: z.coerce.number().min(1).max(24).default(8),
  overtime_multiplier: z.coerce.number().min(1).max(5).default(1.5),
  emergency_contact: z.string().trim().optional().or(z.literal("")),
  notes: z.string().trim().optional().or(z.literal("")),
});

export type EmployeeInput = z.infer<typeof employeeSchema>;

export const deactivateEmployeeSchema = z.object({
  id: z.uuid(),
  employment_status: z.enum(["terminated", "resigned"]),
  date_left: z.string().min(1, "Date left is required."),
});
