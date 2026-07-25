import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { withSentryConfig } from "@sentry/nextjs";

const nextConfig: NextConfig = {
  /* config options here */
};

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

export default withSentryConfig(withNextIntl(nextConfig), {
  // Silent: source map upload is a no-op without SENTRY_AUTH_TOKEN /
  // SENTRY_ORG / SENTRY_PROJECT set (CI secrets, not committed) — this
  // just keeps local builds quiet rather than warning on every run.
  silent: true,
});
