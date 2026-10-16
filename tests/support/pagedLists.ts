import { fakeResponse } from "./fetch";

export interface RecordedCall {
  method: string;
  url: URL;
  body: unknown;
}

export type OtherRoute = (call: RecordedCall) => Response | undefined;

export interface PagedList<T> {
  path: string;
  rows: T[];
  name: (row: T) => string;
  active: (row: T) => boolean;
  status?: () => number;
}

const PAGE_SIZES = new Set([10, 25, 50, 100]);
const SERVER_DEFAULT_PER_PAGE = 15;

function pageSearchingNameSubstring<T>(url: URL, list: PagedList<T>): Response {
  const status = list.status?.() ?? 200;
  if (status !== 200) return fakeResponse(status, { code: "TOO_MANY_REQUESTS" });
  const hasPerPage = url.searchParams.has("per_page");
  const perPage = hasPerPage ? Number(url.searchParams.get("per_page")) : SERVER_DEFAULT_PER_PAGE;
  if (hasPerPage && !PAGE_SIZES.has(perPage)) {
    return fakeResponse(422, { code: "VALIDATION_ERROR", details: { per_page: ["inválido"] } });
  }
  const page = Number(url.searchParams.get("page") ?? "1");
  const search = (url.searchParams.get("search") ?? "").toLowerCase();
  const onlyActive = url.searchParams.get("active") === "true";
  const filtered = list.rows
    .filter((row) => (onlyActive ? list.active(row) : true))
    .filter((row) => list.name(row).toLowerCase().includes(search));
  return fakeResponse(200, {
    data: filtered.slice((page - 1) * perPage, page * perPage),
    meta: {
      current_page: page,
      last_page: Math.max(1, Math.ceil(filtered.length / perPage)),
      per_page: perPage,
      total: filtered.length,
    },
  });
}

export interface ServedList {
  path: string;
  page: (url: URL) => Response;
}

export function pagedList<T>(list: PagedList<T>): ServedList {
  return { path: list.path, page: (url) => pageSearchingNameSubstring(url, list) };
}

export function servePagedLists(lists: ServedList[], other: OtherRoute = () => undefined) {
  const calls: RecordedCall[] = [];
  globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const call: RecordedCall = {
      method: (init?.method ?? "GET").toUpperCase(),
      url: new URL(String(input), "http://localhost"),
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
    };
    calls.push(call);
    const list = call.method === "GET" ? lists.find((served) => served.path === call.url.pathname) : undefined;
    if (list) return list.page(call.url);
    return other(call) ?? fakeResponse(404, { code: "NOT_FOUND", message: `sem dublê: ${call.method} ${call.url}` });
  }) as typeof fetch;
  return {
    calls,
    params: (path: string) =>
      calls.filter((call) => call.url.pathname === path).map((call) => Object.fromEntries(call.url.searchParams)),
  };
}
