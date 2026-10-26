import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Toaster } from "sonner";
import { navigateToExternal } from "@/shared/lib/navigation";
import { TanstackProvider } from "@/shared/providers/tanstack-provider";
import type { FetchCall } from "../../../../tests/support/fetch";
import { fakeResponse, mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { ClientExportAction } from "./ClientExportAction";

jest.mock("../../../shared/lib/navigation",() => ({ navigateToExternal: jest.fn() }));

type ChannelAuthorization = { auth: string } | null;

type Authorizer = (channel: { name: string }) => {
  authorize: (socketId: string, callback: (error: Error | null, data: ChannelAuthorization) => void) => void;
};

class MockEcho {
  static readonly instances: MockEcho[] = [];

  subscribed: string[] = [];
  left: string[] = [];
  authorizations: Promise<ChannelAuthorization>[] = [];
  private listeners = new Map<string, (payload: unknown) => void>();

  constructor(private readonly options: { authorizer: Authorizer }) {
    MockEcho.instances.push(this);
  }

  static current(): MockEcho | undefined {
    return MockEcho.instances.at(-1);
  }

  reset() {
    this.subscribed = [];
    this.left = [];
    this.authorizations = [];
    this.listeners.clear();
  }

  private(name: string) {
    this.subscribed.push(name);
    this.authorizations.push(
      new Promise((resolve) =>
        this.options.authorizer({ name: `private-${name}` }).authorize("socket-1", (_error, data) => resolve(data)),
      ),
    );
    const channel = {
      listen: (event: string, callback: (payload: unknown) => void) => {
        this.listeners.set(`${name}|${event}`, callback);
        return channel;
      },
    };
    return channel;
  }

  leave(name: string) {
    this.left.push(name);
    for (const key of [...this.listeners.keys()]) {
      if (key.startsWith(`${name}|`)) this.listeners.delete(key);
    }
  }

  emit(name: string, event: string, payload: unknown) {
    this.listeners.get(`${name}|${event}`)?.(payload);
  }
}

jest.mock("laravel-echo", () => ({ __esModule: true, default: MockEcho }));
jest.mock("pusher-js", () => ({ __esModule: true, default: jest.fn() }));

const LATEST_PATH = "/api/proxy/api/v1/clients/exports/latest";
const REQUEST_PATH = "/api/proxy/api/v1/clients/export";
const EXPORT_PATH = "/api/proxy/api/v1/clients/exports/e1";

const THROTTLE_MESSAGE = "Muitas exportações seguidas. Tente de novo em alguns minutos.";

const accepted = { data: { id: "e1", status: "pending" } };

function exportBody(status: string, downloadUrl: string | null = null) {
  return {
    data: {
      id: "e1",
      status,
      row_count: status === "ready" ? 3 : null,
      created_at: "2026-10-26T12:00:00Z",
      expires_at: "2026-10-27T12:00:00Z",
      download_url: downloadUrl,
    },
  };
}

function lookups(calls: FetchCall[]) {
  return calls.filter((call) => call.method === "GET" && call.url.endsWith(EXPORT_PATH)).length;
}

function posts(calls: FetchCall[]) {
  return calls.filter((call) => call.method === "POST" && call.url.endsWith(REQUEST_PATH)).length;
}

function renderAction() {
  return renderWithProviders(
    <>
      <Toaster />
      <ClientExportAction />
    </>,
  );
}

async function advance(ms: number) {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
}

beforeAll(() => {
  Element.prototype.setPointerCapture ??= () => {};
});

beforeEach(() => jest.mocked(navigateToExternal).mockReset());

afterEach(() => jest.useRealTimers());

describe("ClientExportAction pedindo a exportação", () => {
  it("prepara com o botão desabilitado, consulta o pedido a cada 15s, baixa ao ficar pronto e para de consultar", async () => {
    jest.useFakeTimers({ advanceTimers: true });
    let status = "pending";
    const calls = mockFetch([
      { path: LATEST_PATH, status: 204 },
      { method: "POST", path: REQUEST_PATH, status: 202, body: accepted },
      {
        path: EXPORT_PATH,
        body: () => exportBody(status, status === "ready" ? "https://r2.example/primeiro.csv" : null),
      },
    ]);
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    renderAction();

    await user.click(await screen.findByRole("button", { name: "Exportar pacientes" }));

    expect(await screen.findByRole("button", { name: "Preparando exportação..." })).toBeDisabled();
    await waitFor(() => expect(lookups(calls)).toBe(1));

    await advance(13_000);
    expect(lookups(calls)).toBe(1);

    await advance(3_000);
    expect(lookups(calls)).toBe(2);
    expect(navigateToExternal).not.toHaveBeenCalled();

    status = "ready";
    await advance(15_000);

    expect(await screen.findByText("Exportação pronta")).toBeInTheDocument();
    expect(navigateToExternal).toHaveBeenCalledWith("https://r2.example/primeiro.csv");
    expect(screen.getByRole("button", { name: "Exportar pacientes" })).toBeEnabled();

    const lookupsWhenReady = lookups(calls);
    await advance(45_000);
    expect(lookups(calls)).toBe(lookupsWhenReady);
  });

  it("Baixar no aviso de pronta consulta o pedido de novo e abre o link novo", async () => {
    let downloadUrl = "https://r2.example/primeiro.csv";
    const calls = mockFetch([
      { path: LATEST_PATH, status: 204 },
      { method: "POST", path: REQUEST_PATH, status: 202, body: accepted },
      { path: EXPORT_PATH, body: () => exportBody("ready", downloadUrl) },
    ]);
    renderAction();

    await userEvent.click(await screen.findByRole("button", { name: "Exportar pacientes" }));
    await screen.findByText("Exportação pronta");
    const lookupsBefore = lookups(calls);
    downloadUrl = "https://r2.example/renovado.csv";

    await userEvent.click(screen.getByRole("button", { name: "Baixar" }));

    await waitFor(() => expect(navigateToExternal).toHaveBeenLastCalledWith("https://r2.example/renovado.csv"));
    expect(lookups(calls)).toBe(lookupsBefore + 1);
  });

  it("na falha avisa com Tentar de novo, que faz um novo pedido, e o botão volta ao normal", async () => {
    const calls = mockFetch([
      { path: LATEST_PATH, status: 204 },
      { method: "POST", path: REQUEST_PATH, status: 202, body: accepted },
      { path: EXPORT_PATH, body: exportBody("failed") },
    ]);
    renderAction();

    await userEvent.click(await screen.findByRole("button", { name: "Exportar pacientes" }));

    expect(await screen.findByText("Não foi possível exportar os pacientes")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Exportar pacientes" })).toBeEnabled();
    expect(navigateToExternal).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));

    await waitFor(() => expect(posts(calls)).toBe(2));
  });

  it("com 429 mostra a mensagem do backend e não entra em preparo", async () => {
    const calls = mockFetch([
      { path: LATEST_PATH, status: 204 },
      {
        method: "POST",
        path: REQUEST_PATH,
        status: 429,
        headers: { "Retry-After": "40" },
        body: { error: true, code: "TOO_MANY_REQUESTS", message: THROTTLE_MESSAGE },
      },
    ]);
    renderAction();

    await userEvent.click(await screen.findByRole("button", { name: "Exportar pacientes" }));

    expect(await screen.findByText(THROTTLE_MESSAGE)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Exportar pacientes" })).toBeEnabled();
    expect(lookups(calls)).toBe(0);
  });

  it.each([
    [403, { error: true, code: "FORBIDDEN", message: "Acesso negado." }],
    [500, { error: true, code: "SERVER_ERROR", message: "Erro interno." }],
  ])("com %i mostra um aviso de erro e não entra em preparo", async (status, body) => {
    const calls = mockFetch([
      { path: LATEST_PATH, status: 204 },
      { method: "POST", path: REQUEST_PATH, status, body },
    ]);
    renderAction();

    await userEvent.click(await screen.findByRole("button", { name: "Exportar pacientes" }));

    await waitFor(() => expect(document.querySelector('[data-sonner-toast][data-type="error"]')).not.toBeNull());
    expect(screen.getByRole("button", { name: "Exportar pacientes" })).toBeEnabled();
    expect(lookups(calls)).toBe(0);
  });
});

describe("ClientExportAction ao abrir a tela", () => {
  it("com o último pedido em processamento restaura o preparo e segue consultando a cada 15s", async () => {
    jest.useFakeTimers({ advanceTimers: true });
    const calls = mockFetch([
      { path: LATEST_PATH, body: exportBody("processing") },
      { path: EXPORT_PATH, body: exportBody("processing") },
    ]);
    renderAction();

    expect(await screen.findByRole("button", { name: "Preparando exportação..." })).toBeDisabled();
    await waitFor(() => expect(lookups(calls)).toBe(1));

    await advance(16_000);

    expect(lookups(calls)).toBe(2);
    expect(posts(calls)).toBe(0);
  });

  it("com o último pedido pronto oferece Baixar exportação sem aviso nem download, baixa por link novo e some quando venceu", async () => {
    let current = exportBody("ready", "https://r2.example/renovado.csv");
    const calls = mockFetch([
      { path: LATEST_PATH, body: exportBody("ready", "https://r2.example/antigo.csv") },
      { path: EXPORT_PATH, body: () => current },
    ]);
    renderAction();

    const downloadButton = await screen.findByRole("button", { name: "Baixar exportação" });
    expect(screen.queryByText("Exportação pronta")).not.toBeInTheDocument();
    expect(navigateToExternal).not.toHaveBeenCalled();

    await userEvent.click(downloadButton);

    await waitFor(() => expect(navigateToExternal).toHaveBeenCalledWith("https://r2.example/renovado.csv"));
    expect(lookups(calls)).toBe(1);

    current = exportBody("expired");
    await userEvent.click(screen.getByRole("button", { name: "Baixar exportação" }));

    await waitFor(() => expect(screen.queryByRole("button", { name: "Baixar exportação" })).not.toBeInTheDocument());
    expect(navigateToExternal).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Exportar pacientes" })).toBeEnabled();
  });

  it.each([
    ["sem pedido (204)", { path: LATEST_PATH, status: 204 }],
    ["com o último pedido falho", { path: LATEST_PATH, body: exportBody("failed") }],
    ["com o último pedido vencido", { path: LATEST_PATH, body: exportBody("expired") }],
  ])("%s não mostra nada além de Exportar pacientes", async (_label, latestRoute) => {
    const calls = mockFetch([latestRoute, { path: EXPORT_PATH, body: exportBody("ready", "https://r2.example/x.csv") }]);
    renderAction();

    await waitFor(() => expect(calls.some((call) => call.url.endsWith(LATEST_PATH))).toBe(true));
    expect(await screen.findByRole("button", { name: "Exportar pacientes" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: "Baixar exportação" })).not.toBeInTheDocument();
    expect(document.querySelector("[data-sonner-toast]")).toBeNull();
    expect(lookups(calls)).toBe(0);
    expect(navigateToExternal).not.toHaveBeenCalled();
  });
});

describe("ClientExportAction acompanhando o pedido", () => {
  it("sair de Pacientes e voltar com o cache ainda fresco restaura o preparo e baixa quando o pedido fica pronto", async () => {
    let status = "pending";
    mockFetch([
      { path: LATEST_PATH, status: 204 },
      { method: "POST", path: REQUEST_PATH, status: 202, body: accepted },
      {
        path: EXPORT_PATH,
        body: () => exportBody(status, status === "ready" ? "https://r2.example/primeiro.csv" : null),
      },
    ]);
    const screenWith = (onPatients: boolean) => (
      <TanstackProvider>
        <Toaster />
        {onPatients && <ClientExportAction />}
      </TanstackProvider>
    );
    const { rerender } = render(screenWith(true));

    await userEvent.click(await screen.findByRole("button", { name: "Exportar pacientes" }));
    await screen.findByRole("button", { name: "Preparando exportação..." });

    rerender(screenWith(false));
    status = "ready";
    rerender(screenWith(true));

    expect(await screen.findByText("Exportação pronta")).toBeInTheDocument();
    expect(navigateToExternal).toHaveBeenCalledWith("https://r2.example/primeiro.csv");
  });

  it("baixa e avisa uma vez só mesmo quando o último pedido volta depois ainda em processamento", async () => {
    mockFetch([
      { path: LATEST_PATH, body: exportBody("processing") },
      { path: EXPORT_PATH, body: exportBody("ready", "https://r2.example/primeiro.csv") },
    ]);
    const { client } = renderAction();
    await screen.findByText("Exportação pronta");

    await act(async () => {
      await client.refetchQueries({ queryKey: ["client-exports", "latest"] });
    });
    await waitFor(() => expect(screen.queryByRole("button", { name: "Preparando exportação..." })).not.toBeInTheDocument());

    expect(navigateToExternal).toHaveBeenCalledTimes(1);
    expect(screen.getAllByText("Exportação pronta")).toHaveLength(1);
  });

  it.each([404, 403])("com %i na consulta do pedido encerra o preparo, para de consultar e avisa a falha", async (status) => {
    jest.useFakeTimers({ advanceTimers: true });
    const calls = mockFetch([
      { path: LATEST_PATH, status: 204 },
      { method: "POST", path: REQUEST_PATH, status: 202, body: accepted },
      { path: EXPORT_PATH, status, body: { error: true, code: status === 404 ? "NOT_FOUND" : "FORBIDDEN" } },
    ]);
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    renderAction();

    await user.click(await screen.findByRole("button", { name: "Exportar pacientes" }));

    expect(await screen.findByText("Não foi possível exportar os pacientes")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tentar de novo" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Exportar pacientes" })).toBeEnabled();

    const lookupsAfterFailure = lookups(calls);
    await advance(45_000);
    expect(lookups(calls)).toBe(lookupsAfterFailure);
  });

  it("com 500 na consulta do pedido segue preparando sem aviso e consulta de novo", async () => {
    jest.useFakeTimers({ advanceTimers: true });
    const calls = mockFetch([
      { path: LATEST_PATH, status: 204 },
      { method: "POST", path: REQUEST_PATH, status: 202, body: accepted },
      { path: EXPORT_PATH, status: 500, body: { error: true, code: "SERVER_ERROR" } },
    ]);
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    renderAction();

    await user.click(await screen.findByRole("button", { name: "Exportar pacientes" }));
    await waitFor(() => expect(lookups(calls)).toBe(1));

    await advance(16_000);

    expect(lookups(calls)).toBe(2);
    expect(screen.getByRole("button", { name: "Preparando exportação..." })).toBeDisabled();
    expect(document.querySelector("[data-sonner-toast]")).toBeNull();
  });
});

describe("ClientExportAction com o aviso em tempo real", () => {
  const ME_PATH = "/api/proxy/api/v1/me";
  const AUTH_PATH = "/api/proxy/api/v1/broadcasting/auth";
  const FINISHED_EVENT = ".clients.export.finished";

  function routes(exportStatus: () => string) {
    return [
      { path: ME_PATH, body: { data: { id: "u1", name: "Ana" } } },
      { path: LATEST_PATH, status: 204 },
      { method: "POST", path: REQUEST_PATH, status: 202, body: accepted },
      {
        path: EXPORT_PATH,
        body: () => exportBody(exportStatus(), exportStatus() === "ready" ? "https://r2.example/pelo-evento.csv" : null),
      },
    ];
  }

  function authorizeOnlyOwnChannel() {
    const answered = globalThis.fetch;
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (!String(input).endsWith(AUTH_PATH)) return answered(input, init);
      const { socket_id, channel_name } = JSON.parse(String(init?.body)) as Record<string, string>;
      const own = init?.method === "POST" && socket_id === "socket-1" && channel_name === "private-users.u1";
      return own ? fakeResponse(200, { auth: "app-key:assinatura" }) : fakeResponse(403, { code: "FORBIDDEN" });
    }) as typeof fetch;
  }

  async function subscribedEcho() {
    await waitFor(() => expect(MockEcho.current()?.subscribed).toEqual(["users.u1"]));
    return MockEcho.current() as MockEcho;
  }

  async function requestAndWaitPreparing(calls: FetchCall[]) {
    await userEvent.click(await screen.findByRole("button", { name: "Exportar pacientes" }));
    await screen.findByRole("button", { name: "Preparando exportação..." });
    await waitFor(() => expect(lookups(calls)).toBe(1));
  }

  beforeEach(() => {
    process.env.NEXT_PUBLIC_REVERB_KEY = "app-key";
    process.env.NEXT_PUBLIC_REVERB_HOST = "ws.example";
    MockEcho.instances.forEach((echo) => echo.reset());
  });

  afterEach(() => {
    delete process.env.NEXT_PUBLIC_REVERB_KEY;
    delete process.env.NEXT_PUBLIC_REVERB_HOST;
  });

  it("assina só o canal do próprio usuário, autorizado pelo proxy com socket_id e channel_name", async () => {
    mockFetch(routes(() => "pending"));
    authorizeOnlyOwnChannel();
    renderAction();

    const echo = await subscribedEcho();

    await expect(echo.authorizations[0]).resolves.toEqual({ auth: "app-key:assinatura" });
  });

  it("com o pedido corrente pronto pelo evento baixa uma vez e avisa Exportação pronta", async () => {
    let status = "pending";
    const calls = mockFetch(routes(() => status));
    renderAction();
    await requestAndWaitPreparing(calls);
    const echo = await subscribedEcho();

    status = "ready";
    act(() => echo.emit("users.u1", FINISHED_EVENT, { id: "e1", status: "ready" }));

    expect(await screen.findByText("Exportação pronta")).toBeInTheDocument();
    expect(navigateToExternal).toHaveBeenCalledTimes(1);
    expect(navigateToExternal).toHaveBeenCalledWith("https://r2.example/pelo-evento.csv");
    expect(screen.getByRole("button", { name: "Exportar pacientes" })).toBeEnabled();
  });

  it("com o pedido corrente falho pelo evento avisa a falha com Tentar de novo", async () => {
    let status = "pending";
    const calls = mockFetch(routes(() => status));
    renderAction();
    await requestAndWaitPreparing(calls);
    const echo = await subscribedEcho();

    status = "failed";
    act(() => echo.emit("users.u1", FINISHED_EVENT, { id: "e1", status: "failed" }));

    expect(await screen.findByText("Não foi possível exportar os pacientes")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tentar de novo" })).toBeInTheDocument();
    expect(navigateToExternal).not.toHaveBeenCalled();
  });

  it("ignora o evento de outro pedido e segue preparando", async () => {
    let status = "pending";
    const calls = mockFetch(routes(() => status));
    renderAction();
    await requestAndWaitPreparing(calls);
    const echo = await subscribedEcho();

    status = "ready";
    act(() => echo.emit("users.u1", FINISHED_EVENT, { id: "e2", status: "ready" }));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });

    expect(lookups(calls)).toBe(1);
    expect(navigateToExternal).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Preparando exportação..." })).toBeDisabled();
  });

  it("deixa o canal ao sair da tela", async () => {
    mockFetch(routes(() => "pending"));
    const { unmount } = renderAction();
    const echo = await subscribedEcho();

    unmount();

    expect(echo.left).toEqual(["users.u1"]);
  });

  it.each([
    ["sem a chave", "NEXT_PUBLIC_REVERB_KEY"],
    ["sem o host", "NEXT_PUBLIC_REVERB_HOST"],
  ])("%s não conecta e a consulta a cada 15s continua", async (_label, missing) => {
    delete process.env[missing];
    jest.useFakeTimers({ advanceTimers: true });
    const instancesBefore = MockEcho.instances.length;
    const calls = mockFetch(routes(() => "pending"));
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    renderAction();

    await user.click(await screen.findByRole("button", { name: "Exportar pacientes" }));
    await waitFor(() => expect(lookups(calls)).toBe(1));
    expect(calls.some((call) => call.url.endsWith(ME_PATH))).toBe(true);

    await advance(16_000);

    expect(lookups(calls)).toBe(2);
    expect(MockEcho.instances).toHaveLength(instancesBefore);
    expect(MockEcho.instances.flatMap((echo) => echo.subscribed)).toEqual([]);
  });
});
