"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";
import "./globals.css";

export default function GlobalError({
  error,
}: {
  error: Error & { digest?: string };
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="en">
      <body className="flex min-h-svh flex-col items-center justify-center gap-2 bg-background p-6 text-center">
        <h1 className="font-display text-4xl text-primary">Something went wrong</h1>
        <p className="text-muted-foreground">
          The error has been reported. Please try refreshing the page.
        </p>
      </body>
    </html>
  );
}
