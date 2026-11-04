import { QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Toaster } from "sonner";
import { ClinicBillingProvider } from "@/shared/providers/clinic-billing-provider";
import { navigateToExternal } from "@/shared/lib/navigation";
import type { ClinicAccess, ClinicAccessStatus } from "@/shared/types/billing";
import { fakeResponse, mockFetch, type FakeRoute } from "../../../../tests/support/fetch";
import { MockEcho, disableRealtime, enableRealtime } from "../../../../tests/support/realtime";
import { createTestQueryClient } from "../../../../tests/support/render";
import {
  BILLING_OWNER,
  CANCELED_SUBSCRIPTION_BODY,
  CANCELED_SUBSCRIPTION_TOAST,
} from "../../../../tests/support/toastHook";
import type { ClientImport, ClientImportStatus, ImportProblem, ImportRow } from "../lib/clientImport";
import { PatientImportSection } from "./PatientImportSection";

jest.mock("laravel-echo", () => ({
  __esModule: true,
  default: jest.requireActual("../../../../tests/support/realtime").MockEcho,
}));
jest.mock("pusher-js", () => ({ __esModule: true, default: jest.fn() }));
jest.mock("../../../shared/lib/navigation", () => ({ navigateToExternal: jest.fn() }));

const LATEST_PATH = "/api/proxy/api/v1/clients/imports/latest";
const IMPORTS_PATH = "/api/proxy/api/v1/clients/imports";
const TEMPLATE_PATH = "/api/proxy/api/v1/clients/import/template";
const IMPORT_PATH = "/api/proxy/api/v1/clients/imports/imp-1";
const ROWS_PATH = "/api/proxy/api/v1/clients/imports/imp-1/rows";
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
  headers: Headers;
}

function rowsPage(rows: ImportRow[], url: URL): Response {
  const perPage = Number(url.searchParams.get("per_page") ?? "50");
  const page = Number(url.searchParams.get("page") ?? "1");
  const status = url.searchParams.get("status");
  const filtered = status ? rows.filter((row) => row.status === status) : rows;
  return fakeResponse(200, {
    data: filtered.slice((page - 1) * perPage, page * perPage),
    links: {},
    meta: {
      current_page: page,
      last_page: Math.max(1, Math.ceil(filtered.length / perPage)),
      per_page: perPage,
      total: filtered.length,
    },
  });
}

function serve(
  routes: FakeRoute[],
  template?: () => Response,
  rows: (url: URL) => Response = (url) => rowsPage([], url),
) {
  mockFetch(routes);
  const answered = globalThis.fetch;
  const sent: SentRequest[] = [];
  globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = (init?.method ?? "GET").toUpperCase();
    sent.push({ method, url, body: init?.body, headers: new Headers(init?.headers) });
    if (template && method === "GET" && url.endsWith(TEMPLATE_PATH)) return template();
    const parsed = new URL(url, "http://localhost");
    if (method === "GET" && parsed.pathname === ROWS_PATH) return rows(parsed);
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

function watchFor(text: string) {
  let seen = false;
  const observer = new MutationObserver(() => {
    seen ||= document.body.textContent?.includes(text) ?? false;
  });
  observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  return () => {
    observer.disconnect();
    return seen;
  };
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
  it.each<[ClientImportStatus, string | RegExp, boolean]>([
    ["analyzing", "Analisando 0 de 2 linhas", false],
    ["importing", "Importando 0 de 2 linhas", false],
    ["analyzed", "Prévia pronta para conferir", true],
    ["analysis_failed", "A análise do arquivo falhou. Confira a associação das colunas e reanalise, ou envie outro arquivo.", true],
    ["completed", /^Importação concluída/, true],
    ["import_failed", /^A importação parou antes de terminar/, true],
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

  it("o evento atrasado com menos linhas processadas não recua a barra", async () => {
    enableRealtime();
    const running = clientImport("importing", "imp-1", { processed: 0, total: 2000 });
    serve([
      { path: LATEST_PATH, body: { data: running } },
      { path: IMPORT_PATH, body: { data: running } },
      ME_ROUTE,
    ]);
    renderSection();
    await screen.findByText("Importando 0 de 2.000 linhas");
    const echo = await subscribedEcho();
    await waitFor(() => expect(echo.listening("users.u1", UPDATED_EVENT)).toBe(1));
    act(() =>
      echo.emit("users.u1", UPDATED_EVENT, { id: "imp-1", status: "importing", processed: 1500, total: 2000 }),
    );
    await screen.findByText("Importando 1.500 de 2.000 linhas");

    act(() =>
      echo.emit("users.u1", UPDATED_EVENT, { id: "imp-1", status: "importing", processed: 1000, total: 2000 }),
    );

    expect(screen.getByText("Importando 1.500 de 2.000 linhas")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "1500");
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

describe("PatientImportSection, prévia do pedido analisado", () => {
  const COLUMNS: ClientImport["columns"] = [
    { index: 0, header: "Paciente", field: "full_name" },
    { index: 2, header: "Nascimento", field: "birth_date" },
    { index: 1, header: "Documento", field: "cpf" },
    { index: 3, header: "Contato", field: "email" },
    { index: 4, header: "Etiqueta", field: null },
  ];

  function analyzedImport(): ClientImport {
    return {
      ...clientImport("analyzed", "imp-1", { processed: 12, total: 12 }),
      columns: COLUMNS,
      totals: { rows: 12, valid: 7, duplicated: 3, rejected: 2 },
    };
  }

  function problem(column: number | null, message: string): ImportProblem {
    return { column, header: null, field: null, value: null, message };
  }

  function importRow(line: number, status: ImportRow["status"], overrides: Partial<ImportRow> = {}): ImportRow {
    return {
      line,
      status,
      values: [`Paciente ${line}`, "111.222.333-44", "01/02/1990", `p${line}@clinica.com`, "vip"],
      errors: [],
      warnings: [],
      ...overrides,
    };
  }

  function servePreview(rows: (url: URL) => Response) {
    return serve(
      [
        { path: LATEST_PATH, body: { data: analyzedImport() } },
        { path: IMPORT_PATH, body: { data: analyzedImport() } },
        ME_ROUTE,
      ],
      undefined,
      rows,
    );
  }

  function rowOf(line: number) {
    return screen
      .queryAllByRole("row")
      .find((row) => within(row).queryAllByRole("cell")[0]?.textContent === String(line));
  }

  function cellOf(line: number, header: string) {
    const headers = screen.getAllByRole("columnheader");
    const position = headers.findIndex((th) => within(th).queryByText(header, { exact: true }) !== null);
    return within(rowOf(line)!).getAllByRole("cell")[position];
  }

  function rowRequests(sent: SentRequest[]) {
    return sent
      .filter((request) => request.method === "GET" && request.url.includes("/imports/imp-1/rows"))
      .map((request) => Object.fromEntries(new URL(request.url, "http://localhost").searchParams));
  }

  it("mostra os totais de linhas, válidas, duplicadas e recusadas com milhar em pt-BR", async () => {
    const large = { ...analyzedImport(), totals: { rows: 2000, valid: 1250, duplicated: 700, rejected: 50 } };
    serve(
      [
        { path: LATEST_PATH, body: { data: large } },
        { path: IMPORT_PATH, body: { data: large } },
        ME_ROUTE,
      ],
      undefined,
      (url) => rowsPage([importRow(2, "valid")], url),
    );

    renderSection();

    await waitFor(() => expect(rowOf(2)).toBeDefined());
    const totals = Object.fromEntries(
      screen.getAllByRole("term").map((term) => [term.textContent, term.nextElementSibling?.textContent]),
    );
    expect(totals).toEqual({ "Linhas no arquivo": "2.000", "Válidas": "1.250", "Duplicadas": "700", "Recusadas": "50" });
  });

  it("mostra cada cabeçalho original com o campo associado ou Ignorada e o valor tirado pelo índice da coluna", async () => {
    servePreview((url) => rowsPage([importRow(2, "valid")], url));

    renderSection();

    await waitFor(() => expect(rowOf(2)).toBeDefined());
    expect(screen.getByRole("columnheader", { name: /Nascimento/ })).toHaveTextContent("Data de nascimento");
    expect(screen.getByRole("columnheader", { name: /Documento/ })).toHaveTextContent("CPF");
    expect(screen.getByRole("columnheader", { name: /Etiqueta/ })).toHaveTextContent("Ignorada");
    expect(cellOf(2, "Nascimento")).toHaveTextContent("01/02/1990");
    expect(cellOf(2, "Documento")).toHaveTextContent("111.222.333-44");
    expect(cellOf(2, "Etiqueta")).toHaveTextContent("vip");
  });

  it("mostra o cabeçalho vazio como Coluna e a posição dela no arquivo", async () => {
    const unnamed = {
      ...analyzedImport(),
      columns: [...COLUMNS.slice(0, 4), { index: 4, header: "", field: null }],
    };
    serve(
      [
        { path: LATEST_PATH, body: { data: unnamed } },
        { path: IMPORT_PATH, body: { data: unnamed } },
        ME_ROUTE,
      ],
      undefined,
      (url) => rowsPage([importRow(2, "valid")], url),
    );

    renderSection();

    await waitFor(() => expect(rowOf(2)).toBeDefined());
    expect(screen.getByRole("columnheader", { name: /Coluna 5/ })).toHaveTextContent("Ignorada");
  });

  it("destaca a célula da coluna com erro e a do aviso com marcações diferentes, cada uma descrita pela sua mensagem", async () => {
    servePreview((url) =>
      rowsPage(
        [
          importRow(5, "rejected", {
            values: ["Bia", "123.456", "01/02/1990", "bia@clinica.com", ""],
            errors: [problem(1, "CPF: CPF inválido (123.456)")],
            warnings: [problem(3, "E-mail: e-mail não importado: endereço já em uso")],
          }),
        ],
        url,
      ),
    );

    renderSection();

    await waitFor(() => expect(rowOf(5)).toBeDefined());
    const cpf = cellOf(5, "Documento");
    const email = cellOf(5, "Contato");
    expect(cpf).toHaveAccessibleDescription(/CPF inválido \(123\.456\)/);
    expect(email).toHaveAccessibleDescription(/endereço já em uso/);
    expect(cpf).not.toHaveAccessibleDescription(/endereço já em uso/);
    expect(cellOf(5, "Paciente")).not.toHaveAttribute("aria-describedby");
    expect(cellOf(5, "Nascimento")).not.toHaveAttribute("aria-describedby");
    expect(cpf.className).toMatch(/danger/);
    expect(email.className).toMatch(/warning/);
    expect(email.className).not.toMatch(/danger/);
  });

  it("mostra o problema da linha inteira na faixa logo abaixo da linha, sem marcar célula", async () => {
    servePreview((url) =>
      rowsPage(
        [
          importRow(6, "duplicated", { errors: [problem(null, "CPF repetido na linha 4")] }),
          importRow(7, "valid"),
        ],
        url,
      ),
    );

    renderSection();

    await waitFor(() => expect(rowOf(6)).toBeDefined());
    expect(rowOf(6)!.nextElementSibling).toHaveTextContent("CPF repetido na linha 4");
    within(rowOf(6)!)
      .getAllByRole("cell")
      .forEach((cell) => expect(cell).not.toHaveAttribute("aria-describedby"));
  });

  it("a página escolhida vai na consulta e trocar o filtro consulta a situação escolhida a partir da página 1", async () => {
    const all = Array.from({ length: 60 }, (_, index) =>
      importRow(index + 2, index + 2 === 10 || index + 2 === 61 ? "rejected" : "valid"),
    );
    const sent = servePreview((url) => rowsPage(all, url));
    const user = userEvent.setup();
    renderSection();
    await waitFor(() => expect(rowOf(2)).toBeDefined());
    expect(rowRequests(sent)).toEqual([{ page: "1", per_page: "50" }]);

    await user.click(screen.getByRole("button", { name: "Página 2" }));

    await waitFor(() => expect(rowOf(52)).toBeDefined());
    expect(rowRequests(sent).at(-1)).toEqual({ page: "2", per_page: "50" });

    await user.click(screen.getByRole("button", { name: "Recusadas" }));

    await waitFor(() => expect(rowOf(10)).toBeDefined());
    expect(rowOf(61)).toBeDefined();
    expect(rowOf(52)).toBeUndefined();
    expect(rowRequests(sent).at(-1)).toEqual({ page: "1", per_page: "50", status: "rejected" });
  });

  it("com o pedido vencido ao consultar as linhas, passa para o estado de importação vencida sem mostrar o erro de carga", async () => {
    const shownLoadFailure = watchFor("Não foi possível carregar as linhas da prévia");
    servePreview(() =>
      fakeResponse(409, {
        error: true,
        code: "RESOURCE_CONFLICT",
        message: "Esta importação venceu. Envie o arquivo de novo para importar.",
      }),
    );

    renderSection();

    expect(await screen.findByText("Esta importação venceu. Envie o arquivo de novo para importar.")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Recusadas" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Enviar outro arquivo" })).toBeInTheDocument();
    expect(shownLoadFailure()).toBe(false);
  });

  it("com o pedido não encontrado ao consultar as linhas, volta ao envio do arquivo sem mostrar o erro de carga", async () => {
    const shownLoadFailure = watchFor("Não foi possível carregar as linhas da prévia");
    servePreview(() => fakeResponse(404, { error: true, code: "NOT_FOUND", message: "Não encontrado." }));

    renderSection();

    expect(await screen.findByRole("button", { name: "Enviar arquivo" })).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(shownLoadFailure()).toBe(false);
  });
});

describe("PatientImportSection, associação das colunas e confirmação", () => {
  const PREVIEW_PATH = "/api/proxy/api/v1/clients/imports/imp-1/preview";
  const CONFIRM_PATH = "/api/proxy/api/v1/clients/imports/imp-1/confirm";
  const COLUMNS: ClientImport["columns"] = [
    { index: 0, header: "Paciente", field: "full_name" },
    { index: 2, header: "Nascimento", field: "birth_date" },
    { index: 1, header: "Documento", field: "cpf" },
    { index: 4, header: "Celular", field: "phone" },
    { index: 3, header: "Etiqueta", field: null },
  ];
  const ASSOCIATED = { full_name: 0, birth_date: 2, cpf: 1, phone: 4 };

  function withMapping(status: ClientImportStatus, valid = 7): ClientImport {
    return {
      ...clientImport(status),
      columns: COLUMNS,
      mapping: ASSOCIATED,
      default_gender: "female",
      totals: status === "analyzed" ? { rows: 12, valid, duplicated: 3, rejected: 2 } : null,
    };
  }

  function serveImport(initial: ClientImport, actions: FakeRoute[] = []) {
    let current = initial;
    const sent = serve([
      ...actions.map((route) => ({
        ...route,
        body: () => {
          const body = typeof route.body === "function" ? route.body() : route.body;
          const accepted = (body as { data?: ClientImport }).data;
          if (accepted) current = accepted;
          return body;
        },
      })),
      { path: LATEST_PATH, body: { data: initial } },
      { path: IMPORT_PATH, body: () => ({ data: current }) },
      ME_ROUTE,
    ]);
    return sent;
  }

  function posts(sent: SentRequest[]) {
    return sent.filter((request) => request.method === "POST");
  }

  async function enabledButton(name: string) {
    const button = await screen.findByRole("button", { name });
    await waitFor(() => expect(button).toBeEnabled());
    return button;
  }

  async function column(header: string) {
    const select = await screen.findByRole("combobox", { name: header });
    await waitFor(() => expect(select).toBeEnabled());
    return select;
  }

  it.each([
    { escolha: "Masculino", gender: { default_gender: "male" } },
    { escolha: "Nenhum", gender: {} },
  ])(
    "reanalisar com gênero padrão $escolha manda em JSON a associação pelo índice de cada coluna e volta ao progresso da análise",
    async ({ escolha, gender }) => {
      const sent = serveImport(withMapping("analyzed"), [
        { method: "POST", path: PREVIEW_PATH, status: 202, body: { data: clientImport("analyzing") } },
      ]);
      const user = userEvent.setup();
      renderSection();

      await user.selectOptions(await column("Etiqueta"), "Observações");
      await user.selectOptions(screen.getByRole("combobox", { name: "Gênero padrão" }), escolha);
      await user.click(await enabledButton("Reanalisar"));

      expect(await screen.findByText("Analisando 0 de 2 linhas")).toBeInTheDocument();
      expect(posts(sent)).toHaveLength(1);
      const [preview] = posts(sent);
      expect(preview.url).toMatch(/\/clients\/imports\/imp-1\/preview$/);
      expect(preview.headers.get("Content-Type")).toBe("application/json");
      expect(JSON.parse(String(preview.body))).toStrictEqual({ mapping: { ...ASSOCIATED, notes: 3 }, ...gender });
    },
  );

  it.each([
    { alvo: "a associação de uma coluna", combobox: "Etiqueta", changed: "E-mail", original: "Ignorar coluna" },
    { alvo: "o gênero padrão", combobox: "Gênero padrão", changed: "Outro", original: "Feminino" },
  ])("mudar $alvo bloqueia Importar até reanalisar, e voltar ao valor original libera", async ({ combobox, changed, original }) => {
    serveImport(withMapping("analyzed"));
    const user = userEvent.setup();
    renderSection();
    const importButton = await enabledButton("Importar");

    await user.selectOptions(await column(combobox), changed);

    expect(importButton).toBeDisabled();
    expect(importButton).toHaveAccessibleDescription("Reanalise para aplicar as mudanças");

    await user.selectOptions(screen.getByRole("combobox", { name: combobox }), original);

    expect(importButton).toBeEnabled();
    expect(screen.queryByText("Reanalise para aplicar as mudanças")).not.toBeInTheDocument();
  });

  it.each([
    { caso: "sem coluna para um campo obrigatório", combobox: "Celular", option: "Ignorar coluna", message: /Associe uma coluna a Telefone/ },
    { caso: "com o mesmo campo em duas colunas", combobox: "Etiqueta", option: "CPF", message: /Cada campo vai em uma coluna só/ },
  ])("$caso, reanalisar mostra o problema junto da associação sem chamar o servidor", async ({ combobox, option, message }) => {
    const sent = serveImport(withMapping("analyzed"), [
      { method: "POST", path: PREVIEW_PATH, status: 202, body: { data: clientImport("analyzing") } },
    ]);
    const user = userEvent.setup();
    renderSection();

    await user.selectOptions(await column(combobox), option);
    await user.click(await enabledButton("Reanalisar"));

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(posts(sent)).toHaveLength(0);
    expect(screen.getByRole("combobox", { name: combobox })).toBeInTheDocument();
  });

  it.each([
    {
      caso: "422 da associação",
      status: 422,
      body: {
        error: true,
        code: "VALIDATION_ERROR",
        message: "Dados inválidos.",
        details: { mapping: ["A coluna 9 não existe no arquivo."] },
      },
      headers: {} as Record<string, string>,
      message: "A coluna 9 não existe no arquivo.",
    },
    {
      caso: "422 do gênero padrão",
      status: 422,
      body: {
        error: true,
        code: "VALIDATION_ERROR",
        message: "Dados inválidos.",
        details: { default_gender: ["O gênero padrão escolhido é inválido."] },
      },
      headers: {} as Record<string, string>,
      message: "O gênero padrão escolhido é inválido.",
    },
    {
      caso: "409 do pedido vencido",
      status: 409,
      body: {
        error: true,
        code: "RESOURCE_CONFLICT",
        message: "Esta importação venceu. Envie o arquivo de novo para importar.",
      },
      headers: {} as Record<string, string>,
      message: "Esta importação venceu. Envie o arquivo de novo para importar.",
    },
    {
      caso: "429 do limite de envios",
      status: 429,
      body: { error: true, code: "TOO_MANY_REQUESTS", message: "Too many." },
      headers: { "Retry-After": "30" },
      message: "Muitas requisições em pouco tempo. Aguarde 30 segundos antes de tentar de novo.",
    },
  ])("no $caso ao reanalisar, mostra a mensagem junto da associação", async ({ status, body, headers, message }) => {
    serveImport(withMapping("analyzed"), [{ method: "POST", path: PREVIEW_PATH, status, body, headers }]);
    renderSection();

    await userEvent.setup().click(await enabledButton("Reanalisar"));

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Etiqueta" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reanalisar" })).toBeInTheDocument();
  });

  it("no bloqueio de escrita da clínica ao reanalisar, avisa por toast e não junto da associação", async () => {
    serveImport(withMapping("analyzed"), [
      { method: "POST", path: PREVIEW_PATH, status: 403, body: CANCELED_SUBSCRIPTION_BODY },
    ]);
    renderSection();

    await userEvent.setup().click(await enabledButton("Reanalisar"));

    expect(await screen.findByText(CANCELED_SUBSCRIPTION_TOAST)).toBeInTheDocument();
    expect(screen.queryByText(CANCELED_SUBSCRIPTION_BODY.message)).not.toBeInTheDocument();
  });

  it("importar confirma o pedido sem corpo e passa ao progresso da importação", async () => {
    const sent = serveImport(withMapping("analyzed"), [
      { method: "POST", path: CONFIRM_PATH, status: 202, body: { data: clientImport("importing") } },
    ]);
    renderSection();

    await userEvent.setup().click(await enabledButton("Importar"));

    expect(await screen.findByText("Importando 0 de 2 linhas")).toBeInTheDocument();
    expect(posts(sent)).toHaveLength(1);
    expect(posts(sent)[0].url).toMatch(/\/clients\/imports\/imp-1\/confirm$/);
    expect(posts(sent)[0].body).toBeUndefined();
  });

  it("no 409 ao importar, consulta o pedido de novo e passa ao estado real sem oferecer importar outra vez", async () => {
    const expired = "Esta importação venceu. Envie o arquivo de novo para importar.";
    let current = withMapping("analyzed");
    const sent = serve([
      {
        method: "POST",
        path: CONFIRM_PATH,
        status: 409,
        body: () => {
          current = { ...withMapping("analyzed"), status: "expired", totals: null };
          return { error: true, code: "RESOURCE_CONFLICT", message: expired };
        },
      },
      { path: LATEST_PATH, body: () => ({ data: current }) },
      { path: IMPORT_PATH, body: () => ({ data: current }) },
      ME_ROUTE,
    ]);
    renderSection();

    await userEvent.setup().click(await enabledButton("Importar"));

    expect(await screen.findByRole("button", { name: "Enviar outro arquivo" })).toBeInTheDocument();
    expect(screen.getByText(expired)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Importar" })).not.toBeInTheDocument();
    expect(posts(sent)).toHaveLength(1);
  });

  it("no 409 ao importar com o pedido já apagado no servidor, volta ao envio do arquivo", async () => {
    let gone = false;
    serve([
      {
        method: "POST",
        path: CONFIRM_PATH,
        status: 409,
        body: () => {
          gone = true;
          return { error: true, code: "RESOURCE_CONFLICT", message: "Conflito." };
        },
      },
      { path: LATEST_PATH, body: () => ({ data: gone ? null : withMapping("analyzed") }) },
      { path: IMPORT_PATH, body: { data: withMapping("analyzed") } },
      ME_ROUTE,
    ]);
    const answered = globalThis.fetch;
    globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) =>
      gone && (init?.method ?? "GET") === "GET" && String(input).endsWith(IMPORT_PATH)
        ? fakeResponse(404, { error: true, code: "NOT_FOUND", message: "Não encontrado." })
        : answered(input, init),
    ) as typeof fetch;
    renderSection();

    await userEvent.setup().click(await enabledButton("Importar"));

    expect(await screen.findByRole("button", { name: "Enviar arquivo" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Importar" })).not.toBeInTheDocument();
  });

  it("sem linha válida na prévia, importar fica desabilitado e reanalisar continua disponível", async () => {
    serveImport(withMapping("analyzed", 0));
    renderSection();

    await enabledButton("Reanalisar");

    expect(screen.getByRole("button", { name: "Importar" })).toBeDisabled();
  });

  it("com a clínica em somente leitura, a associação, reanalisar e importar ficam desabilitados", async () => {
    serveImport(withMapping("analyzed"));
    renderSection("trial_expired");

    await enabledButton("Enviar outro arquivo");

    expect(screen.getByRole("button", { name: "Reanalisar" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Importar" })).toBeDisabled();
    expect(screen.getByRole("combobox", { name: "Etiqueta" })).toBeDisabled();
  });

  it("com a análise falha, reanalisar manda a associação atual e não oferece importar", async () => {
    const sent = serveImport(withMapping("analysis_failed"), [
      { method: "POST", path: PREVIEW_PATH, status: 202, body: { data: clientImport("analyzing") } },
    ]);
    renderSection();
    const reanalyze = await enabledButton("Reanalisar");

    expect(screen.queryByRole("button", { name: "Importar" })).not.toBeInTheDocument();

    await userEvent.setup().click(reanalyze);

    expect(await screen.findByText("Analisando 0 de 2 linhas")).toBeInTheDocument();
    expect(posts(sent).map((request) => request.url)).toEqual([expect.stringMatching(/\/imp-1\/preview$/)]);
    expect(JSON.parse(String(posts(sent)[0].body))).toStrictEqual({ mapping: ASSOCIATED, default_gender: "female" });
  });
});

describe("PatientImportSection, resultado da importação", () => {
  const CONFIRM_PATH = "/api/proxy/api/v1/clients/imports/imp-1/confirm";
  const DOWNLOAD = "Baixar linhas recusadas";

  function finished(
    status: ClientImportStatus,
    result: ClientImport["result"],
    reportUrl: string | null = null,
  ): ClientImport {
    return { ...clientImport(status), result, report_url: reportUrl };
  }

  function count(label: string) {
    return screen.getByText(label).nextElementSibling?.textContent;
  }

  async function enabledButton(name: string) {
    const button = await screen.findByRole("button", { name });
    await waitFor(() => expect(button).toBeEnabled());
    return button;
  }

  beforeEach(() => jest.mocked(navigateToExternal).mockReset());
  afterEach(() => disableRealtime());

  it("concluída, mostra importados, já cadastrados e recusados com milhar em pt-BR e não oferece baixar recusadas sem recusa", async () => {
    const done = finished("completed", { imported: 1990, duplicated: 1200, rejected: 0 });
    serve([
      { path: LATEST_PATH, body: { data: done } },
      { path: IMPORT_PATH, body: { data: done } },
      ME_ROUTE,
    ]);

    renderSection();

    await enabledButton("Enviar outro arquivo");
    expect(count("Importados")).toBe("1.990");
    expect(count("Já cadastrados")).toBe("1.200");
    expect(count("Recusados")).toBe("0");
    expect(screen.queryByRole("button", { name: DOWNLOAD })).not.toBeInTheDocument();
  });

  it("concluída sem nenhum importado, diz que nenhum paciente novo entrou na lista", async () => {
    const done = finished("completed", { imported: 0, duplicated: 3, rejected: 2 });
    serve([
      { path: LATEST_PATH, body: { data: done } },
      { path: IMPORT_PATH, body: { data: done } },
      ME_ROUTE,
    ]);

    renderSection();

    expect(
      await screen.findByText("Importação concluída, mas nenhum paciente novo entrou na lista de pacientes."),
    ).toBeInTheDocument();
    expect(screen.queryByText(/já estão na lista de pacientes/)).not.toBeInTheDocument();
  });

  it("baixar linhas recusadas com o pedido já vencido na nova consulta passa ao estado vencido e não navega", async () => {
    const expired = "Esta importação venceu. Envie o arquivo de novo para importar.";
    let current = finished("completed", { imported: 10, duplicated: 0, rejected: 4 }, "https://r2.example/antigo.csv");
    serve([
      { path: LATEST_PATH, body: { data: current } },
      { path: IMPORT_PATH, body: () => ({ data: current }) },
      ME_ROUTE,
    ]);
    renderSection();
    const download = await enabledButton(DOWNLOAD);
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });

    current = { ...clientImport("expired"), result: null, report_url: null };
    await userEvent.setup().click(download);

    expect(await screen.findByText(expired)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: DOWNLOAD })).not.toBeInTheDocument();
    expect(navigateToExternal).not.toHaveBeenCalled();
  });

  it("baixar linhas recusadas consulta o pedido de novo e abre o link renovado, não o que estava na tela", async () => {
    let reportUrl = "https://r2.example/antigo.csv";
    const sent = serve([
      { path: LATEST_PATH, body: { data: finished("completed", { imported: 10, duplicated: 0, rejected: 4 }, reportUrl) } },
      {
        path: IMPORT_PATH,
        body: () => ({ data: finished("completed", { imported: 10, duplicated: 0, rejected: 4 }, reportUrl) }),
      },
      ME_ROUTE,
    ]);
    renderSection();
    const download = await enabledButton(DOWNLOAD);
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    const lookupsBefore = sent.filter((request) => request.method === "GET" && request.url.endsWith(IMPORT_PATH)).length;

    reportUrl = "https://r2.example/renovado.csv";
    await userEvent.setup().click(download);

    await waitFor(() => expect(navigateToExternal).toHaveBeenCalledWith("https://r2.example/renovado.csv"));
    expect(navigateToExternal).toHaveBeenCalledTimes(1);
    expect(sent.filter((request) => request.method === "GET" && request.url.endsWith(IMPORT_PATH)).length).toBe(
      lookupsBefore + 1,
    );
  });

  it("sem link do relatório na nova consulta, avisa que o relatório não está mais disponível e não navega", async () => {
    serve([
      {
        path: LATEST_PATH,
        body: { data: finished("completed", { imported: 10, duplicated: 0, rejected: 4 }, "https://r2.example/antigo.csv") },
      },
      { path: IMPORT_PATH, body: { data: finished("completed", { imported: 10, duplicated: 0, rejected: 4 }, null) } },
      ME_ROUTE,
    ]);
    renderSection();

    await userEvent.setup().click(await enabledButton(DOWNLOAD));

    expect(await screen.findByText("O relatório das linhas recusadas não está mais disponível.")).toBeInTheDocument();
    expect(navigateToExternal).not.toHaveBeenCalled();
  });

  it("parada no meio, mostra quantos entraram e as parciais, e retomar confirma sem corpo e volta ao progresso da importação", async () => {
    let current = finished("import_failed", { imported: 1500, duplicated: 3, rejected: 2 });
    const sent = serve([
      {
        method: "POST",
        path: CONFIRM_PATH,
        status: 202,
        body: () => {
          current = clientImport("importing");
          return { data: current };
        },
      },
      { path: LATEST_PATH, body: { data: current } },
      { path: IMPORT_PATH, body: () => ({ data: current }) },
      ME_ROUTE,
    ]);
    renderSection();
    const resume = await enabledButton("Retomar importação");

    expect(screen.getByText(/1\.500 pacientes já entraram\./)).toBeInTheDocument();
    expect(count("Importados")).toBe("1.500");
    expect(count("Já cadastrados")).toBe("3");
    expect(count("Recusados")).toBe("2");

    await userEvent.setup().click(resume);

    expect(await screen.findByText("Importando 0 de 2 linhas")).toBeInTheDocument();
    const posts = sent.filter((request) => request.method === "POST");
    expect(posts.map((request) => request.url)).toEqual([expect.stringMatching(/\/clients\/imports\/imp-1\/confirm$/)]);
    expect(posts[0].body).toBeUndefined();
  });

  it("parada no meio com a clínica em somente leitura, retomar fica desabilitado", async () => {
    const stopped = finished("import_failed", { imported: 1500, duplicated: 3, rejected: 2 });
    serve([
      { path: LATEST_PATH, body: { data: stopped } },
      { path: IMPORT_PATH, body: { data: stopped } },
      ME_ROUTE,
    ]);
    renderSection("trial_expired");

    await enabledButton("Enviar outro arquivo");

    expect(screen.getByRole("button", { name: "Retomar importação" })).toBeDisabled();
  });

  it.each([
    { status: "completed" as const, result: { imported: 2, duplicated: 0, rejected: 0 }, shown: /^Importação concluída/ },
    { status: "import_failed" as const, result: { imported: 1, duplicated: 0, rejected: 0 }, shown: /1 paciente já entrou\./ },
  ])("ao terminar a importação acompanhada em $status, a lista de pacientes em cache fica invalidada", async ({ status, result, shown }) => {
    enableRealtime();
    const CLIENTS_KEY = ["clients", "", true, 1];
    let current = clientImport("importing", "imp-1", { processed: 1, total: 2 });
    serve([
      { path: LATEST_PATH, body: { data: current } },
      { path: IMPORT_PATH, body: () => ({ data: current }) },
      ME_ROUTE,
    ]);
    const client = createTestQueryClient();
    client.setQueryData(CLIENTS_KEY, { data: [] });
    renderSection("active", client);
    await screen.findByText("Importando 1 de 2 linhas");
    await waitFor(() => expect(MockEcho.current()?.subscribed).toEqual(["users.u1"]));

    expect(client.getQueryState(CLIENTS_KEY)?.isInvalidated).toBe(false);

    current = finished(status, result);
    act(() =>
      (MockEcho.current() as MockEcho).emit("users.u1", ".clients.import.updated", {
        id: "imp-1",
        status,
        processed: 2,
        total: 2,
      }),
    );

    expect(await screen.findByText(shown)).toBeInTheDocument();
    await waitFor(() => expect(client.getQueryState(CLIENTS_KEY)?.isInvalidated).toBe(true));
  });
});
