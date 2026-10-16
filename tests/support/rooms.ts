import { type OtherRoute, pagedList, servePagedLists } from "./pagedLists";

export type { RecordedCall } from "./pagedLists";

export interface FakeRoom {
  id: string;
  name: string;
  is_active: boolean;
}

const ROOMS_PATH = "/api/proxy/api/v1/rooms";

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

export function serveRooms(rooms: FakeRoom[], other: OtherRoute = () => undefined) {
  const server = servePagedLists(
    [
      pagedList({
        path: ROOMS_PATH,
        rows: rooms.map((room) => ({ ...room, capacity: 1, created_at: "2026-01-01T00:00:00Z" })),
        name: (room) => room.name,
        active: (room) => room.is_active,
      }),
    ],
    other,
  );
  return { calls: server.calls, roomParams: () => server.params(ROOMS_PATH) };
}
