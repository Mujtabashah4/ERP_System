import * as Sentry from "@sentry/nextjs";
import { scrubPii } from "@/lib/sentry-scrub";

// Sentry DSNs are meant to be public (spec §2, §7.2 — error tracking is
// required, not optional). Init is a no-op with no DSN set, so local dev
// without Sentry configured just works.
Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  tracesSampleRate: 0.1,
  sendDefaultPii: false,
  beforeSend: scrubPii,
});

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
