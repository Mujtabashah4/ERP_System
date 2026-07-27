import type { ErrorEvent } from "@sentry/nextjs";

// Spec §3.3: `sendDefaultPii: false` (set in every sentry.*.config.ts) only
// stops Sentry's own auto-collection (IP, cookies, headers) — it does
// nothing about a CNIC or phone number that ends up in an error message,
// breadcrumb, or extra context because the app's own code put it there
// (e.g. a thrown validation error echoing the invalid input). Scrub by
// pattern across the whole serialized event rather than chasing every field
// Sentry might populate.
const CNIC_PATTERN = /\d{5}-\d{7}-\d/g;
const PHONE_PATTERN = /\b0\d{3}-?\d{7}\b/g;

function scrubText(text: string): string {
  return text.replace(CNIC_PATTERN, "[cnic-redacted]").replace(PHONE_PATTERN, "[phone-redacted]");
}

export function scrubPii(event: ErrorEvent): ErrorEvent {
  return JSON.parse(JSON.stringify(event), (_key, value) => (typeof value === "string" ? scrubText(value) : value));
}
