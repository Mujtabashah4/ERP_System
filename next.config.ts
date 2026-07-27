import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { withSentryConfig } from "@sentry/nextjs";

const isDev = process.env.NODE_ENV === "development";
// Public URL, not a secret — safe to read directly into the CSP. Empty in
// environments where it isn't set yet (e.g. CI build without env wired up);
// the template literals below just omit the extra source in that case.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";

// spec §3.3 / §7.4 security checklist. Radix (shadcn/ui) positions
// popovers/dialogs/tooltips via inline `style` attributes, so style-src
// needs 'unsafe-inline'; connect-src/img-src need the Supabase origin since
// the browser talks to Supabase directly (auth, product images via <img
// unoptimized>) — not proxied through this app's own origin.
// upgrade-insecure-requests is production-only: the directive rewrites
// every http: request to https: regardless of how the current page loaded,
// which would break the plain-http local dev server if sent unconditionally.
//
// script-src needs 'unsafe-inline' too (found while wiring up Playwright:
// without it, every `self.__next_f.push(...)` inline script the App Router
// uses to stream RSC/flight data to the client gets blocked by the browser,
// which means hydration silently never completes — no onClick, no dialogs,
// no useActionState forms, anywhere in the app, in prod *and* dev. `next
// build && next start` plus a plain curl showed the exact CSP violation).
// Per Next's own CSP guide (node_modules/next/dist/docs/01-app/02-guides/
// content-security-policy.md, "Without Nonces" section), 'unsafe-inline' is
// the documented option for apps that don't need per-request nonces; the
// stricter alternative is a proxy.ts-generated nonce, but that forces every
// route to render dynamically (no ISR), which would undo the `revalidate =
// 300` on app/p/[id] — a bigger tradeoff than this file should decide alone.
//
// 'wasm-unsafe-eval' + connect-src 'data:' (also found via Playwright): every
// @react-pdf/renderer document (booking invoice, payroll/attendance/etc.
// report exports, QR sticker sheets) compiles a WebAssembly module for font
// layout, loaded from a `data:` URI. Without 'wasm-unsafe-eval' Chrome
// refuses `WebAssembly.instantiate()` even though it isn't `eval`/`Function`
// (that's the whole point of the narrower directive — see the CSP guide's
// "Common CSP Violations" section); without `data:` in connect-src the fetch
// for the wasm bytes itself is blocked first. Net effect before this fix:
// every PDF download button in the app silently did nothing in production.
const cspDirectives = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' blob: data:${supabaseUrl ? ` ${supabaseUrl}` : ""}`,
  "font-src 'self'",
  `connect-src 'self' data: https://*.sentry.io${supabaseUrl ? ` ${supabaseUrl}` : ""}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
];

const nextConfig: NextConfig = {
  // "localhost" resolves to ::1 in this dev environment while the dev
  // server only binds IPv4, so local testing uses 127.0.0.1 — without this,
  // Next.js's dev-only origin check silently blocks HMR and can interfere
  // with Server Action requests from that origin.
  allowedDevOrigins: ["127.0.0.1"],
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: cspDirectives.join("; ") },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
          { key: "X-Content-Type-Options", value: "nosniff" },
        ],
      },
    ];
  },
};

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

export default withSentryConfig(withNextIntl(nextConfig), {
  // Silent: source map upload is a no-op without SENTRY_AUTH_TOKEN /
  // SENTRY_ORG / SENTRY_PROJECT set (CI secrets, not committed) — this
  // just keeps local builds quiet rather than warning on every run.
  silent: true,
});
