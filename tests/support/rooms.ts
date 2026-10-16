import { fakeResponse } from "./fetch";

export interface FakeRoom {
  id: string;
  name: string;
  is_active: boolean;
}

export interface RecordedCall {
  method: string;
  url: URL;
  body: unknown;
}

type OtherRoute = (call: RecordedCall) => Response | undefined;

const ROOMS_PATH = "/api/proxy/api/v1/rooms";
const PAGE_SIZES = new Set([10, 25, 50, 100]);
const SERVER_DEFAULT_PER_PAGE = 15;

export function roomId(n: number): string {
  return `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

export function numberedRooms(count: number, inactive: number[] = []): FakeRoom[] {
  return Array.from({ length: count }, (_, i) => ({
    id: roomId(i + 1),
    name: `Sala ${String(i + 1).padStart(2, "0")}`,
    is_active: !inactive.includes(i + 1),
  }));
}

function roomsPageSearchingNameSubstring(url: URL, rooms: FakeRoom[]): Response {
  const hasPerPage = url.searchParams.has("per_page");
  const perPage = hasPerPage ? Number(url.searchParams.get("per_page")) : SERVER_DEFAULT_PER_PAGE;
  if (hasPerPage && !PAGE_SIZES.has(perPage)) {
    return fakeResponse(422, { code: "VALIDATION_ERROR", details: { per_page: ["inválido"] } });
  }
  const page = Number(url.searchParams.get("page") ?? "1");
  const search = (url.searchParams.get("search") ?? "").toLowerCase();
  const active = url.searchParams.get("active");
  const filtered = rooms
    .filter((room) => (active === "true" ? room.is_active : true))
    .filter((room) => room.name.toLowerCase().includes(search));
  return fakeResponse(200, {
    data: filtered
      .slice((page - 1) * perPage, page * perPage)
      .map((room) => ({ ...room, capacity: 1, created_at: "2026-01-01T00:00:00Z" })),
    meta: {
      current_page: page,
      last_page: Math.max(1, Math.ceil(filtered.length / perPage)),
      per_page: perPage,
      total: filtered.length,
    },
  });
}

export function serveRooms(rooms: FakeRoom[], other: OtherRoute = () => undefined) {
  const calls: RecordedCall[] = [];
  globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const call: RecordedCall = {
      method: (init?.method ?? "GET").toUpperCase(),
      url: new URL(String(input), "http://localhost"),
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
    };
    calls.push(call);
    if (call.method === "GET" && call.url.pathname === ROOMS_PATH) return roomsPageSearchingNameSubstring(call.url, rooms);
    return other(call) ?? fakeResponse(404, { code: "NOT_FOUND", message: `sem dublê: ${call.method} ${call.url}` });
  }) as typeof fetch;
  return {
    calls,
    roomParams: () =>
      calls.filter((call) => call.url.pathname === ROOMS_PATH).map((call) => Object.fromEntries(call.url.searchParams)),
  };
}
