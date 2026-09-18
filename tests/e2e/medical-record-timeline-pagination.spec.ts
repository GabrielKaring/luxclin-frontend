import { expect, test, type Locator, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { apiError } from "./fixtures/proxy-mock";
import { IDS } from "./stub/fixtures";

// A linha do tempo do prontuário é lida em páginas de 20 atendimentos: a tela
// abre com a primeira página, "Carregar mais" acrescenta a seguinte e o contador
// anuncia o total do servidor. O prontuário do atendimento aberto é buscado pelo
// filtro do próprio atendimento, não procurado nas páginas já carregadas.

const TIMELINE_PATH = `/api/proxy/api/v1/clients/${IDS.client}/timeline`;
const PAGE_SIZE = 20;

type Entry = {
  id: string;
  appointment_id: string;
  date: string;
  procedure_name: string;
  professional_name: string;
  notes_summary: string;
  notes: string;
  skin_observations: string[];
  applied_products: string[];
  status: "draft" | "finalized";
  photos: never[];
  addenda: never[];
};

function suffix(index: number): string {
  return String(index).padStart(2, "0");
}

/** Data do atendimento nº `index`: nº 1 é o mais recente, um dia por posição. */
function dateFor(index: number): string {
  // Datetime ISO em UTC, como o backend entrega. 17:00Z = 14:00 em
  // America/Sao_Paulo: um dia por atendimento, sem virada de dia.
  const day = new Date(Date.UTC(2026, 6, 15, 17) - (index - 1) * 86_400_000);
  return day.toISOString();
}

function entry(index: number, overrides: Partial<Entry> = {}): Entry {
  return {
    id: `eeeeeeee-eeee-4eee-8eee-eeeeeeeeee${suffix(index)}`,
    appointment_id: `dddddddd-dddd-4ddd-8ddd-dddddddddd${suffix(index)}`,
    date: dateFor(index),
    procedure_name: `Sessão ${suffix(index)}`,
    professional_name: "Dra. E2E",
    notes_summary: `Resumo da sessão ${suffix(index)}.`,
    notes: `Resumo da sessão ${suffix(index)}.`,
    skin_observations: [],
    applied_products: [],
    status: "finalized",
    photos: [],
    addenda: [],
    ...overrides,
  };
}

/** Histórico com `count` atendimentos, do mais recente para o mais antigo. */
function history(count: number): Entry[] {
  return Array.from({ length: count }, (_, index) => entry(index + 1));
}

type TimelineServer = {
  /** Query string de cada requisição recebida, na ordem. */
  readonly requests: URLSearchParams[];
  /** Faz as requisições de página seguinte (page > 1) responderem erro. */
  failNextPages: boolean;
  /** Atraso artificial antes de responder uma página seguinte. */
  nextPageDelayMs: number;
  /** Resposta fixa do filtro por atendimento; sem ela, deriva do histórico. */
  recordForAppointment?: Entry[];
};

/**
 * Linha do tempo paginada de verdade: honra `page`/`per_page`, calcula
 * `last_page` e devolve `total` do histórico inteiro. Com `appointment_id`,
 * responde só o prontuário daquele atendimento — como o backend.
 */
async function serveTimeline(page: Page, entries: Entry[]): Promise<TimelineServer> {
  const server: TimelineServer = {
    requests: [],
    failNextPages: false,
    nextPageDelayMs: 0,
  };

  await page.route(
    (url) => url.pathname === TIMELINE_PATH,
    async (route) => {
      if (route.request().method() !== "GET") return route.fallback();

      const params = new URL(route.request().url()).searchParams;
      server.requests.push(params);

      const json = (body: unknown, status = 200) =>
        route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });

      const appointmentId = params.get("appointment_id");
      if (appointmentId !== null) {
        const data =
          server.recordForAppointment ??
          entries.filter((item) => item.appointment_id === appointmentId);
        return json({
          data,
          meta: { current_page: 1, last_page: 1, per_page: 1, total: data.length },
        });
      }

      const perPage = Number(params.get("per_page") ?? PAGE_SIZE);
      const current = Number(params.get("page") ?? 1);

      if (current > 1) {
        if (server.failNextPages) {
          return json(apiError("SERVER_ERROR", "Erro interno."), 500);
        }
        if (server.nextPageDelayMs) {
          await new Promise((resolve) => setTimeout(resolve, server.nextPageDelayMs));
        }
      }

      return json({
        data: entries.slice((current - 1) * perPage, current * perPage),
        meta: {
          current_page: current,
          last_page: Math.max(1, Math.ceil(entries.length / perPage)),
          per_page: perPage,
          total: entries.length,
        },
      });
    },
  );

  return server;
}

function recordsUrl(appointment?: string): string {
  const query = appointment ? `?appointment=${appointment}` : "";
  return `/patients/${IDS.client}/records${query}`;
}

const cards = (page: Page): Locator => page.getByRole("article");

const card = (page: Page, procedure: string): Locator =>
  cards(page).filter({ hasText: procedure });

const loadMoreButton = (page: Page): Locator =>
  page.getByRole("button", { name: "Carregar mais", exact: true });

const loadingButton = (page: Page): Locator =>
  page.getByRole("button", { name: "Carregando…", exact: true });

const retryMoreButton = (page: Page): Locator =>
  page.getByRole("button", { name: "Tentar novamente", exact: true });

const paginationError = (page: Page): Locator =>
  page.getByText("Não foi possível carregar mais atendimentos.");

const drawer = (page: Page): Locator => page.getByRole("dialog", { name: "Prontuário da sessão" });

const notesField = (page: Page): Locator => drawer(page).getByLabel("Evolução clínica *");

/** Requisições de página da lista (descarta a busca pelo atendimento atual). */
function listRequests(server: TimelineServer): URLSearchParams[] {
  return server.requests.filter((params) => params.get("appointment_id") === null);
}

async function openTimeline(
  page: Page,
  entries: Entry[],
  appointment?: string,
): Promise<TimelineServer> {
  const server = await serveTimeline(page, entries);
  await page.goto(recordsUrl(appointment));
  return server;
}

async function openDrawer(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Prontuário" }).click();
  await expect(drawer(page)).toBeVisible();
}

// ---------------------------------------------------------------------------
// Primeira página
// ---------------------------------------------------------------------------

test.describe("histórico do prontuário — primeira página", () => {
  test("a tela abre com os vinte atendimentos mais recentes", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    const server = await openTimeline(page, history(45));

    await expect(cards(page)).toHaveCount(PAGE_SIZE);
    await expect(card(page, "Sessão 01")).toBeVisible();
    await expect(card(page, "Sessão 20")).toBeVisible();
    await expect(card(page, "Sessão 21")).toHaveCount(0);
    expect(listRequests(server)).toHaveLength(1);
    expect(listRequests(server)[0].get("per_page")).toBe("20");
    expect(listRequests(server)[0].get("page")).toBe("1");
  });

  test("o contador anuncia o total do servidor, não os cartões carregados", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page, history(45));

    await expect(page.getByRole("tab", { name: /Histórico\s*45/ })).toBeVisible();
    await expect(cards(page)).toHaveCount(PAGE_SIZE);
  });

  test("histórico que cabe numa página só não oferece carregar mais", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page, history(3));

    await expect(page.getByRole("tab", { name: /Histórico\s*3/ })).toBeVisible();
    await expect(loadMoreButton(page)).toHaveCount(0);
  });

  test("histórico com exatamente uma página cheia não oferece carregar mais", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page, history(PAGE_SIZE));

    await expect(cards(page)).toHaveCount(PAGE_SIZE);
    await expect(loadMoreButton(page)).toHaveCount(0);
  });

  test("paciente sem atendimento algum continua no estado vazio", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page, []);

    await expect(page.getByText("Nenhum atendimento registrado ainda")).toBeVisible();
    await expect(loadMoreButton(page)).toHaveCount(0);
  });
});

// ---------------------------------------------------------------------------
// Carregar mais
// ---------------------------------------------------------------------------

test.describe("histórico do prontuário — carregar mais", () => {
  test("carregar mais acrescenta a página seguinte sem perder os cartões anteriores", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const server = await openTimeline(page, history(45));
    await expect(cards(page)).toHaveCount(PAGE_SIZE);

    await loadMoreButton(page).click();

    await expect(cards(page)).toHaveCount(2 * PAGE_SIZE);
    await expect(card(page, "Sessão 01")).toBeVisible();
    await expect(card(page, "Sessão 21")).toBeVisible();
    expect(listRequests(server).map((params) => params.get("page"))).toEqual(["1", "2"]);
  });

  test("o contador segue no total do servidor depois de carregar outra página", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page, history(45));
    await expect(page.getByRole("tab", { name: /Histórico\s*45/ })).toBeVisible();

    await loadMoreButton(page).click();
    await expect(cards(page)).toHaveCount(2 * PAGE_SIZE);

    await expect(page.getByRole("tab", { name: /Histórico\s*45/ })).toBeVisible();
  });

  test("o botão desaparece quando a última página chega", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page, history(45));

    await loadMoreButton(page).click();
    await expect(cards(page)).toHaveCount(2 * PAGE_SIZE);
    await loadMoreButton(page).click();

    await expect(cards(page)).toHaveCount(45);
    await expect(card(page, "Sessão 45")).toBeVisible();
    await expect(loadMoreButton(page)).toHaveCount(0);
  });

  test("histórico múltiplo do tamanho da página não oferece uma página vazia a mais", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page, history(2 * PAGE_SIZE));

    await loadMoreButton(page).click();

    await expect(cards(page)).toHaveCount(2 * PAGE_SIZE);
    await expect(loadMoreButton(page)).toHaveCount(0);
  });

  test("a busca em curso avisa que está carregando e recusa um segundo disparo", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const server = await openTimeline(page, history(45));
    await expect(cards(page)).toHaveCount(PAGE_SIZE);
    server.nextPageDelayMs = 2_000;

    await loadMoreButton(page).click();

    await expect(loadingButton(page)).toBeDisabled();
    await expect(loadMoreButton(page)).toHaveCount(0);
    // Insistir no botão enquanto a página vem não pode virar uma segunda busca.
    await loadingButton(page).click({ force: true });

    await expect(cards(page)).toHaveCount(2 * PAGE_SIZE);
    expect(listRequests(server).filter((params) => params.get("page") === "2")).toHaveLength(1);
  });

  test("os atendimentos já na tela permanecem durante a busca da página seguinte", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const server = await openTimeline(page, history(45));
    await expect(cards(page)).toHaveCount(PAGE_SIZE);
    server.nextPageDelayMs = 2_000;

    await loadMoreButton(page).click();
    await expect(loadingButton(page)).toBeVisible();

    await expect(cards(page)).toHaveCount(PAGE_SIZE);
    await expect(card(page, "Sessão 01")).toBeVisible();
    await expect(page.getByText("Carregando histórico")).toHaveCount(0);
  });
});

// ---------------------------------------------------------------------------
// Falha ao carregar mais
// ---------------------------------------------------------------------------

test.describe("histórico do prontuário — falha ao carregar mais", () => {
  test("a falha preserva os atendimentos já carregados e explica o problema", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const server = await openTimeline(page, history(45));
    await expect(cards(page)).toHaveCount(PAGE_SIZE);
    server.failNextPages = true;

    await loadMoreButton(page).click();

    await expect(paginationError(page)).toBeVisible();
    await expect(cards(page)).toHaveCount(PAGE_SIZE);
    await expect(card(page, "Sessão 01")).toBeVisible();
    await expect(page.getByRole("tab", { name: /Histórico\s*45/ })).toBeVisible();
  });

  test("a falha da página seguinte não vira a tela de erro do histórico", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const server = await openTimeline(page, history(45));
    await expect(cards(page)).toHaveCount(PAGE_SIZE);
    server.failNextPages = true;

    await loadMoreButton(page).click();
    await expect(paginationError(page)).toBeVisible();

    await expect(
      page.getByRole("heading", { name: "Não foi possível carregar o histórico" }),
    ).toHaveCount(0);
    await expect(page.getByText("Nenhum atendimento registrado ainda")).toHaveCount(0);
  });

  test("a falha troca o rótulo do botão por uma nova tentativa", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    const server = await openTimeline(page, history(45));
    await expect(cards(page)).toHaveCount(PAGE_SIZE);
    server.failNextPages = true;

    await loadMoreButton(page).click();

    await expect(retryMoreButton(page)).toBeEnabled();
    await expect(loadMoreButton(page)).toHaveCount(0);
  });

  test("nova tentativa depois da falha traz a página que faltava", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    const server = await openTimeline(page, history(45));
    await expect(cards(page)).toHaveCount(PAGE_SIZE);
    server.failNextPages = true;
    await loadMoreButton(page).click();
    await expect(retryMoreButton(page)).toBeEnabled();

    server.failNextPages = false;
    await retryMoreButton(page).click();

    await expect(cards(page)).toHaveCount(2 * PAGE_SIZE);
    await expect(card(page, "Sessão 21")).toBeVisible();
    await expect(paginationError(page)).toHaveCount(0);
    await expect(loadMoreButton(page)).toBeEnabled();
  });

  test("nova tentativa que falha de novo mantém o aviso e o botão acionável", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const server = await openTimeline(page, history(45));
    await expect(cards(page)).toHaveCount(PAGE_SIZE);
    server.failNextPages = true;
    await loadMoreButton(page).click();
    await expect(retryMoreButton(page)).toBeEnabled();

    await retryMoreButton(page).click();

    await expect(paginationError(page)).toBeVisible();
    await expect(retryMoreButton(page)).toBeEnabled();
    await expect(cards(page)).toHaveCount(PAGE_SIZE);
  });

  test("paciente que deixa de ser alcançável na página seguinte não apaga o histórico da tela", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "professional" });
    const entries = history(45);
    await serveTimeline(page, entries);
    // A segunda página responde 404: o mesmo status que, na primeira carga,
    // significa paciente inexistente.
    await page.route(
      (url) => url.pathname === TIMELINE_PATH && url.searchParams.get("page") === "2",
      async (route) =>
        route.fulfill({
          status: 404,
          contentType: "application/json",
          body: JSON.stringify(apiError("NOT_FOUND", "Cliente não encontrado.")),
        }),
    );
    await page.goto(recordsUrl());
    await expect(cards(page)).toHaveCount(PAGE_SIZE);

    await loadMoreButton(page).click();

    await expect(paginationError(page)).toBeVisible();
    await expect(page.getByRole("heading", { name: "Paciente não encontrado" })).toHaveCount(0);
    await expect(cards(page)).toHaveCount(PAGE_SIZE);
  });
});

// ---------------------------------------------------------------------------
// Prontuário do atendimento aberto
// ---------------------------------------------------------------------------

test.describe("prontuário do atendimento — busca pelo próprio atendimento", () => {
  // Atendimento nº 31: fica na segunda página do histórico, fora do que a tela
  // carrega ao abrir.
  const RETROACTIVE = entry(31, {
    id: IDS.recordDraft,
    appointment_id: IDS.appointmentDraft,
    status: "draft",
    notes: "Rascunho aberto num atendimento antigo.",
    notes_summary: "Rascunho aberto num atendimento antigo.",
  });

  function historyWithRetroactiveDraft(): Entry[] {
    const entries = history(45);
    entries[30] = RETROACTIVE;
    return entries;
  }

  test("o prontuário é pedido pelo filtro do atendimento, sem varrer o histórico", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const server = await openTimeline(
      page,
      historyWithRetroactiveDraft(),
      RETROACTIVE.appointment_id,
    );
    await expect(cards(page)).toHaveCount(PAGE_SIZE);

    const scoped = server.requests.filter(
      (params) => params.get("appointment_id") === RETROACTIVE.appointment_id,
    );
    expect(scoped).toHaveLength(1);
    expect(scoped[0].get("per_page")).toBe("1");
    expect(listRequests(server).map((params) => params.get("page"))).toEqual(["1"]);
  });

  test("o rascunho de um atendimento fora da primeira página reabre para edição", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page, historyWithRetroactiveDraft(), RETROACTIVE.appointment_id);
    await expect(cards(page)).toHaveCount(PAGE_SIZE);
    // O atendimento do rascunho não está entre os cartões carregados.
    await expect(card(page, "Sessão 31")).toHaveCount(0);

    await openDrawer(page);

    await expect(notesField(page)).toHaveValue("Rascunho aberto num atendimento antigo.");
    await expect(drawer(page).getByRole("button", { name: "Salvar alterações" })).toBeVisible();
    await expect(drawer(page).getByRole("button", { name: "Finalizar" })).toBeVisible();
  });

  test("salvar o rascunho retroativo atualiza o registro existente em vez de criar outro", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const calls: string[] = [];
    page.on("request", (request) => {
      const { pathname } = new URL(request.url());
      if (pathname.startsWith("/api/proxy/")) calls.push(`${request.method()} ${pathname}`);
    });
    await openTimeline(page, historyWithRetroactiveDraft(), RETROACTIVE.appointment_id);
    await openDrawer(page);

    await notesField(page).fill("Evolução revisada do atendimento antigo.");
    await drawer(page).getByRole("button", { name: "Salvar alterações" }).click();
    await expect(page.getByText("Prontuário atualizado.")).toBeVisible();

    expect(calls).toContain(`PUT /api/proxy/api/v1/records/${RETROACTIVE.id}`);
    expect(
      calls.filter((call) =>
        call.startsWith(`POST /api/proxy/api/v1/appointments/${RETROACTIVE.appointment_id}/records`),
      ),
    ).toHaveLength(0);
  });

  test("atendimento sem prontuário abre o formulário em branco", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    const fresh = IDS.appointmentInProgress;
    await openTimeline(page, history(45), fresh);
    await expect(cards(page)).toHaveCount(PAGE_SIZE);

    await openDrawer(page);

    await expect(notesField(page)).toHaveValue("");
    await expect(drawer(page).getByRole("button", { name: "Salvar prontuário" })).toBeVisible();
    await expect(drawer(page).getByRole("button", { name: "Finalizar" })).toHaveCount(0);
  });

  test("prontuário de outro atendimento devolvido pelo filtro é tratado como inexistente", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const fresh = IDS.appointmentInProgress;
    const server = await serveTimeline(page, history(45));
    // Filtro honrado na aparência, mas o registro pertence a outro atendimento.
    server.recordForAppointment = [RETROACTIVE];
    await page.goto(recordsUrl(fresh));
    await expect(cards(page)).toHaveCount(PAGE_SIZE);

    await openDrawer(page);

    await expect(notesField(page)).toHaveValue("");
    await expect(drawer(page).getByRole("button", { name: "Salvar prontuário" })).toBeVisible();
  });

  test("registro de outro atendimento não é sobrescrito ao salvar o prontuário atual", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const fresh = IDS.appointmentInProgress;
    const calls: string[] = [];
    page.on("request", (request) => {
      const { pathname } = new URL(request.url());
      if (pathname.startsWith("/api/proxy/")) calls.push(`${request.method()} ${pathname}`);
    });
    const server = await serveTimeline(page, history(45));
    server.recordForAppointment = [RETROACTIVE];
    await page.goto(recordsUrl(fresh));
    await openDrawer(page);

    await notesField(page).fill("Evolução do atendimento de hoje.");
    await drawer(page).getByRole("button", { name: "Salvar prontuário" }).click();
    await expect(page.getByText("Prontuário salvo.")).toBeVisible();

    expect(calls).toContain(`POST /api/proxy/api/v1/appointments/${fresh}/records`);
    expect(calls).not.toContain(`PUT /api/proxy/api/v1/records/${RETROACTIVE.id}`);
  });
});
