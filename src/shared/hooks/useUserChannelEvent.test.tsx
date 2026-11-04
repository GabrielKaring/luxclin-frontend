import { act, render, waitFor } from "@testing-library/react";
import { mockFetch } from "../../../tests/support/fetch";
import { MockEcho, disableRealtime, enableRealtime } from "../../../tests/support/realtime";
import { createTestQueryClient, queryWrapper } from "../../../tests/support/render";
import { useUserChannelEvent } from "./useUserChannelEvent";

jest.mock("laravel-echo", () => ({
  __esModule: true,
  default: jest.requireActual("../../../tests/support/realtime").MockEcho,
}));
jest.mock("pusher-js", () => ({ __esModule: true, default: jest.fn() }));

const EXPORT_EVENT = ".clients.export.finished";
const IMPORT_EVENT = ".clients.import.updated";

function Listener({ event, onEvent }: Readonly<{ event: string; onEvent: (payload: unknown) => void }>) {
  useUserChannelEvent(event, onEvent);
  return null;
}

function Screen({ exporting, onExport, onImport }: Readonly<{
  exporting: boolean;
  onExport: (payload: unknown) => void;
  onImport: (payload: unknown) => void;
}>) {
  return (
    <>
      {exporting && <Listener event={EXPORT_EVENT} onEvent={onExport} />}
      <Listener event={IMPORT_EVENT} onEvent={onImport} />
    </>
  );
}

beforeEach(() => {
  enableRealtime();
  mockFetch([{ path: "/api/proxy/api/v1/me", body: { data: { id: "u1", name: "Ana" } } }]);
});

afterEach(() => disableRealtime());

describe("useUserChannelEvent", () => {
  it("quem sai do canal do usuário para de ouvir o próprio evento e o outro evento do mesmo canal continua chegando", async () => {
    const onExport = jest.fn();
    const onImport = jest.fn();
    const { rerender } = render(<Screen exporting onExport={onExport} onImport={onImport} />, {
      wrapper: queryWrapper(createTestQueryClient()),
    });
    await waitFor(() => {
      const echo = MockEcho.current();
      expect(echo?.listening("users.u1", EXPORT_EVENT)).toBe(1);
      expect(echo?.listening("users.u1", IMPORT_EVENT)).toBe(1);
    });
    const echo = MockEcho.current() as MockEcho;

    rerender(<Screen exporting={false} onExport={onExport} onImport={onImport} />);
    act(() => {
      echo.emit("users.u1", EXPORT_EVENT, { id: "e1", status: "ready" });
      echo.emit("users.u1", IMPORT_EVENT, { id: "imp-1", status: "importing", processed: 1, total: 2 });
    });

    expect(onExport).not.toHaveBeenCalled();
    expect(onImport).toHaveBeenCalledWith({ id: "imp-1", status: "importing", processed: 1, total: 2 });
    expect(echo.left).toEqual([]);
  });

  it("o último ouvinte a sair deixa o canal do usuário", async () => {
    const { unmount } = render(<Listener event={IMPORT_EVENT} onEvent={jest.fn()} />, {
      wrapper: queryWrapper(createTestQueryClient()),
    });
    await waitFor(() => expect(MockEcho.current()?.listening("users.u1", IMPORT_EVENT)).toBe(1));
    const echo = MockEcho.current() as MockEcho;

    unmount();

    expect(echo.left).toEqual(["users.u1"]);
  });

  it("sair antes de a conexão abrir não deixa o canal nem conta ouvinte, e a próxima montagem recebe e deixa o canal ao sair", async () => {
    const client = createTestQueryClient();
    client.setQueryData(["me"], { data: { id: "u1", name: "Ana" } });
    const early = render(<Listener event={IMPORT_EVENT} onEvent={jest.fn()} />, { wrapper: queryWrapper(client) });
    early.unmount();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    const onImport = jest.fn();
    const { unmount } = render(<Listener event={IMPORT_EVENT} onEvent={onImport} />, { wrapper: queryWrapper(client) });
    await waitFor(() => expect(MockEcho.current()?.listening("users.u1", IMPORT_EVENT)).toBe(1));
    const echo = MockEcho.current() as MockEcho;
    expect(echo.left).toEqual([]);

    act(() => echo.emit("users.u1", IMPORT_EVENT, { id: "imp-1", status: "importing" }));
    expect(onImport).toHaveBeenCalledWith({ id: "imp-1", status: "importing" });

    unmount();

    expect(echo.left).toEqual(["users.u1"]);
  });
});
