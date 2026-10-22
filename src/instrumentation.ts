import * as Sentry from "@sentry/nextjs";
import { sentryPrivacyOptions } from "@/shared/lib/sentry-scrub";

function initSentry(): void {
  const dsn = process.env.SENTRY_DSN?.trim();
  if (!dsn) {
    return;
  }
  Sentry.init({ dsn, ...sentryPrivacyOptions });
}

export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { exitWithoutApiUrl } = await import("./instrumentation-node");
    exitWithoutApiUrl();
    initSentry();
  }
  if (process.env.NEXT_RUNTIME === "edge") {
    initSentry();
  }
}

export const onRequestError = Sentry.captureRequestError;
