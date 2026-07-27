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

  test("logging in from a next-param redirect lands back on the originally-requested page", async ({ page }) => {
    // lib/actions/auth.ts's login() previously always redirected to
    // /dashboard, ignoring proxy.ts's own ?next= param — this is the
    // round-trip that fix restores.
    await page.goto("/payroll");
    await expect(page).toHaveURL(/\/login\?next=%2Fpayroll/);

    await page.getByLabel("Email").fill(ADMIN_EMAIL);
    await page.getByLabel("Password").fill(ADMIN_PASSWORD);
    await page.getByRole("button", { name: "Sign in" }).click();

    await expect(page).toHaveURL(/\/payroll$/);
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

  test("moderator hitting /payroll directly is redirected, not shown payroll data", async ({ page }) => {
    // lib/auth.ts's requirePagePermission() redirects to /dashboard on
    // denial (unlike requirePermission(), meant for Server Actions/Route
    // Handlers, which correctly throws since those have no page to redirect
    // from). Payroll pages call the page-redirect variant, so this is a
    // clean bounce, not a crash.
    await page.goto("/payroll");
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByText(/payroll.read/i)).toHaveCount(0); // no leaked permission internals
  });

  test("moderator hitting /settings directly is redirected, not shown settings data", async ({ page }) => {
    await page.goto("/settings");
    await expect(page).toHaveURL(/\/dashboard/);
  });
});
