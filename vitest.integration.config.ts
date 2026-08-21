import { defineConfig } from "vitest/config";
import path from "node:path";

// Integration run — the counterpart to vitest.config.ts (unit/jsdom).
//
// These specs make real HTTP calls against a locally running Supabase
// stack and assert on the actual RLS policies in supabase/migrations/*.sql,
// so they only pass where `supabase start` has been run: locally, or in
// CI's `migrations` job. `npm run test` deliberately skips them.
//
// No jsdom and no @vitejs/plugin-react here: tests/rls-matrix.test.ts
// already forces `// @vitest-environment node` and touches no components.
export default defineConfig({
  test: {
    environment: "node",
    globals: true,
    include: ["tests/rls-matrix.test.ts"],
    // A cold `supabase start` plus real round-trips is far slower than the
    // mocked unit suite; the 5s default trips on CI runners.
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "."),
    },
  },
});
