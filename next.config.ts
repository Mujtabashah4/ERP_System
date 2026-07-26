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
// needs 'unsafe-inline'; script-src stays locked to 'self' ('unsafe-eval'
// only in dev, for React's dev-mode stack-trace reconstruction — see
// Next's CSP guide). connect-src/img-src need the Supabase origin since the
// browser talks to Supabase directly (auth, product images via <img
// unoptimized>) — not proxied through this app's own origin.
// upgrade-insecure-requests is production-only: the directive rewrites
// every http: request to https: regardless of how the current page loaded,
// which would break the plain-http local dev server if sent unconditionally.
const cspDirectives = [
  "default-src 'self'",
  `script-src 'self'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' blob: data:${supabaseUrl ? ` ${supabaseUrl}` : ""}`,
  "font-src 'self'",
  `connect-src 'self' https://*.sentry.io${supabaseUrl ? ` ${supabaseUrl}` : ""}`,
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
