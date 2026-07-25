import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { withSentryConfig } from "@sentry/nextjs";

const nextConfig: NextConfig = {
  // "localhost" resolves to ::1 in this dev environment while the dev
  // server only binds IPv4, so local testing uses 127.0.0.1 — without this,
  // Next.js's dev-only origin check silently blocks HMR and can interfere
  // with Server Action requests from that origin.
  allowedDevOrigins: ["127.0.0.1"],
};

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

export default withSentryConfig(withNextIntl(nextConfig), {
  // Silent: source map upload is a no-op without SENTRY_AUTH_TOKEN /
  // SENTRY_ORG / SENTRY_PROJECT set (CI secrets, not committed) — this
  // just keeps local builds quiet rather than warning on every run.
  silent: true,
});
