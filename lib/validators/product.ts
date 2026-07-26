import { z } from "zod";

export const SUBSIDY_SCHEMES = ["PCAP", "AFMP", "PMA"] as const;
export const PRODUCT_CATEGORIES = ["Seeders", "Tillage", "Crop Handling", "Post-Harvest"] as const;

export const productSchema = z.object({
  sku: z.string().trim().min(1, "SKU is required."),
  name: z.string().trim().min(1, "Name is required."),
  name_ur: z.string().trim().optional().or(z.literal("")),
  category: z.string().trim().min(1, "Category is required."),
  short_description: z.string().trim().optional().or(z.literal("")),
  description: z.string().trim().optional().or(z.literal("")),
  specs: z.record(z.string(), z.string()).default({}),
  price: z.coerce.number().min(0).optional(),
  show_price_public: z.boolean().default(false),
  subsidy_eligible: z.boolean().default(false),
  subsidy_schemes: z.array(z.enum(SUBSIDY_SCHEMES)).default([]),
  stock_qty: z.coerce.number().int().min(0).default(0),
  low_stock_threshold: z.coerce.number().int().min(0).default(1),
  status: z.enum(["active", "draft", "discontinued"]).default("active"),
});

export type ProductInput = z.infer<typeof productSchema>;
