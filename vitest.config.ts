import { defineConfig, configDefaults } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    include: ["tests/**/*.test.{ts,tsx}"],
    // tests/rls-matrix.test.ts drives a REAL local Supabase stack, so it
    // belongs to the integration run (vitest.integration.config.ts), which
    // CI executes in the `migrations` job after `supabase start`. Leaving it
    // here made `npm run test` fail on any machine without the stack up.
    exclude: [...configDefaults.exclude, "tests/rls-matrix.test.ts"],
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "."),
    },
  },
});
