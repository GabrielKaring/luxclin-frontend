import type { BrowserOptions, ErrorEvent, EventHint } from "@sentry/nextjs";
import { SessionExpiredError } from "@/shared/api/client";
import { accessRestriction, HttpLoadError, PayloadError } from "./http-error";
import { scrubEvent, sentryPrivacyOptions } from "./sentry-scrub";

function isClientStatusError(error: unknown): boolean {
  return error instanceof HttpLoadError && error.status >= 400 && error.status < 500;
}

function isAbort(error: unknown): boolean {
  return typeof error === "object" && error !== null && "name" in error && error.name === "AbortError";
}

function isExpectedError(error: unknown): boolean {
  return (
    isClientStatusError(error) ||
    error instanceof PayloadError ||
    accessRestriction(error) !== null ||
    error instanceof SessionExpiredError ||
    isAbort(error)
  );
}

export function browserBeforeSend(event: ErrorEvent, hint: EventHint): ErrorEvent | null {
  return isExpectedError(hint.originalException) ? null : scrubEvent(event);
}

export const sentryBrowserOptions = {
  ...sentryPrivacyOptions,
  beforeSend: browserBeforeSend,
  tunnel: "/monitoring",
  transportOptions: { fetchOptions: { credentials: "omit" } },
} satisfies Omit<BrowserOptions, "dsn">;
