// Creates the demo super admin for local development (spec Phase 0: "seed
// script — roles, permissions, categories, org_settings, demo super
// admin"). The first four are seeded by SQL migrations because they're real
// baseline data every environment needs; this one piece is dev-only, so it
// goes through the same supabase.auth.admin path production invites use
// (Settings → Users) rather than a raw auth.users SQL insert.
//
// Usage: node --env-file=.env.local scripts/seed-admin.mjs

import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceRoleKey) {
  console.error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set.");
  process.exit(1);
}

const DEMO_EMAIL = "dev@rkengineering.pk";
const DEMO_PASSWORD = "DevPassword123!";

const supabase = createClient(url, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const { data: existing } = await supabase.auth.admin.listUsers();
const already = existing?.users?.find((u) => u.email === DEMO_EMAIL);

if (already) {
  console.log(`Demo super admin already exists: ${DEMO_EMAIL}`);
  process.exit(0);
}

const { error } = await supabase.auth.admin.createUser({
  email: DEMO_EMAIL,
  password: DEMO_PASSWORD,
  email_confirm: true,
  user_metadata: { full_name: "Dev Super Admin", role: "super_admin" },
});

if (error) {
  console.error("Failed to create demo super admin:", error.message);
  process.exit(1);
}

console.log(`Demo super admin created: ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
console.log("Local dev only — change or remove before any shared/staging deploy.");
