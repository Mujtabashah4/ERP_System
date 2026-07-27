import fs from "node:fs";
import path from "node:path";
import { test as setup, expect, type Page } from "@playwright/test";
import {
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
  ADMIN_STORAGE_STATE,
  MODERATOR_EMAIL,
  MODERATOR_PASSWORD,
  MODERATOR_STORAGE_STATE,
  getServiceClient,
} from "./helpers";

// Runs once, in the "setup" project every other project depends on (see
// playwright.config.ts). Two jobs: (1) make sure a moderator test account
// exists so the RBAC tests are self-contained, (2) log in once per role and
// persist the session (Playwright's storageState pattern) so every other
// spec file reuses it instead of driving the login form per test.

setup("ensure the moderator test account exists", async () => {
  const supabase = getServiceClient();
  const { data, error } = await supabase.auth.admin.listUsers();
  if (error) throw error;

  const existing = data.users.find((u) => u.email === MODERATOR_EMAIL);
  if (!existing) {
    const { error: createError } = await supabase.auth.admin.createUser({
      email: MODERATOR_EMAIL,
      password: MODERATOR_PASSWORD,
      email_confirm: true,
      user_metadata: { full_name: "E2E Moderator", role: "moderator" },
    });
    if (createError) throw createError;
    return;
  }

  // Leftover account from a previous run — make sure its role/status didn't
  // drift (e.g. someone testing role changes against this same account),
  // since the RBAC-denial tests depend on it being an active moderator.
  const { error: updateError } = await supabase
    .from("profiles")
    .update({ role: "moderator", is_active: true })
    .eq("id", existing.id);
  if (updateError) throw updateError;
});

async function loginAndSaveState(page: Page, email: string, password: string, storagePath: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard/);

  fs.mkdirSync(path.dirname(storagePath), { recursive: true });
  await page.context().storageState({ path: storagePath });
}

setup("authenticate as super admin", async ({ page }) => {
  await loginAndSaveState(page, ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_STORAGE_STATE);
});

setup("authenticate as moderator", async ({ page }) => {
  await loginAndSaveState(page, MODERATOR_EMAIL, MODERATOR_PASSWORD, MODERATOR_STORAGE_STATE);
});
