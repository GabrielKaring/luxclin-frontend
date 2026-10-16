import type { Breadcrumb, Event, init } from "@sentry/nextjs";

type Options = Parameters<typeof init>[0];

const REMOVED_KEYS = new Set([
  "token",
  "search",
  "cookie",
  "cookies",
  "authorization",
  "access_token",
  "refresh_token",
  "session_retry",
  "query_string",
  "http.query",
  "http.fragment",
]);

const URL_KEY = /(url|path|^from$|^to$)/i;

const ID_SEGMENT =
  /\/(?:\d+|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?=\/|$)/gi;

const SENSITIVE_PARAM = /([?&](?:token|search)=)[^&#\s"']*/gi;

const MAX_DEPTH = 6;

export function scrubUrl(url: string): string {
  const [withoutQuery] = url.split(/[?#]/, 1);
  return withoutQuery.replace(ID_SEGMENT, "/:id");
}

function scrubText(text: string): string {
  return text.replace(SENSITIVE_PARAM, "$1[Filtered]");
}

function scrubValue(key: string, value: unknown, depth: number): unknown {
  if (typeof value === "string") {
    return URL_KEY.test(key) ? scrubUrl(value) : scrubText(value);
  }
  if (depth >= MAX_DEPTH || value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => scrubValue(key, item, depth + 1));
  }
  return scrubRecord(value as Record<string, unknown>, depth + 1);
}

function scrubRecord<T extends Record<string, unknown>>(record: T, depth = 0): T {
  const scrubbed: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(record)) {
    if (REMOVED_KEYS.has(key.toLowerCase())) continue;
    scrubbed[key] = scrubValue(key, value, depth);
  }
  return scrubbed as T;
}

export function scrubBreadcrumb(breadcrumb: Breadcrumb): Breadcrumb {
  return {
    ...breadcrumb,
    message: breadcrumb.message === undefined ? undefined : scrubText(breadcrumb.message),
    data: breadcrumb.data === undefined ? undefined : scrubRecord(breadcrumb.data),
  };
}

export function scrubEvent<T extends Event>(event: T): T {
  const { request } = event;

  const scrubbed: T = {
    ...event,
    user: undefined,
    request: undefined,
    message: event.message === undefined ? undefined : scrubText(event.message),
    transaction: event.transaction === undefined ? undefined : scrubUrl(event.transaction),
    contexts: event.contexts === undefined ? undefined : scrubRecord(event.contexts),
    extra: event.extra === undefined ? undefined : scrubRecord(event.extra),
    tags: event.tags === undefined ? undefined : scrubRecord(event.tags),
    breadcrumbs: event.breadcrumbs?.map(scrubBreadcrumb),
  } as T;

  if (event.exception?.values) {
    scrubbed.exception = {
      ...event.exception,
      values: event.exception.values.map((exception) => ({
        ...exception,
        value: exception.value === undefined ? undefined : scrubText(exception.value),
      })),
    };
  }

  if (request) {
    scrubbed.request = {
      method: request.method,
      url: request.url === undefined ? undefined : scrubUrl(request.url),
    };
  }

  return scrubbed;
}

export const sentryPrivacyOptions = {
  dataCollection: {
    userInfo: false,
    cookies: false,
    httpHeaders: false,
    httpBodies: [],
    urlQueryParams: false,
    stackFrameVariables: false,
  },
  beforeSend: scrubEvent,
  beforeBreadcrumb: scrubBreadcrumb,
} satisfies Pick<Options, "dataCollection" | "beforeSend" | "beforeBreadcrumb">;
