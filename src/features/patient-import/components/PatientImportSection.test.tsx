import { QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Toaster } from "sonner";
import { ClinicBillingProvider } from "@/shared/providers/clinic-billing-provider";
import type { ClinicAccess, ClinicAccessStatus } from "@/shared/types/billing";
import { mockFetch, type FakeRoute } from "../../../../tests/support/fetch";
import { MockEcho, disableRealtime, enableRealtime } from "../../../../tests/support/realtime";
import { createTestQueryClient } from "../../../../tests/support/render";
import {
  BILLING_OWNER,
  CANCELED_SUBSCRIPTION_BODY,
  CANCELED_SUBSCRIPTION_TOAST,
} from "../../../../tests/support/toastHook";
import type { ClientImport, ClientImportStatus } from "../lib/clientImport";
import { PatientImportSection } from "./PatientImportSection";

jest.mock("laravel-echo", () => ({
  __esModule: true,
  default: jest.requireActual("../../../../tests/support/realtime").MockEcho,
}));
jest.mock("pusher-js", () => ({ __esModule: true, default: jest.fn() }));

const LATEST_PATH = "/api/proxy/api/v1/clients/imports/latest";
const IMPORTS_PATH = "/api/proxy/api/v1/clients/imports";
const TEMPLATE_PATH = "/api/proxy/api/v1/clients/import/template";
const IMPORT_PATH = "/api/proxy/api/v1/clients/imports/imp-1";
const ME_PATH = "/api/proxy/api/v1/me";
const ME_ROUTE: FakeRoute = { path: ME_PATH, body: { data: { id: "u1", name: "Ana" } } };

const CSV = new File(["Nome completo;CPF\nAna;123"], "pacientes.csv", { type: "text/csv" });

function clientImport(
  status: ClientImportStatus,
  id = "imp-1",
  progress = { processed: 0, total: 2 },
): ClientImport {
  return {
    id,
    status,
    progress,
    columns: [],
    mapping: {},
    default_gender: null,
    totals: null,
    result: null,
    report_url: null,
    created_at: "2026-11-03T12:00:00Z",
    expires_at: "2026-11-04T12:00:00Z",
  };
}

function access(status: ClinicAccessStatus | null): ClinicAccess {
  return { status, trialEndsAt: null, deletionAt: null, currentPeriodEnd: null, graceEndsAt: null, blockedAt: null };
}

interface SentRequest {
  method: string;
  url: string;
  body: BodyInit | null | undefined;
}

function serve(routes: FakeRoute[], template?: () => Response) {
  mockFetch(routes);
  const answered = globalThis.fetch;
  const sent: SentRequest[] = [];
  globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = (init?.method ?? "GET").toUpperCase();
    sent.push({ method, url, body: init?.body });
    if (template && method === "GET" && url.endsWith(TEMPLATE_PATH)) return template();
    return answered(input, init);
  }) as typeof fetch;
  return sent;
}

const LATEST_KEY = ["client-imports", "latest"];

function renderSection(status: ClinicAccessStatus | null = "active", client = createTestQueryClient()) {
  render(
    <ClinicBillingProvider billing={BILLING_OWNER}>
      <QueryClientProvider client={client}>
        <Toaster />
        <PatientImportSection access={access(status)} />
      </QueryClientProvider>
    </ClinicBillingProvider>,
  );
}

function fileInput() {
  return document.querySelector<HTMLInputElement>('input[type="file"]')!;
}

async function pickAndSend() {
  const user = userEvent.setup();
  await waitFor(() => expect(fileInput()).toBeEnabled());
  await user.upload(fileInput(), CSV);
  await user.click(screen.getByRole("button", { name: "Enviar arquivo" }));
}

describe("PatientImportSection, sem pedido anterior", () => {
  it("mostra o passo a passo, o modelo para baixar e o campo de arquivo que aceita CSV", async () => {
    serve([{ path: LATEST_PATH, body: { data: null } }]);

    renderSection();

    expect(await screen.findByRole("button", { name: "Baixar modelo" })).toBeInTheDocument();
    expect(screen.getByText(/Envie o arquivo \.csv/)).toBeInTheDocument();
    expect(fileInput()).toHaveAttribute("accept", ".csv,text/csv");
    expect(screen.queryByRole("button", { name: "Enviar outro arquivo" })).not.toBeInTheDocument();
  });

  it("envia só o arquivo em multipart e passa a mostrar a situação do pedido aceito", async () => {
    const sent = serve([
      { path: LATEST_PATH, body: { data: null } },
      { method: "POST", path: IMPORTS_PATH, status: 202, body: { data: clientImport("analyzing") } },
      { path: IMPORT_PATH, body: { data: clientImport("analyzing") } },
      ME_ROUTE,
    ]);
    renderSection();

    await pickAndSend();

    expect(await screen.findByText("Analisando 0 de 2 linhas")).toBeInTheDocument();
    const posts = sent.filter((request) => request.method === "POST");
    expect(posts).toHaveLength(1);
    expect(posts[0].url).toMatch(/\/api\/proxy\/api\/v1\/clients\/imports$/);
    const form = posts[0].body as FormData;
    expect(form).toBeInstanceOf(FormData);
    expect([...form.keys()]).toEqual(["file"]);
    expect((form.get("file") as File).name).toBe("pacientes.csv");
    expect(screen.queryByRole("button", { name: "Enviar arquivo" })).not.toBeInTheDocument();
  });

  it.each([
    {
      caso: "422 do arquivo",
      status: 422,
      body: {
        error: true,
        code: "VALIDATION_ERROR",
        message: "Dados inválidos.",
        details: { file: ["Divida em arquivos de até 2.000 linhas."] },
      },
      headers: {} as Record<string, string>,
      message: "Divida em arquivos de até 2.000 linhas.",
    },
    {
      caso: "409 de outro pedido ativo",
      status: 409,
      body: {
        error: true,
        code: "RESOURCE_CONFLICT",
        message: "Já existe uma importação de pacientes em andamento nesta clínica. Aguarde terminar.",
      },
      headers: {} as Record<string, string>,
      message: "Já existe uma importação de pacientes em andamento nesta clínica. Aguarde terminar.",
    },
    {
      caso: "429 do limite de envios",
      status: 429,
      body: { error: true, code: "TOO_MANY_REQUESTS", message: "Too many." },
      headers: { "Retry-After": "30" },
      message: "Muitas requisições em pouco tempo. Aguarde 30 segundos antes de tentar de novo.",
    },
  ])("no $caso, mostra a mensagem junto do campo e mantém o envio na tela", async ({ status, body, headers, message }) => {
    serve([
      { path: LATEST_PATH, body: { data: null } },
      { method: "POST", path: IMPORTS_PATH, status, body, headers },
    ]);
    renderSection();

    await pickAndSend();

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Enviar arquivo" })).toBeInTheDocument();
    expect(screen.queryByText("Analisando o arquivo")).not.toBeInTheDocument();
  });

  it("no bloqueio de escrita da clínica, avisa por toast e não por mensagem no campo", async () => {
    serve([
      { path: LATEST_PATH, body: { data: null } },
      { method: "POST", path: IMPORTS_PATH, status: 403, body: CANCELED_SUBSCRIPTION_BODY },
    ]);
    renderSection();

    await pickAndSend();

    expect(await screen.findByText(CANCELED_SUBSCRIPTION_TOAST)).toBeInTheDocument();
    expect(screen.queryByText(CANCELED_SUBSCRIPTION_BODY.message)).not.toBeInTheDocument();
  });

  it("baixar modelo pede o modelo ao servidor e salva o arquivo com o nome do anexo", async () => {
    const saved: string[] = [];
    URL.createObjectURL = jest.fn(() => "blob:modelo");
    URL.revokeObjectURL = jest.fn();
    const click = jest.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      saved.push(this.download);
    });
    const sent = serve(
      [{ path: LATEST_PATH, body: { data: null } }],
      () =>
        ({
          status: 200,
          ok: true,
          headers: new Headers({
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition": 'attachment; filename="modelo-importacao-pacientes.csv"',
          }),
          blob: async () => new Blob(["Nome completo;CPF"], { type: "text/csv" }),
        }) as unknown as Response,
    );
    renderSection();

    const download = await screen.findByRole("button", { name: "Baixar modelo" });
    await waitFor(() => expect(download).toBeEnabled());
    await userEvent.setup().click(download);

    await waitFor(() => expect(saved).toEqual(["modelo-importacao-pacientes.csv"]));
    expect(sent.some((request) => request.method === "GET" && request.url.endsWith(TEMPLATE_PATH))).toBe(true);
    expect(URL.createObjectURL).toHaveBeenCalledWith(expect.any(Blob));
    click.mockRestore();
  });
});

describe("PatientImportSection, com pedido anterior", () => {
  it.each<[ClientImportStatus, string, boolean]>([
    ["analyzing", "Analisando 0 de 2 linhas", false],
    ["importing", "Importando 0 de 2 linhas", false],
    ["analyzed", "Prévia pronta para conferir", true],
    ["analysis_failed", "A análise do arquivo falhou. Confira a planilha e envie outro arquivo.", true],
    ["completed", "Importação concluída", true],
    ["import_failed", "A importação parou antes de terminar", true],
    ["expired", "Esta importação venceu. Envie o arquivo de novo para importar.", true],
  ])("em %s, mostra a situação e oferece enviar outro arquivo só fora da análise e da importação", async (status, label, offersAnother) => {
    serve([
      { path: LATEST_PATH, body: { data: clientImport(status) } },
      { path: IMPORT_PATH, body: { data: clientImport(status) } },
      ME_ROUTE,
    ]);

    renderSection();

    expect(await screen.findByText(label)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Enviar outro arquivo" }) !== null).toBe(offersAnother);
    expect(fileInput()).toBeNull();
  });

  it("enviar outro arquivo volta ao envio a partir do pedido terminado", async () => {
    serve([{ path: LATEST_PATH, body: { data: clientImport("completed") } }]);
    renderSection();

    const another = await screen.findByRole("button", { name: "Enviar outro arquivo" });
    await waitFor(() => expect(another).toBeEnabled());
    await userEvent.setup().click(another);

    expect(screen.getByRole("button", { name: "Baixar modelo" })).toBeInTheDocument();
    expect(fileInput()).not.toBeNull();
  });
});

describe("PatientImportSection, clínica em somente leitura", () => {
  it("desabilita o envio com o aviso e deixa baixar o modelo", async () => {
    serve([{ path: LATEST_PATH, body: { data: null } }]);

    renderSection("trial_expired");

    const download = await screen.findByRole("button", { name: "Baixar modelo" });
    await waitFor(() => expect(download).toBeEnabled());
    expect(screen.getByText(/A clínica está em somente leitura/)).toBeInTheDocument();
    expect(fileInput()).toBeDisabled();
    expect(screen.getByRole("button", { name: "Enviar arquivo" })).toBeDisabled();
  });
});

describe("PatientImportSection, clínica bloqueada", () => {
  it("não mostra o aviso de somente leitura", async () => {
    serve([{ path: LATEST_PATH, body: { data: null } }]);

    renderSection("blocked");

    expect(await screen.findByRole("button", { name: "Baixar modelo" })).toBeInTheDocument();
    expect(screen.queryByText(/A clínica está em somente leitura/)).not.toBeInTheDocument();
  });
});

describe("PatientImportSection, recarga com falha", () => {
  it("com a consulta já respondida sem pedido, mantém o envio na tela em vez do erro de carregamento", async () => {
    serve([{ path: LATEST_PATH, status: 500, body: { error: true, code: "SERVER_ERROR", message: "Falhou." } }]);
    const client = createTestQueryClient();
    client.setQueryData(LATEST_KEY, null);

    renderSection("active", client);

    await waitFor(() => expect(client.getQueryState(LATEST_KEY)?.status).toBe("error"));
    expect(screen.getByRole("button", { name: "Baixar modelo" })).toBeInTheDocument();
    expect(fileInput()).not.toBeNull();
    expect(screen.queryByText("Não foi possível carregar a importação de pacientes")).not.toBeInTheDocument();
  });
});

describe("PatientImportSection, acompanhando o pedido em andamento", () => {
  const UPDATED_EVENT = ".clients.import.updated";

  function lookups(sent: SentRequest[], path = IMPORT_PATH) {
    return sent.filter((request) => request.method === "GET" && request.url.endsWith(path)).length;
  }

  async function subscribedEcho() {
    await waitFor(() => expect(MockEcho.current()?.subscribed).toEqual(["users.u1"]));
    return MockEcho.current() as MockEcho;
  }

  async function advance(ms: number) {
    await act(async () => {
      await jest.advanceTimersByTimeAsync(ms);
    });
  }

  afterEach(() => {
    disableRealtime();
    jest.useRealTimers();
  });

  it("mostra o progresso com milhar em pt-BR e o valor na barra acessível", async () => {
    const running = clientImport("importing", "imp-1", { processed: 500, total: 2000 });
    serve([
      { path: LATEST_PATH, body: { data: running } },
      { path: IMPORT_PATH, body: { data: running } },
      ME_ROUTE,
    ]);

    renderSection();

    expect(await screen.findByText("Importando 500 de 2.000 linhas")).toBeInTheDocument();
    const bar = screen.getByRole("progressbar");
    expect(bar).toHaveAttribute("aria-valuenow", "500");
    expect(bar).toHaveAttribute("aria-valuemax", "2000");
  });

  it("o evento do pedido acompanhado no canal do usuário avança a barra", async () => {
    enableRealtime();
    const running = clientImport("analyzing", "imp-1", { processed: 0, total: 2000 });
    const sent = serve([
      { path: LATEST_PATH, body: { data: running } },
      { path: IMPORT_PATH, body: { data: running } },
      ME_ROUTE,
    ]);
    renderSection();
    await screen.findByText("Analisando 0 de 2.000 linhas");
    const echo = await subscribedEcho();
    await waitFor(() => expect(lookups(sent)).toBe(1));

    act(() =>
      echo.emit("users.u1", UPDATED_EVENT, { id: "imp-1", status: "analyzing", processed: 1500, total: 2000 }),
    );

    expect(await screen.findByText("Analisando 1.500 de 2.000 linhas")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "1500");
  });

  it("ignora o evento de outro pedido sem mexer na barra nem consultar o servidor", async () => {
    enableRealtime();
    const running = clientImport("analyzing", "imp-1", { processed: 0, total: 2000 });
    const sent = serve([
      { path: LATEST_PATH, body: { data: running } },
      { path: IMPORT_PATH, body: { data: running } },
      { path: "/api/proxy/api/v1/clients/imports/imp-2", body: { data: clientImport("analyzed", "imp-2") } },
      ME_ROUTE,
    ]);
    renderSection();
    await screen.findByText("Analisando 0 de 2.000 linhas");
    const echo = await subscribedEcho();
    await waitFor(() => expect(lookups(sent)).toBe(1));

    act(() => {
      echo.emit("users.u1", UPDATED_EVENT, { id: "imp-2", status: "analyzing", processed: 1500, total: 2000 });
      echo.emit("users.u1", UPDATED_EVENT, { id: "imp-2", status: "analyzed", processed: 2000, total: 2000 });
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });

    expect(screen.getByText("Analisando 0 de 2.000 linhas")).toBeInTheDocument();
    expect(lookups(sent)).toBe(1);
    expect(lookups(sent, "/api/proxy/api/v1/clients/imports/imp-2")).toBe(0);
  });

  it("o evento com outra situação consulta o pedido de novo e a tela passa para a nova situação", async () => {
    enableRealtime();
    let current = clientImport("analyzing", "imp-1", { processed: 1000, total: 2000 });
    const sent = serve([
      { path: LATEST_PATH, body: { data: clientImport("analyzing", "imp-1", { processed: 1000, total: 2000 }) } },
      { path: IMPORT_PATH, body: () => ({ data: current }) },
      ME_ROUTE,
    ]);
    renderSection();
    await screen.findByText("Analisando 1.000 de 2.000 linhas");
    const echo = await subscribedEcho();
    await waitFor(() => expect(lookups(sent)).toBe(1));

    current = clientImport("analyzed", "imp-1", { processed: 2000, total: 2000 });
    act(() => echo.emit("users.u1", UPDATED_EVENT, { id: "imp-1", status: "analyzed", processed: 2000, total: 2000 }));

    expect(await screen.findByText("Prévia pronta para conferir")).toBeInTheDocument();
    expect(lookups(sent)).toBe(2);
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Enviar outro arquivo" })).toBeInTheDocument();
  });

  it("sem evento, consulta o pedido a cada 5 s enquanto analisa e para de consultar quando a análise termina", async () => {
    jest.useFakeTimers({ advanceTimers: true });
    let current = clientImport("analyzing", "imp-1", { processed: 0, total: 2000 });
    const sent = serve([
      { path: LATEST_PATH, body: { data: clientImport("analyzing", "imp-1", { processed: 0, total: 2000 }) } },
      { path: IMPORT_PATH, body: () => ({ data: current }) },
      ME_ROUTE,
    ]);
    renderSection();
    await screen.findByText("Analisando 0 de 2.000 linhas");
    await waitFor(() => expect(lookups(sent)).toBe(1));

    current = clientImport("analyzing", "imp-1", { processed: 1000, total: 2000 });
    await advance(5_000);

    expect(await screen.findByText("Analisando 1.000 de 2.000 linhas")).toBeInTheDocument();
    expect(lookups(sent)).toBe(2);

    current = clientImport("analyzed", "imp-1", { processed: 2000, total: 2000 });
    await advance(5_000);

    expect(await screen.findByText("Prévia pronta para conferir")).toBeInTheDocument();
    expect(lookups(sent)).toBe(3);

    await advance(20_000);

    expect(lookups(sent)).toBe(3);
  });

  it("com o pedido não encontrado no servidor, volta ao envio do arquivo", async () => {
    serve([
      { path: LATEST_PATH, body: { data: clientImport("analyzing") } },
      { path: IMPORT_PATH, status: 404, body: { error: true, code: "NOT_FOUND", message: "Não encontrado." } },
      ME_ROUTE,
    ]);

    renderSection();

    expect(await screen.findByRole("button", { name: "Enviar arquivo" })).toBeInTheDocument();
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  });
});
