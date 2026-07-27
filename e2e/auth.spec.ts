import { test, expect } from "@playwright/test";
import { ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_STORAGE_STATE, MODERATOR_STORAGE_STATE } from "./helpers";

// Spec §7.3 critical path: "login/RBAC redirects". Covers a successful
// login, a failed login, the unauthenticated -> /login redirect, the
// already-authenticated -> /dashboard redirect, and what actually happens
// when a lower-privilege role hits a page it can't use (see the "RBAC
// denial" describe block below for what that turned out to be).

test.describe("login", () => {
  // Override the project default (an authenticated admin session) — these
  // tests are specifically about the logged-out state.
  test.use({ storageState: { cookies: [], origins: [] } });

  test("an unauthenticated visitor is redirected to /login with a next param", async ({ page }) => {
    await page.goto("/payroll");
    await expect(page).toHaveURL(/\/login\?next=%2Fpayroll/);
  });

  test("wrong credentials show an inline error and stay on /login", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill(ADMIN_EMAIL);
    await page.getByLabel("Password").fill("not-the-right-password");
    await page.getByRole("button", { name: "Sign in" }).click();

    await expect(page.getByText("Incorrect email or password.")).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
  });

  test("correct credentials log the super admin in and land on the dashboard", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill(ADMIN_EMAIL);
    await page.getByLabel("Password").fill(ADMIN_PASSWORD);
    await page.getByRole("button", { name: "Sign in" }).click();

    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  });
});

test.describe("already authenticated", () => {
  test.use({ storageState: ADMIN_STORAGE_STATE });

  test("visiting /login redirects straight back to the dashboard", async ({ page }) => {
    await page.goto("/login");
    await expect(page).toHaveURL(/\/dashboard/);
  });
});

test.describe("RBAC", () => {
  test.use({ storageState: MODERATOR_STORAGE_STATE });

  test("moderator's nav hides pages it has no permission for", async ({ page }) => {
    await page.goto("/dashboard");
    // exact: true — the dashboard also has a "Mark Attendance" quick-action
    // link, a substring match away from colliding with the sidebar's own
    // "Attendance" link.
    await expect(page.getByRole("link", { name: "Attendance", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Payroll", exact: true })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Settings", exact: true })).toHaveCount(0);
  });

  test("moderator can reach a page it's permitted to use", async ({ page }) => {
    await page.goto("/attendance");
    await expect(page.getByRole("heading", { name: "Attendance" })).toBeVisible();
  });

  test("moderator hitting /payroll directly is denied, not shown payroll data", async ({ page }) => {
    // lib/auth.ts requirePermission() throws rather than redirecting for
    // Server Components/Actions, and there's no error.tsx anywhere under
    // app/(dashboard) to catch it, so this bubbles all the way up to
    // app/global-error.tsx instead of the redirect §7.3 "RBAC redirects"
    // implies. Functionally it does deny access (no payroll data ever
    // reaches the page) — it's just a crash page, not a redirect. See the
    // final report for the file:line and suggested fix.
    await page.goto("/payroll");
    await expect(page.getByRole("heading", { name: "Something went wrong" })).toBeVisible();
    await expect(page.getByText(/payroll.read/i)).toHaveCount(0); // no leaked permission internals
  });

  test("moderator hitting /settings directly is denied, not shown settings data", async ({ page }) => {
    await page.goto("/settings");
    await expect(page.getByRole("heading", { name: "Something went wrong" })).toBeVisible();
  });
});
