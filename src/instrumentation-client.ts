import * as Sentry from "@sentry/nextjs";
import { sentryBrowserOptions } from "@/shared/lib/sentry-browser";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN?.trim();

if (dsn) {
  Sentry.init({ dsn, ...sentryBrowserOptions });
}

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
