import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ClinicTimezoneProvider } from "@/shared/providers/clinic-timezone-provider";
import { PermissionsProvider } from "@/shared/providers/permissions-provider";
import type { Appointment } from "@/shared/types/appointment";
import type { TimelineEntry } from "@/shared/types/medicalRecord";
import { appointment } from "../../../../../tests/support/factories";
import { fakeResponse } from "../../../../../tests/support/fetch";
import { bigFile, restoreImageDecoding, stubImageDecoding } from "../../../../../tests/support/image";
import { renderWithProviders } from "../../../../../tests/support/render";
import { installFakeXhr, restoreXhr } from "../../../../../tests/support/xhr";
import { SKIN_OBSERVATION_OPTIONS } from "../../schemas";
import { SessionRecord } from "./SessionRecord";

const API = "/api/proxy/api/v1";
const PRODUCTION_STALE_TIME = 60 * 1000;
const WRITER = ["medical-records.view", "medical-records.create", "medical-records.update"];

interface Reply {
  status: number;
  body?: unknown;
  offline?: boolean;
}

interface SentRequest {
  method: string;
  path: string;
  body: unknown;
}

function draft(overrides: Partial<TimelineEntry> = {}): TimelineEntry {
  return {
    id: "r1",
    appointment_id: "a1",
    date: "2026-10-08T13:00:00Z",
    procedure_name: "Limpeza de pele",
    professional_name: "Ana",
    notes_summary: null,
    notes: null,
    skin_observations: [],
    applied_products: [],
    status: "draft",
    photos: [],
    addenda: [],
    ...overrides,
  };
}

function conflictReply(code = "RESOURCE_CONFLICT"): Reply {
  return { status: 409, body: { error: true, code, message: "Prontuário finalizado é imutável; adicione um adendo." } };
}

const OFFLINE_REPLY: Reply = { status: 0, offline: true };

const NOTES_REQUIRED = "Registre a evolução da sessão antes de finalizar.";

function notesRequiredReply() {
  return { error: true, code: "VALIDATION_ERROR", message: "Dados inválidos.", details: { notes: [NOTES_REQUIRED] } };
}

interface RecordApiOptions {
  record?: TimelineEntry | null;
  history?: TimelineEntry[];
  clinicProducts?: string[];
}

function serveRecordApi({ record = null, history = [], clinicProducts = ["Ácido hialurônico"] }: RecordApiOptions = {}) {
  const state = { record };
  const sent: SentRequest[] = [];
  const timelineQueries: URLSearchParams[] = [];
  const createReplies: Reply[] = [];
  const updateReplies: Reply[] = [];
  const finalizeReplies: Array<() => Reply> = [];
  const held: Record<string, Array<() => void>> = { POST: [], PUT: [] };
  const holding = new Set<string>();
  const reads = { failing: false };

  function answer(method: string, path: string, query: URLSearchParams, body: unknown): Response {
    if (method === "GET" && path === `${API}/clients/c1/timeline`) {
      timelineQueries.push(query);
      if (reads.failing) return fakeResponse(500, { message: "Erro interno." });
      const own = state.record ? [state.record] : [];
      const rows = query.has("appointment_id") ? own : [...own, ...history];
      return fakeResponse(200, {
        data: rows,
        meta: { current_page: 1, last_page: 1, per_page: rows.length, total: rows.length },
      });
    }
    if (method === "GET" && path === `${API}/clinical/applied-products`) {
      return fakeResponse(200, { data: clinicProducts.map((name, index) => ({ id: `p${index}`, name })) });
    }
    if (method === "POST" && path === `${API}/appointments/a1/records`) {
      const reply = createReplies.shift();
      if (reply) return fakeResponse(reply.status, reply.body ?? {});
      if (state.record) return fakeResponse(409, conflictReply().body);
      state.record = draft();
      return fakeResponse(201, { data: state.record });
    }
    if (method === "PUT" && path === `${API}/records/${state.record?.id}`) {
      const reply = updateReplies.shift();
      if (reply?.offline) throw new TypeError("Failed to fetch");
      if (reply) return fakeResponse(reply.status, reply.body ?? {});
      if (state.record?.status === "finalized") return fakeResponse(409, conflictReply().body);
      state.record = { ...(state.record as TimelineEntry), ...(body as Partial<TimelineEntry>) };
      return fakeResponse(200, { data: state.record });
    }
    if (method === "POST" && path === `${API}/records/${state.record?.id}/finalize`) {
      const reply = finalizeReplies.shift()?.();
      if (reply) return fakeResponse(reply.status, reply.body ?? {});
      if (!state.record?.notes?.trim()) return fakeResponse(422, notesRequiredReply());
      state.record = { ...state.record, status: "finalized" };
      return fakeResponse(200, { data: state.record });
    }
    if (method === "POST" && path === `${API}/records/${state.record?.id}/addenda`) {
      const addendum = {
        id: "ad-novo",
        clinical_record_id: state.record?.id ?? "",
        author_id: "u1",
        author_name: "Ana",
        notes: (body as { notes: string }).notes,
        created_at: "2026-10-08T13:12:00Z",
      };
      state.record = { ...(state.record as TimelineEntry), addenda: [...(state.record?.addenda ?? []), addendum] };
      return fakeResponse(201, { data: addendum });
    }
    return fakeResponse(404, { code: "NOT_FOUND", message: `sem dublê: ${method} ${path}` });
  }

  globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const method = (init?.method ?? "GET").toUpperCase();
    const url = new URL(String(input), "http://localhost");
    const body = typeof init?.body === "string" ? JSON.parse(init.body) : init?.body;
    sent.push({ method, path: url.pathname, body });
    const response = answer(method, url.pathname, url.searchParams, body);
    if (holding.has(method)) await new Promise<void>((release) => (held[method] ??= []).push(release));
    return response;
  }) as typeof fetch;

  return {
    state,
    sent,
    writes: () => sent.filter(({ method }) => method === "POST" || method === "PUT"),
    recordReads: () => timelineQueries.filter((query) => query.has("appointment_id")).length,
    historyReads: () => timelineQueries.filter((query) => !query.has("appointment_id")).length,
    failNextCreate: (reply: Reply) => createReplies.push(reply),
    failNextUpdate: (reply: Reply) => updateReplies.push(reply),
    answerNextFinalize: (reply: () => Reply) => finalizeReplies.push(reply),
    failReads: (failing: boolean) => (reads.failing = failing),
    hold: (method: string) => holding.add(method),
    release: (method: string) => {
      holding.delete(method);
      held[method].splice(0).forEach((resume) => resume());
    },
  };
}

interface RenderOptions {
  permissions?: string[];
  status?: Appointment["status"];
  generatesCommission?: boolean;
}

function renderRecord({ permissions = WRITER, status = "in_progress", generatesCommission }: RenderOptions = {}) {
  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
  const onFinalized = jest.fn();
  const view = renderWithProviders(
    <SessionRecord
      appointment={appointment({ status, professional_name: "Bia Costa", generates_commission: generatesCommission })}
      onFinalized={onFinalized}
    />,
    { permissions, timezone: "America/Sao_Paulo" },
  );
  return { user, onFinalized, ...view };
}

function remountRecord(client: QueryClient) {
  return render(
    <QueryClientProvider client={client}>
      <ClinicTimezoneProvider timezone="America/Sao_Paulo">
        <PermissionsProvider permissions={WRITER}>
          <SessionRecord appointment={appointment({ status: "in_progress" })} onFinalized={jest.fn()} />
        </PermissionsProvider>
      </ClinicTimezoneProvider>
    </QueryClientProvider>,
  );
}

function leaveIsWarned(): boolean {
  const event = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
}

async function notesField() {
  return screen.findByRole("textbox", { name: /Evolução clínica/ });
}

function saveStatus() {
  const record = screen.getByRole("region", { name: "Registro do atendimento" });
  return within(record);
}

beforeEach(() => {
  jest.useFakeTimers({ advanceTimers: true, now: new Date("2026-10-08T13:12:00Z") });
});

afterEach(() => {
  jest.useRealTimers();
  restoreImageDecoding();
  restoreXhr();
});

describe("registro do atendimento com salvamento automático", () => {
  it("ao sair do campo cria o rascunho sem corpo e salva os três campos, e o que se digita durante o envio vira um segundo envio sem ser sobrescrito", async () => {
    const api = serveRecordApi();
    api.hold("PUT");
    const { user } = renderRecord();

    await user.type(await notesField(), "Pele oleosa");
    await user.tab();

    expect(await saveStatus().findByText("Salvando…")).toBeInTheDocument();
    await waitFor(() => expect(api.writes().map(({ method }) => method)).toEqual(["POST", "PUT"]));

    await user.type(await notesField(), " na zona T");
    await user.tab();
    api.release("PUT");

    expect(await saveStatus().findByText("Salvo às 10:12")).toBeInTheDocument();
    expect(await notesField()).toHaveValue("Pele oleosa na zona T");
    expect(api.writes()).toEqual([
      { method: "POST", path: `${API}/appointments/a1/records`, body: undefined },
      {
        method: "PUT",
        path: `${API}/records/r1`,
        body: { notes: "Pele oleosa", skin_observations: [], applied_products: [] },
      },
      {
        method: "PUT",
        path: `${API}/records/r1`,
        body: { notes: "Pele oleosa na zona T", skin_observations: [], applied_products: [] },
      },
    ]);
  });

  it("salva observação de pele e produto sugerido pela clínica com a evolução vazia como nula", async () => {
    const api = serveRecordApi({ record: draft() });
    const { user } = renderRecord();
    const observation = SKIN_OBSERVATION_OPTIONS[0];

    await user.click(await screen.findByRole("button", { name: observation }));
    await user.type(screen.getByRole("combobox", { name: "Produtos aplicados" }), "hial");
    await user.click(await screen.findByRole("option", { name: "Ácido hialurônico" }));
    await user.click(screen.getByRole("button", { name: "Adicionar produto" }));
    await user.tab();

    await waitFor(() =>
      expect(api.writes().at(-1)).toEqual({
        method: "PUT",
        path: `${API}/records/r1`,
        body: { notes: null, skin_observations: [observation], applied_products: ["Ácido hialurônico"] },
      }),
    );
    expect(await saveStatus().findByText("Salvo às 10:12")).toBeInTheDocument();
  });

  it.each([
    ["com a mensagem do servidor", { status: 500, body: { message: "Erro interno." } }, "Erro interno."],
    ["sem rede, com a mensagem de conexão", OFFLINE_REPLY, "Não foi possível falar com o servidor. Verifique a conexão."],
  ])("na falha avisa o motivo %s com nova tentativa, mantém o texto e o aviso ao sair, e a nova tentativa salva o mesmo texto", async (_case, reply, reason) => {
    const api = serveRecordApi({ record: draft() });
    api.failNextUpdate(reply);
    const { user } = renderRecord();

    await user.type(await notesField(), "Pele oleosa");
    await user.tab();

    expect(await saveStatus().findByText(`Não foi possível salvar. ${reason}`)).toBeInTheDocument();
    expect(await notesField()).toHaveValue("Pele oleosa");
    expect(leaveIsWarned()).toBe(true);

    await user.click(saveStatus().getByRole("button", { name: "Tentar de novo" }));

    expect(await saveStatus().findByText("Salvo às 10:12")).toBeInTheDocument();
    expect(saveStatus().queryByText(/Não foi possível salvar/)).not.toBeInTheDocument();
    expect(api.writes().map(({ body }) => (body as { notes: string }).notes)).toEqual(["Pele oleosa", "Pele oleosa"]);
    expect(leaveIsWarned()).toBe(false);
  });

  it("na falha do servidor sem mensagem avisa só que não foi possível salvar, sem uma segunda frase de motivo", async () => {
    const api = serveRecordApi({ record: draft() });
    api.failNextUpdate({ status: 500, body: {} });
    const { user } = renderRecord();

    await user.type(await notesField(), "Pele oleosa");
    await user.tab();

    expect(await saveStatus().findByText("Não foi possível salvar.")).toBeInTheDocument();
    expect(saveStatus().getByRole("button", { name: "Tentar de novo" })).toBeInTheDocument();
  });

  it("registro finalizado em outro lugar trava a tela em somente leitura e mantém o aviso ao sair do texto não salvo", async () => {
    const api = serveRecordApi({ record: draft() });
    api.failNextUpdate(conflictReply());
    const { user } = renderRecord();

    await user.type(await notesField(), "Pele oleosa");
    await user.tab();

    expect(await screen.findByText("Este registro já foi finalizado e ficou somente leitura.")).toBeInTheDocument();
    expect(await notesField()).toBeDisabled();
    expect(await notesField()).toHaveValue("Pele oleosa");
    expect(saveStatus().queryByRole("button", { name: "Tentar de novo" })).not.toBeInTheDocument();
    expect(leaveIsWarned()).toBe(true);
  });

  it("conflito com outro código é falha comum, com nova tentativa e a tela editável", async () => {
    const api = serveRecordApi({ record: draft() });
    api.failNextUpdate(conflictReply("OUTRO_CONFLITO"));
    const { user } = renderRecord();

    await user.type(await notesField(), "Pele oleosa");
    await user.tab();

    expect(await saveStatus().findByRole("button", { name: "Tentar de novo" })).toBeInTheDocument();
    expect(await notesField()).toBeEnabled();
  });

  it("salvar o texto não recarrega o registro nem a linha do tempo e deixa o registro em memória com o texto salvo", async () => {
    const api = serveRecordApi({ record: draft() });
    const { user, client } = renderRecord();

    await user.type(await notesField(), "Pele oleosa");
    await user.tab();

    expect(await saveStatus().findByText("Salvo às 10:12")).toBeInTheDocument();
    await jest.advanceTimersByTimeAsync(0);
    expect(api.recordReads()).toBe(1);
    expect(client.getQueryData(["timeline", "c1", "appointment", "a1"])).toMatchObject({
      id: "r1",
      notes: "Pele oleosa",
    });
  });

  it("registro que chega finalizado ao recarregar com texto ainda por salvar trava a evolução, não envia o texto nem ao sair da tela e mantém o texto e o aviso ao sair", async () => {
    const api = serveRecordApi({ record: draft() });
    const { user, client, unmount } = renderRecord();

    await user.type(await notesField(), "Pele oleosa");
    api.state.record = draft({ status: "finalized", notes: "Evolução finalizada em outra aba" });
    await client.invalidateQueries({ queryKey: ["timeline"] });

    expect(await screen.findByText("Este registro já foi finalizado e ficou somente leitura.")).toBeInTheDocument();
    expect(await notesField()).toBeDisabled();
    expect(await notesField()).toHaveValue("Pele oleosa");
    await jest.advanceTimersByTimeAsync(5_000);
    expect(leaveIsWarned()).toBe(true);

    unmount();
    await jest.advanceTimersByTimeAsync(5_000);
    expect(api.writes()).toEqual([]);
  });

  it("salvar o texto enquanto o registro é recarregado por outro motivo refaz a leitura e mantém na tela a foto nova e o texto salvo", async () => {
    const api = serveRecordApi({ record: draft() });
    const { user, client } = renderRecord();
    const before = await screen.findByRole("region", { name: "Fotos de antes" });

    api.state.record = {
      ...(api.state.record as TimelineEntry),
      photos: [
        { id: "f1", type: "before", url: "https://s3.test/f1.jpg", thumbnail_url: "https://s3.test/f1-t.jpg", created_at: "2026-10-08T13:05:00Z" },
      ],
    };
    api.hold("GET");
    void client.invalidateQueries({ queryKey: ["timeline"] });
    await waitFor(() => expect(api.recordReads()).toBe(2));

    await user.type(await notesField(), "Pele oleosa");
    await user.tab();
    expect(await saveStatus().findByText("Salvo às 10:12")).toBeInTheDocument();
    api.release("GET");

    expect(await within(before).findByRole("img", { name: "Foto antes 1" })).toHaveAttribute("src", "https://s3.test/f1.jpg");
    await waitFor(() =>
      expect(client.getQueryData(["timeline", "c1", "appointment", "a1"])).toMatchObject({ notes: "Pele oleosa" }),
    );
    expect(await notesField()).toHaveValue("Pele oleosa");
    expect(api.recordReads()).toBe(3);
  });

  it("foto que chega depois de sair da tela, antes de o texto pendente terminar de salvar, aparece ao voltar junto com o texto", async () => {
    const api = serveRecordApi({ record: draft() });
    const { user, client, unmount } = renderRecord();
    client.setDefaultOptions({ queries: { ...client.getDefaultOptions().queries, staleTime: PRODUCTION_STALE_TIME } });

    await user.type(await notesField(), "Pele oleosa");
    api.hold("PUT");
    unmount();
    await waitFor(() => expect(api.writes()).toHaveLength(1));

    api.state.record = {
      ...(api.state.record as TimelineEntry),
      photos: [
        { id: "f1", type: "before", url: "https://s3.test/f1.jpg", thumbnail_url: "https://s3.test/f1-t.jpg", created_at: "2026-10-08T13:05:00Z" },
      ],
    };
    await client.invalidateQueries({ queryKey: ["timeline"] });
    api.release("PUT");
    await waitFor(() => expect(client.isMutating()).toBe(0));

    remountRecord(client);

    const before = await screen.findByRole("region", { name: "Fotos de antes" });
    expect(await within(before).findByRole("img", { name: "Foto antes 1" })).toHaveAttribute("src", "https://s3.test/f1.jpg");
    expect(await notesField()).toHaveValue("Pele oleosa");
  });

  it("voltar à tela com o texto ainda salvando espera o salvamento e abre o editor com o texto", async () => {
    const api = serveRecordApi({ record: draft() });
    const { user, client, unmount } = renderRecord();
    client.setDefaultOptions({ queries: { ...client.getDefaultOptions().queries, staleTime: PRODUCTION_STALE_TIME } });

    await user.type(await notesField(), "Pele oleosa");
    api.hold("PUT");
    unmount();
    await waitFor(() => expect(api.writes()).toHaveLength(1));

    remountRecord(client);
    expect(await screen.findByText("Carregando o registro do atendimento")).toBeInTheDocument();
    api.release("PUT");

    expect(await notesField()).toHaveValue("Pele oleosa");
  });

  it("releitura que falha ao voltar à tela mostra o erro com nova tentativa, e a nova tentativa abre o editor com o texto salvo", async () => {
    const api = serveRecordApi({ record: draft() });
    const { user, client, unmount } = renderRecord();
    client.setDefaultOptions({ queries: { ...client.getDefaultOptions().queries, staleTime: PRODUCTION_STALE_TIME } });

    await user.type(await notesField(), "Pele oleosa");
    api.hold("PUT");
    unmount();
    await waitFor(() => expect(api.writes()).toHaveLength(1));
    await client.invalidateQueries({ queryKey: ["timeline"] });
    api.failReads(true);

    remountRecord(client);
    api.release("PUT");

    await jest.advanceTimersByTimeAsync(30_000);
    expect(await screen.findByText("Não foi possível carregar o registro do atendimento")).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: /Evolução clínica/ })).not.toBeInTheDocument();

    api.failReads(false);
    api.hold("GET");
    await user.click(screen.getByRole("button", { name: "Tentar novamente" }));

    expect(await screen.findByRole("button", { name: "Carregando…" })).toBeDisabled();
    expect(screen.getByText("Não foi possível carregar o registro do atendimento")).toBeInTheDocument();
    api.release("GET");

    expect(await notesField()).toHaveValue("Pele oleosa");
  });

  it("voltar à tela sem conexão com o registro desatualizado avisa a falta de conexão sem abrir o editor, e com a conexão de volta abre o editor com o texto salvo", async () => {
    serveRecordApi({ record: draft() });
    const { user, client, unmount } = renderRecord();

    await user.type(await notesField(), "Pele oleosa");
    await user.tab();
    expect(await saveStatus().findByText("Salvo às 10:12")).toBeInTheDocument();
    unmount();
    await client.invalidateQueries({ queryKey: ["timeline"] });

    onlineManager.setOnline(false);
    try {
      remountRecord(client);

      expect(await screen.findByText("Sem conexão com a internet")).toBeInTheDocument();
      expect(screen.getByText("O registro do atendimento aparece quando a conexão voltar.")).toBeInTheDocument();
      expect(screen.queryByRole("textbox", { name: /Evolução clínica/ })).not.toBeInTheDocument();
    } finally {
      onlineManager.setOnline(true);
    }

    expect(await notesField()).toHaveValue("Pele oleosa");
    expect(screen.queryByText("Sem conexão com a internet")).not.toBeInTheDocument();
  });

  it("a evolução aceita no máximo 10.000 caracteres", async () => {
    serveRecordApi({ record: draft() });
    const { user } = renderRecord();

    await user.click(await notesField());
    await user.paste("a".repeat(10_001));

    expect(((await notesField()) as HTMLTextAreaElement).value).toHaveLength(10_000);
  });

  it("ao sair da tela com alteração pendente salva na hora o último texto e tira o aviso ao sair", async () => {
    const api = serveRecordApi({ record: draft() });
    const { user, unmount } = renderRecord();

    await user.type(await notesField(), "Pele oleosa");
    expect(leaveIsWarned()).toBe(true);
    unmount();

    expect(leaveIsWarned()).toBe(false);
    await jest.advanceTimersByTimeAsync(0);
    expect(api.writes()).toEqual([
      {
        method: "PUT",
        path: `${API}/records/r1`,
        body: { notes: "Pele oleosa", skin_observations: [], applied_products: [] },
      },
    ]);
  });
});

describe("fotos do atendimento", () => {
  it("a primeira foto cria o rascunho e aparece nas fotos de antes; se a criação falha, mantém a foto para reenviar", async () => {
    stubImageDecoding("bitmap");
    const api = serveRecordApi();
    api.failNextCreate({ status: 500, body: { message: "Erro interno." } });
    const uploads = installFakeXhr(({ method, url }) => {
      if (method !== "POST" || url !== `${API}/appointments/a1/records/r1/photos`) return { status: 404 };
      api.state.record = {
        ...(api.state.record as TimelineEntry),
        photos: [
          { id: "f1", type: "before", url: "https://s3.test/f1.jpg", thumbnail_url: "https://s3.test/f1-t.jpg", created_at: "2026-10-08T13:05:00Z" },
        ],
      };
      return { status: 201 };
    });
    const { user } = renderRecord();

    const before = await screen.findByRole("region", { name: "Fotos de antes" });
    const record = screen.getByRole("region", { name: "Registro do atendimento" });
    const after = screen.getByRole("region", { name: "Fotos de depois" });
    expect(Boolean(before.compareDocumentPosition(record) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);
    expect(Boolean(record.compareDocumentPosition(after) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);

    const input = before.querySelector<HTMLInputElement>('input[type="file"]')!;
    await user.upload(input, bigFile("IMG_0001.jpg", 500_000));
    await user.click(await within(before).findByRole("button", { name: "Enviar 1 foto(s)" }));

    expect(await within(before).findByRole("alert")).toBeInTheDocument();
    expect(uploads).toEqual([]);

    await user.click(within(before).getByRole("button", { name: "Enviar novamente 1 foto(s)" }));

    expect(await within(before).findByRole("img", { name: "Foto antes 1" })).toHaveAttribute("src", "https://s3.test/f1.jpg");
    expect(api.writes().map(({ method, body }) => [method, body])).toEqual([
      ["POST", undefined],
      ["POST", undefined],
    ]);
    expect(uploads).toHaveLength(1);
    expect(within(after).queryByRole("img")).not.toBeInTheDocument();
  });
});

function finalizeCalls(api: ReturnType<typeof serveRecordApi>) {
  return api.sent.filter(({ path }) => path.endsWith("/finalize"));
}

async function requestFinalize(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole("button", { name: "Finalizar atendimento" }));
}

async function confirmFinalize(user: ReturnType<typeof userEvent.setup>) {
  const dialog = await screen.findByRole("dialog", { name: "Finalizar atendimento" });
  await user.click(within(dialog).getByRole("button", { name: "Finalizar atendimento" }));
}

const SAVED_NOTES = draft({ notes: "Pele oleosa na zona T" });

const EARLIER_ADDENDUM = {
  id: "ad1",
  clinical_record_id: "r1",
  author_id: "u2",
  author_name: "Bia Costa",
  notes: "Retorno em 30 dias combinado por telefone",
  created_at: "2026-10-08T14:00:00Z",
};

describe("finalizar o atendimento", () => {
  it("com a evolução só com espaços avisa no campo, sem abrir a confirmação nem chamar a finalização", async () => {
    const api = serveRecordApi({ record: draft() });
    const { user } = renderRecord();

    await user.type(await notesField(), "   ");
    await requestFinalize(user);

    expect(await screen.findByText(NOTES_REQUIRED)).toBeInTheDocument();
    expect(await notesField()).toHaveAttribute("aria-invalid", "true");
    expect(await notesField()).toHaveAccessibleDescription(NOTES_REQUIRED);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await jest.advanceTimersByTimeAsync(5_000);
    expect(finalizeCalls(api)).toEqual([]);
  });

  it.each([
    [true, ["O registro fica somente leitura. Complementos entram por adendo.", "O atendimento é concluído.", "A comissão é lançada para Bia Costa."]],
    [false, ["O registro fica somente leitura. Complementos entram por adendo.", "O atendimento é concluído."]],
    [undefined, ["O registro fica somente leitura. Complementos entram por adendo.", "O atendimento é concluído."]],
  ])("a confirmação com o agendamento gerando comissão = %s avisa o que acontece ao finalizar", async (generatesCommission, lines) => {
    serveRecordApi({ record: SAVED_NOTES });
    const { user } = renderRecord({ generatesCommission });

    await requestFinalize(user);

    const dialog = await screen.findByRole("dialog", { name: "Finalizar atendimento" });
    expect(within(dialog).getAllByRole("paragraph").map((line) => line.textContent)).toEqual(lines);
  });

  it("sem rascunho cria o registro e envia o texto pendente antes de finalizar, e nada mais é salvo depois, nem ao sair da tela", async () => {
    const api = serveRecordApi();
    const { user, onFinalized, unmount } = renderRecord();

    await user.type(await notesField(), "Pele oleosa");
    await requestFinalize(user);
    await confirmFinalize(user);

    await waitFor(() => expect(onFinalized).toHaveBeenCalledWith(expect.objectContaining({ id: "r1", status: "finalized" })));
    await jest.advanceTimersByTimeAsync(5_000);
    unmount();
    await jest.advanceTimersByTimeAsync(5_000);

    expect(api.writes()).toEqual([
      { method: "POST", path: `${API}/appointments/a1/records`, body: undefined },
      {
        method: "PUT",
        path: `${API}/records/r1`,
        body: { notes: "Pele oleosa", skin_observations: [], applied_products: [] },
      },
      { method: "POST", path: `${API}/records/r1/finalize`, body: undefined },
    ]);
  });

  it("com um salvamento em andamento e texto novo depois dele, espera o envio, manda o texto novo e só então finaliza", async () => {
    const api = serveRecordApi({ record: draft() });
    api.hold("PUT");
    const { user, onFinalized } = renderRecord();

    await user.type(await notesField(), "Pele oleosa");
    await user.tab();
    await waitFor(() => expect(api.writes()).toHaveLength(1));
    await user.type(await notesField(), " na zona T");
    await requestFinalize(user);
    await confirmFinalize(user);
    await jest.advanceTimersByTimeAsync(0);
    expect(finalizeCalls(api)).toEqual([]);

    api.release("PUT");

    await waitFor(() => expect(onFinalized).toHaveBeenCalled());
    expect(api.writes().map(({ method, path, body }) => [method, path, (body as { notes?: string } | undefined)?.notes])).toEqual([
      ["PUT", `${API}/records/r1`, "Pele oleosa"],
      ["PUT", `${API}/records/r1`, "Pele oleosa na zona T"],
      ["POST", `${API}/records/r1/finalize`, undefined],
    ]);
  });

  it("quando a API recusa por falta de evolução, avisa no campo, mantém o texto e volta a salvar sozinho", async () => {
    const api = serveRecordApi({ record: SAVED_NOTES });
    api.answerNextFinalize(() => ({ status: 422, body: notesRequiredReply() }));
    const { user, onFinalized } = renderRecord();

    await requestFinalize(user);
    await confirmFinalize(user);

    expect(await screen.findByText(NOTES_REQUIRED)).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(await notesField()).toHaveValue("Pele oleosa na zona T");
    expect(onFinalized).not.toHaveBeenCalled();

    await user.type(await notesField(), " e sensível");
    await jest.advanceTimersByTimeAsync(1_500);

    await waitFor(() =>
      expect(api.writes().at(-1)).toEqual({
        method: "PUT",
        path: `${API}/records/r1`,
        body: { notes: "Pele oleosa na zona T e sensível", skin_observations: [], applied_products: [] },
      }),
    );
  });

  it.each<[string, () => Reply, string]>([
    [
      "sem conexão",
      () => {
        throw new TypeError("Failed to fetch");
      },
      "Não foi possível falar com o servidor. Verifique a conexão.",
    ],
    [
      "recusada por dado inválido fora da evolução",
      () => ({
        status: 422,
        body: { error: true, code: "VALIDATION_ERROR", message: "Dados inválidos.", details: { appointment_id: ["Agendamento inválido."] } },
      }),
      "Não foi possível finalizar o atendimento. Tente de novo.",
    ],
  ])("a finalização %s mostra o aviso na confirmação aberta, sem finalizar", async (_case, reply, message) => {
    const api = serveRecordApi({ record: SAVED_NOTES });
    api.answerNextFinalize(reply);
    const { user, onFinalized } = renderRecord();

    await requestFinalize(user);
    await confirmFinalize(user);

    const dialog = await screen.findByRole("dialog", { name: "Finalizar atendimento" });
    expect(await within(dialog).findByText(message)).toBeInTheDocument();
    expect(screen.queryByText("Dados inválidos.")).not.toBeInTheDocument();
    expect(onFinalized).not.toHaveBeenCalled();
  });

  it("registro já finalizado em outro lugar ao finalizar trava a tela em somente leitura, sem o botão, com os adendos", async () => {
    const api = serveRecordApi({ record: SAVED_NOTES });
    api.answerNextFinalize(() => {
      api.state.record = { ...SAVED_NOTES, status: "finalized", addenda: [EARLIER_ADDENDUM] };
      return conflictReply();
    });
    const { user, onFinalized } = renderRecord();

    await requestFinalize(user);
    await confirmFinalize(user);

    expect(await screen.findByText(EARLIER_ADDENDUM.notes)).toBeInTheDocument();
    expect(await notesField()).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Finalizar atendimento" })).not.toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(onFinalized).not.toHaveBeenCalled();
  });

  it("no atendimento concluído mostra o registro só leitura, sem finalizar, e o adendo novo entra na lista", async () => {
    const api = serveRecordApi({ record: { ...SAVED_NOTES, status: "finalized", addenda: [EARLIER_ADDENDUM] } });
    const { user } = renderRecord({ status: "completed" });

    expect(await notesField()).toBeDisabled();
    expect(screen.getByText(EARLIER_ADDENDUM.notes)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Finalizar atendimento" })).not.toBeInTheDocument();

    await user.type(screen.getByRole("textbox", { name: "Adendos" }), "Paciente relatou leve ardência");
    await user.click(screen.getByRole("button", { name: "Adicionar adendo" }));

    expect(await screen.findByText("Paciente relatou leve ardência")).toBeInTheDocument();
    expect(api.writes()).toEqual([
      { method: "POST", path: `${API}/records/r1/addenda`, body: { notes: "Paciente relatou leve ardência" } },
    ]);
  });

  it("enquanto o adendo é enviado o botão mostra Adicionando... desabilitado e volta a Adicionar adendo quando o servidor responde", async () => {
    const api = serveRecordApi({ record: { ...SAVED_NOTES, status: "finalized" } });
    api.hold("POST");
    const { user } = renderRecord({ status: "completed" });

    await user.type(await screen.findByRole("textbox", { name: "Adendos" }), "Paciente relatou leve ardência");
    await user.click(screen.getByRole("button", { name: "Adicionar adendo" }));

    expect(await screen.findByRole("button", { name: "Adicionando..." })).toBeDisabled();

    api.release("POST");

    expect(await screen.findByRole("button", { name: "Adicionar adendo" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Adicionando..." })).not.toBeInTheDocument();
  });
});

describe("sugestões de produto", () => {
  it("sugere primeiro o histórico da paciente e depois o vocabulário da clínica, sem repetir nem trazer este atendimento, com uma busca só ao abrir", async () => {
    const api = serveRecordApi({
      record: draft({ applied_products: ["Bioestimulador"] }),
      history: [
        draft({ id: "r0", appointment_id: "a0", date: "2026-10-01T13:00:00Z", applied_products: ["Toxina", "ácido hialurônico"], status: "finalized" }),
      ],
      clinicProducts: ["Ácido hialurônico", "Vitamina C"],
    });
    const { user } = renderRecord();

    await user.click(await screen.findByRole("combobox", { name: "Produtos aplicados" }));

    await waitFor(() =>
      expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual([
        "Toxina",
        "ácido hialurônico",
        "Vitamina C",
      ]),
    );

    await user.type(await notesField(), "Pele oleosa");
    await user.tab();
    expect(await saveStatus().findByText("Salvo às 10:12")).toBeInTheDocument();
    await jest.advanceTimersByTimeAsync(0);
    expect(api.historyReads()).toBe(1);
  });
});
