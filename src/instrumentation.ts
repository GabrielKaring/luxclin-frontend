import * as Sentry from "@sentry/nextjs";
import { apiUrl } from "@/shared/lib/api-url";
import { sentryPrivacyOptions } from "@/shared/lib/sentry-scrub";

function initSentry(): void {
  const dsn = process.env.SENTRY_DSN?.trim();
  if (!dsn) {
    return;
  }
  Sentry.init({ dsn, ...sentryPrivacyOptions });
}

export function register(): void {
  if (process.env.NEXT_RUNTIME === "edge") {
    initSentry();
    return;
  }
  if (process.env.NEXT_RUNTIME !== "nodejs") {
    return;
  }
  try {
    apiUrl();
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
  initSentry();
}

export const onRequestError = Sentry.captureRequestError;
