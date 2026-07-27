import fs from "node:fs";
import path from "node:path";
import { defineConfig, devices } from "@playwright/test";
import { ADMIN_STORAGE_STATE } from "./e2e/helpers";

// Local dev keeps Supabase keys in .env.local (gitignored, loaded automatically
// by `next dev`); this config file and the test/setup files run as plain
// Node, so they need it loaded explicitly too. CI sets the same variables as
// job env vars instead (see .github/workflows/ci.yml), so only load the file
// when it's actually there — same reasoning as scripts/seed-admin.mjs's
// `node --env-file=.env.local`.
const envLocalPath = path.resolve(__dirname, ".env.local");
if (fs.existsSync(envLocalPath)) {
  process.loadEnvFile(envLocalPath);
}

const baseURL = process.env.NEXT_PUBLIC_APP_URL ?? "http://127.0.0.1:3000";

export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  expect: { timeout: 10_000 },
  // This is an internal admin tool exercising a shared local dev database
  // (attendance/payroll math is scoped per calendar month, not per test) —
  // running specs in parallel risks two files racing on the same period.
  // Keeping it serial trades a bit of wall-clock time for zero flakiness.
  fullyParallel: false,
  workers: 1,
  globalTimeout: 15 * 60 * 1000,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : [["list"]],

  use: {
    baseURL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },

  projects: [
    {
      // Logs in once per role and saves the session (Playwright's
      // storageState pattern) so the other projects/spec files reuse it
      // instead of driving the login form in every single test. Deliberately
      // has no storageState of its own — it's the thing creating those files.
      name: "setup",
      testMatch: /global\.setup\.ts/,
    },
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], storageState: ADMIN_STORAGE_STATE },
      dependencies: ["setup"],
    },
  ],

  // Internal admin tool, not a public site — Chromium-only keeps CI fast;
  // no need for the Firefox/WebKit matrix a customer-facing product would want.
  //
  // Deliberately `build && start`, not `dev`: both work equally well once
  // next.config.ts's CSP is fixed (see that file — it was blocking Next's
  // own inline hydration scripts and any @react-pdf/renderer download,
  // dev and prod alike, so this was never actually a dev-vs-prod issue).
  // The reason to still prefer a production build here is narrower: Next's
  // dev-mode error overlay deliberately renders the raw error message/stack
  // for a Server Component crash (e.g. "Missing permission: payroll.read"),
  // while app/global-error.tsx's production fallback shows only "Something
  // went wrong" — and auth.spec.ts's RBAC test asserts on exactly that
  // "no leaked permission internals" behavior, which is a claim about what
  // real (production) users see, not what a developer sees in dev mode.
  webServer: {
    command: "npm run build && npm run start",
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 5 * 60 * 1000,
    stdout: "pipe",
    stderr: "pipe",
  },
});
