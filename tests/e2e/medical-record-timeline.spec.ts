import { expect, test, type Locator, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { apiError } from "./fixtures/proxy-mock";
import { IDS } from "./stub/fixtures";

const RECORDS_URL = `/patients/${IDS.client}/records`;
const TIMELINE_URL_PATH = `/api/proxy/api/v1/clients/${IDS.client}/timeline`;

// PNG 1x1 em data URL: as fotos ficam auto-contidas, sem I/O de rede.
const PIXEL_PNG =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

type PhotoType = "before" | "after";

type Photo = {
  id: string;
  type: PhotoType;
  url: string;
  thumbnail_url: string;
  created_at: string;
};

type Entry = {
  id: string;
  appointment_id: string;
  date: string;
  procedure_name: string | null;
  professional_name: string | null;
  notes_summary: string | null;
  notes: string;
  skin_observations: string[];
  applied_products: string[];
  status: "draft" | "finalized";
  photos: Photo[];
  addenda: Addendum[];
};

type Addendum = {
  id: string;
  clinical_record_id: string;
  author_id: string;
  author_name?: string | null;
  notes: string;
  created_at: string;
};

const PROCEDURE = "Limpeza de Pele";
const PROFESSIONAL = "Helena Prado";

const SUMMARY = "Sessão inicial de limpeza de pele.";
const FULL_NOTES =
  "Sessão inicial de limpeza de pele. Extração de comedões na zona T e máscara calmante ao final.";
const NOTES_TAIL = "Extração de comedões na zona T e máscara calmante ao final.";

function photo(id: string, type: PhotoType): Photo {
  return {
    id,
    type,
    url: PIXEL_PNG,
    thumbnail_url: PIXEL_PNG,
    created_at: "2026-07-01T10:00:00",
  };
}

/** Sequência de fotos de um mesmo tipo, com ids distintos. */
function photosOf(type: PhotoType, count: number): Photo[] {
  return Array.from({ length: count }, (_, index) => photo(`${type}-${index + 1}`, type));
}

function entry(overrides: Partial<Entry> = {}): Entry {
  return {
    id: IDS.record,
    appointment_id: IDS.appointment,
    // Contrato do backend: datetime ISO em UTC. 17:30Z = 14:30 em
    // America/Sao_Paulo, o fuso do runner.
    date: "2026-07-01T17:30:00.000000Z",
    procedure_name: PROCEDURE,
    professional_name: PROFESSIONAL,
    notes_summary: SUMMARY,
    notes: SUMMARY,
    skin_observations: [],
    applied_products: [],
    status: "finalized",
    photos: [],
    addenda: [],
    ...overrides,
  };
}

/** O mesmo atendimento, porém sem as chaves das relações não carregadas. */
function entryWithoutLoadedRelations(): Entry {
  const payload: Record<string, unknown> = { ...entry() };
  delete payload.photos;
  delete payload.addenda;
  return payload as unknown as Entry;
}

/** Atendimento sem as chaves informadas na resposta do backend. */
function entryWithoutKeys(overrides: Partial<Entry>, keys: (keyof Entry)[]): Entry {
  const payload: Record<string, unknown> = { ...entry(overrides) };
  for (const key of keys) delete payload[key];
  return payload as unknown as Entry;
}

const ADDENDUM_AUTHOR = "Profissional E2E";

/** Adendo no contrato do backend; o id é sempre explícito para distinguir itens. */
function addendum(id: string, overrides: Partial<Addendum> = {}): Addendum {
  return {
    id: `dddddddd-dddd-4ddd-8ddd-ddddddddddd${id}`,
    clinical_record_id: IDS.record,
    author_id: IDS.userProfessional,
    author_name: ADDENDUM_AUTHOR,
    notes: "Paciente orientada a retornar em 30 dias.",
    created_at: "2026-07-02T13:00:00Z",
    ...overrides,
  };
}

/** Adendo entregue sem a chave do autor, e não apenas com ela nula. */
function addendumWithoutAuthorKey(id: string, overrides: Partial<Addendum> = {}): Addendum {
  const payload: Record<string, unknown> = { ...addendum(id, overrides) };
  delete payload.author_name;
  return payload as unknown as Addendum;
}

type TimelineControl = { failing: boolean; delayMs: number; calls: number };

/**
 * Serve a linha do tempo do paciente com os atendimentos do teste. `failing` e
 * `delayMs` são lidos a cada requisição, então o teste pode mudar a resposta
 * entre a carga inicial e uma nova tentativa.
 */
async function serveTimeline(page: Page, entries: Entry[]): Promise<TimelineControl> {
  const control: TimelineControl = { failing: false, delayMs: 0, calls: 0 };

  await page.route(
    (url) => url.pathname === TIMELINE_URL_PATH,
    async (route) => {
      if (route.request().method() !== "GET") return route.fallback();
      control.calls += 1;

      if (control.failing) {
        return route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify(apiError("SERVER_ERROR", "Erro interno.")),
        });
      }
      if (control.delayMs) {
        await new Promise((resolve) => setTimeout(resolve, control.delayMs));
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: entries,
          meta: { current_page: 1, last_page: 1, per_page: 20, total: entries.length },
        }),
      });
    },
  );

  return control;
}

/** Serve a linha do tempo com a resposta de paciente inexistente. */
async function serveMissingPatient(page: Page): Promise<void> {
  await page.route(
    (url) => url.pathname === TIMELINE_URL_PATH,
    async (route) => {
      if (route.request().method() !== "GET") return route.fallback();
      await route.fulfill({
        status: 404,
        contentType: "application/json",
        body: JSON.stringify(apiError("NOT_FOUND", "Cliente não encontrado.")),
      });
    },
  );
}

function card(page: Page, procedure: string): Locator {
  return page.getByRole("article").filter({ hasText: procedure });
}

function thumbnails(scope: Locator): Locator {
  return scope.getByRole("img", { name: /^Foto (antes|depois) \d+$/ });
}

function gallery(page: Page, procedure: string): Locator {
  return page.getByRole("dialog", { name: procedure });
}

function detailsToggle(scope: Locator, label: "ver detalhes" | "ver menos"): Locator {
  return scope.getByRole("button", { name: label, exact: true });
}

/** Contagem de adendos anunciada no cartão, em qualquer quantidade. */
function addendaCounter(scope: Locator): Locator {
  return scope.getByText(/^\d+ adendos?$/);
}

function addendaLabel(scope: Locator): Locator {
  return scope.getByText("Adendos", { exact: true });
}

/** Itens do bloco de adendos, anunciado no cartão como a lista "Adendos". */
function addendaItems(scope: Locator): Locator {
  return scope.getByRole("list", { name: "Adendos" }).getByRole("listitem");
}

/** Nomes de produtos sequenciais e distinguíveis entre si por igualdade exata. */
function products(count: number): string[] {
  return Array.from({ length: count }, (_, index) => `Produto ${String(index + 1).padStart(2, "0")}`);
}

/** Grupo de termos curtos do cartão, identificado pelo próprio rótulo. */
function tagList(scope: Locator, label: string): Locator {
  return scope.getByRole("list", { name: label });
}

function tags(scope: Locator, label: string): Locator {
  return tagList(scope, label).getByRole("listitem");
}

function retryButton(page: Page): Locator {
  return page.getByRole("button", { name: "Tentar novamente" });
}

function timelineErrorTitle(page: Page): Locator {
  return page.getByRole("heading", { name: "Não foi possível carregar o histórico" });
}

/** Abre o prontuário do paciente com a linha do tempo já servida. */
async function openTimeline(page: Page, entries: Entry[]): Promise<TimelineControl> {
  const control = await serveTimeline(page, entries);
  await page.goto(RECORDS_URL);
  return control;
}

// ---------------------------------------------------------------------------
// Cartão do atendimento: procedimento, data e profissional
// ---------------------------------------------------------------------------

test.describe("linha do tempo — identificação do atendimento", () => {
  test("o cartão nomeia o procedimento realizado", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page, [entry()]);

    await expect(card(page, PROCEDURE).getByText(PROCEDURE, { exact: true })).toBeVisible();
  });

  test("o cartão exibe a data do atendimento no formato brasileiro", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page, [entry({ date: "2026-07-01T17:30:00.000000Z" })]);

    await expect(card(page, PROCEDURE).getByText("01/07/2026", { exact: true })).toBeVisible();
  });

  // A data do atendimento chega sempre como datetime; data pura (sem hora) é o
  // formato de outros campos do backend, como o nascimento do cliente. O cartão
  // tolera as duas formas sem trocar o dia.
  test("data sem hora é exibida no dia do calendário, não no dia anterior", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page, [entry({ date: "2026-07-01" })]);

    await expect(card(page, PROCEDURE).getByText("01/07/2026", { exact: true })).toBeVisible();
  });

  test("o cartão destaca o profissional que conduziu o atendimento", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page, [entry()]);

    await expect(card(page, PROCEDURE).getByText(PROFESSIONAL, { exact: true })).toBeVisible();
  });

  test("o profissional em destaque vem acompanhado das iniciais do nome", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page, [entry()]);

    // LuxAvatar: iniciais das duas primeiras palavras do nome, ao lado dele.
    await expect(card(page, PROCEDURE).getByText("HP", { exact: true })).toBeVisible();
  });

  test("atendimento sem profissional informado não exibe destaque vazio", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page, [entry({ professional_name: null })]);

    const target = card(page, PROCEDURE);
    await expect(target).toBeVisible();
    await expect(target.getByText(PROFESSIONAL)).toHaveCount(0);
  });

  test("atendimento sem procedimento informado é apresentado como atendimento", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page, [entry({ procedure_name: null })]);

    await expect(card(page, "Atendimento").getByText("Atendimento", { exact: true })).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Detalhes da sessão: resumo, texto integral e produtos ocultos
// ---------------------------------------------------------------------------

test.describe("linha do tempo — detalhes da sessão", () => {
  const longNotes = entry({ notes_summary: SUMMARY, notes: FULL_NOTES });

  test("o cartão abre no resumo e o controle convida a ver os detalhes", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page, [longNotes]);

    const target = card(page, PROCEDURE);
    await expect(target.getByText(SUMMARY, { exact: true })).toBeVisible();
    await expect.soft(target.getByText(NOTES_TAIL)).toHaveCount(0);
    await expect
      .soft(detailsToggle(target, "ver detalhes"))
      .toHaveAttribute("aria-expanded", "false");
    await expect.soft(detailsToggle(target, "ver menos")).toHaveCount(0);
  });

  test("ver detalhes revela o texto integral e ver menos devolve ao resumo", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page, [longNotes]);

    const target = card(page, PROCEDURE);
    await detailsToggle(target, "ver detalhes").click();

    await expect(target.getByText(FULL_NOTES, { exact: true })).toBeVisible();
    await expect.soft(detailsToggle(target, "ver menos")).toHaveAttribute("aria-expanded", "true");
    await expect.soft(detailsToggle(target, "ver detalhes")).toHaveCount(0);

    await detailsToggle(target, "ver menos").click();

    await expect(target.getByText(SUMMARY, { exact: true })).toBeVisible();
    await expect.soft(target.getByText(NOTES_TAIL)).toHaveCount(0);
    await expect
      .soft(detailsToggle(target, "ver detalhes"))
      .toHaveAttribute("aria-expanded", "false");
  });

  test("um único clique revela o texto integral e os produtos ocultos de uma vez", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page, [
      entry({ notes_summary: SUMMARY, notes: FULL_NOTES, applied_products: products(9) }),
    ]);

    const target = card(page, PROCEDURE);
    const list = tagList(target, "Produtos aplicados");
    await expect(list.getByText("+ 3", { exact: true })).toBeVisible();

    await detailsToggle(target, "ver detalhes").click();

    await expect(target.getByText(FULL_NOTES, { exact: true })).toBeVisible();
    await expect.soft(tags(target, "Produtos aplicados")).toHaveCount(9);
    await expect.soft(list.getByText("Produto 07", { exact: true })).toBeVisible();
    await expect.soft(list.getByText("Produto 09", { exact: true })).toBeVisible();
    await expect.soft(list.getByText(/^\+ \d+$/)).toHaveCount(0);

    await detailsToggle(target, "ver menos").click();

    await expect(target.getByText(SUMMARY, { exact: true })).toBeVisible();
    await expect.soft(tags(target, "Produtos aplicados")).toHaveCount(7);
    await expect.soft(list.getByText("Produto 07", { exact: true })).toHaveCount(0);
    await expect.soft(list.getByText("+ 3", { exact: true })).toBeVisible();
  });

  // Anotação curta: sem texto extra a revelar, quem pede a expansão é a lista de
  // produtos, que sozinha esconderia os excedentes sem nenhuma forma de vê-los.
  test("sessão de anotação curta com produtos além do limite deixa ver os excedentes", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page, [
      entry({ notes_summary: SUMMARY, notes: SUMMARY, applied_products: products(9) }),
    ]);

    const target = card(page, PROCEDURE);
    const list = tagList(target, "Produtos aplicados");
    await expect(detailsToggle(target, "ver detalhes")).toBeVisible();

    await detailsToggle(target, "ver detalhes").click();

    await expect(list.getByText("Produto 07", { exact: true })).toBeVisible();
    await expect.soft(list.getByText("Produto 08", { exact: true })).toBeVisible();
    await expect.soft(list.getByText("Produto 09", { exact: true })).toBeVisible();
    await expect.soft(tags(target, "Produtos aplicados")).toHaveCount(9);
    await expect.soft(list.getByText(/^\+ \d+$/)).toHaveCount(0);
    // O texto da sessão continua legível mesmo sem versão integral distinta.
    await expect.soft(target.getByText(SUMMARY, { exact: true })).toBeVisible();
  });

  test("sessão sem texto extra e dentro do limite de produtos não oferece expansão", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page, [
      entry({ notes_summary: SUMMARY, notes: SUMMARY, applied_products: products(6) }),
    ]);

    const target = card(page, PROCEDURE);
    await expect(target.getByText(SUMMARY, { exact: true })).toBeVisible();
    await expect.soft(detailsToggle(target, "ver detalhes")).toHaveCount(0);
    await expect.soft(detailsToggle(target, "ver menos")).toHaveCount(0);
    await expect.soft(tags(target, "Produtos aplicados")).toHaveCount(6);
  });

  test("expandir um atendimento não expande os demais", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    const other = entry({
      id: IDS.recordNoAddenda,
      appointment_id: IDS.appointmentNoAddenda,
      procedure_name: "Peeling Químico",
      notes_summary: "Peeling superficial.",
      notes: "Peeling superficial. Sem intercorrências durante a neutralização.",
      applied_products: products(9),
    });
    await openTimeline(page, [longNotes, other]);

    await detailsToggle(card(page, PROCEDURE), "ver detalhes").click();

    const untouched = card(page, "Peeling Químico");
    await expect(card(page, PROCEDURE).getByText(FULL_NOTES, { exact: true })).toBeVisible();
    await expect
      .soft(untouched.getByText("Sem intercorrências durante a neutralização."))
      .toHaveCount(0);
    await expect.soft(detailsToggle(untouched, "ver detalhes")).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    await expect
      .soft(tagList(untouched, "Produtos aplicados").getByText("+ 3", { exact: true }))
      .toBeVisible();
  });

  // O backend pode entregar só o resumo quando a anotação integral não foi
  // carregada; a expansão pedida pelos produtos não pode depender do texto.
  test("produtos excedentes ficam alcançáveis mesmo sem anotação integral", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page, [
      entry({ notes_summary: SUMMARY, notes: "", applied_products: products(9) }),
    ]);

    const target = card(page, PROCEDURE);
    const list = tagList(target, "Produtos aplicados");
    await expect(list.getByText("+ 3", { exact: true })).toBeVisible();

    await detailsToggle(target, "ver detalhes").click();

    await expect(list.getByText("Produto 09", { exact: true })).toBeVisible();
    await expect.soft(tags(target, "Produtos aplicados")).toHaveCount(9);
    await expect.soft(list.getByText(/^\+ \d+$/)).toHaveCount(0);
  });
});

// ---------------------------------------------------------------------------
// Miniaturas: no máximo quatro por cartão
// ---------------------------------------------------------------------------

test.describe("linha do tempo — miniaturas das fotos", () => {
  test("atendimento com mais de quatro fotos mostra só quatro miniaturas", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page, [entry({ photos: photosOf("before", 6) })]);

    await expect(thumbnails(card(page, PROCEDURE))).toHaveCount(4);
  });

  test("uma única foto além das miniaturas é anunciada no singular", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page, [entry({ photos: photosOf("before", 5) })]);

    await expect(
      card(page, PROCEDURE).getByRole("button", { name: "+ 1 foto" }),
    ).toBeVisible();
  });

  test("mais de uma foto além das miniaturas é anunciada no plural", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page, [entry({ photos: photosOf("before", 7) })]);

    await expect(
      card(page, PROCEDURE).getByRole("button", { name: "+ 3 fotos" }),
    ).toBeVisible();
  });

  test("atendimento com exatamente quatro fotos não oferece atalho extra", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page, [entry({ photos: photosOf("before", 4) })]);

    const target = card(page, PROCEDURE);
    await expect(thumbnails(target)).toHaveCount(4);
    await expect(target.getByRole("button", { name: /^\+ \d+ foto/ })).toHaveCount(0);
  });

  test("miniaturas são numeradas dentro do próprio tipo de foto", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page, [
      entry({ photos: [...photosOf("before", 2), ...photosOf("after", 1)] }),
    ]);

    const target = card(page, PROCEDURE);
    await expect(target.getByRole("img", { name: "Foto antes 1" })).toBeVisible();
    await expect(target.getByRole("img", { name: "Foto antes 2" })).toBeVisible();
    await expect(target.getByRole("img", { name: "Foto depois 1" })).toBeVisible();
  });

  test("a primeira foto de depois não herda a numeração das fotos de antes", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page, [
      entry({ photos: [...photosOf("before", 2), ...photosOf("after", 1)] }),
    ]);

    await expect(
      card(page, PROCEDURE).getByRole("img", { name: "Foto depois 3" }),
    ).toHaveCount(0);
  });
});

// ---------------------------------------------------------------------------
// Galeria de fotos do atendimento
// ---------------------------------------------------------------------------

test.describe("linha do tempo — galeria de fotos", () => {
  const mixedPhotos = [...photosOf("before", 3), ...photosOf("after", 2)];

  test("o atalho das fotos ocultas abre a galeria do atendimento", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page, [entry({ photos: mixedPhotos })]);

    await card(page, PROCEDURE).getByRole("button", { name: "+ 1 foto" }).click();

    await expect(gallery(page, PROCEDURE)).toBeVisible();
  });

  test("clicar numa miniatura também abre a galeria", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page, [entry({ photos: mixedPhotos })]);

    await card(page, PROCEDURE).getByRole("img", { name: "Foto antes 1" }).click();

    await expect(gallery(page, PROCEDURE)).toBeVisible();
  });

  test("a galeria traz todas as fotos, inclusive as que ficaram fora do cartão", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page, [entry({ photos: mixedPhotos })]);

    await card(page, PROCEDURE).getByRole("button", { name: "+ 1 foto" }).click();

    await expect(thumbnails(gallery(page, PROCEDURE))).toHaveCount(5);
  });

  test("a galeria separa as fotos entre antes e depois", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page, [entry({ photos: mixedPhotos })]);

    await card(page, PROCEDURE).getByRole("button", { name: "+ 1 foto" }).click();

    const open = gallery(page, PROCEDURE);
    await expect(open.getByRole("heading", { name: "Antes" })).toBeVisible();
    await expect(open.getByRole("heading", { name: "Depois" })).toBeVisible();
  });

  test("a galeria omite o grupo que não tem nenhuma foto", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page, [entry({ photos: photosOf("before", 5) })]);

    await card(page, PROCEDURE).getByRole("button", { name: "+ 1 foto" }).click();

    const open = gallery(page, PROCEDURE);
    await expect(open.getByRole("heading", { name: "Antes" })).toBeVisible();
    await expect(open.getByRole("heading", { name: "Depois" })).toHaveCount(0);
  });

  test("a galeria mantém a numeração das fotos por tipo", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page, [
      entry({ photos: [...photosOf("before", 2), ...photosOf("after", 1)] }),
    ]);

    await card(page, PROCEDURE).getByRole("img", { name: "Foto antes 1" }).click();

    const open = gallery(page, PROCEDURE);
    await expect(open.getByRole("img", { name: "Foto antes 2" })).toBeVisible();
    await expect(open.getByRole("img", { name: "Foto depois 1" })).toBeVisible();
  });

  test("atendimento sem fotos não abre galeria alguma", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page, [entry({ photos: [] })]);

    const target = card(page, PROCEDURE);
    await expect(target.getByText("Sem fotos")).toBeVisible();
    await expect(gallery(page, PROCEDURE)).toHaveCount(0);
  });

  test("atendimento entregue sem as chaves de fotos segue na linha do tempo", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    // O backend serializa fotos e adendos por relação carregada: quando não
    // foram carregados, as chaves simplesmente não vêm na resposta.
    await openTimeline(page, [entryWithoutLoadedRelations()]);

    const target = card(page, PROCEDURE);
    await expect(target).toBeVisible();
    await expect.soft(target.getByText("01/07/2026")).toBeVisible();
    await expect.soft(target.getByText("Sem fotos")).toBeVisible();
    await expect.soft(thumbnails(target)).toHaveCount(0);
    await expect.soft(gallery(page, PROCEDURE)).toHaveCount(0);
  });
});

// ---------------------------------------------------------------------------
// Falha ao carregar a linha do tempo
// ---------------------------------------------------------------------------

test.describe("linha do tempo — falha ao carregar", () => {
  test("a falha é apresentada como estado vazio com título próprio", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const control = await serveTimeline(page, [entry()]);
    control.failing = true;
    await page.goto(RECORDS_URL);

    await expect(timelineErrorTitle(page)).toBeVisible();
  });

  test("a falha oferece uma nova tentativa ao usuário", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    const control = await serveTimeline(page, [entry()]);
    control.failing = true;
    await page.goto(RECORDS_URL);

    await expect(retryButton(page)).toBeEnabled();
  });

  test("nova tentativa refaz a requisição do histórico", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    const control = await serveTimeline(page, [entry()]);
    control.failing = true;
    await page.goto(RECORDS_URL);
    await expect(retryButton(page)).toBeEnabled();
    const before = control.calls;

    control.failing = false;
    await retryButton(page).click();

    await expect(card(page, PROCEDURE)).toBeVisible();
    expect(control.calls).toBeGreaterThan(before);
  });

  test("nova tentativa bem-sucedida substitui o erro pela lista", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    const control = await serveTimeline(page, [entry()]);
    control.failing = true;
    await page.goto(RECORDS_URL);
    await expect(retryButton(page)).toBeEnabled();

    control.failing = false;
    await retryButton(page).click();

    await expect(page.getByRole("tab", { name: /Histórico\s*1/ })).toBeVisible();
    await expect(timelineErrorTitle(page)).toHaveCount(0);
  });

  test("nova tentativa em curso sinaliza que o histórico está carregando", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const control = await serveTimeline(page, [entry()]);
    control.failing = true;
    await page.goto(RECORDS_URL);
    await expect(retryButton(page)).toBeEnabled();

    control.failing = false;
    control.delayMs = 1500;
    await retryButton(page).click();

    await expect(page.getByText("Carregando histórico")).toBeVisible();
    await expect(page.getByRole("tab", { name: /Histórico\s*1/ })).toBeVisible();
  });

  test("nova tentativa em curso não aceita um segundo disparo", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    const control = await serveTimeline(page, [entry()]);
    control.failing = true;
    await page.goto(RECORDS_URL);
    await expect(retryButton(page)).toBeEnabled();
    const before = control.calls;

    control.failing = false;
    control.delayMs = 1500;
    await retryButton(page).click();
    await expect(retryButton(page)).toHaveCount(0);

    await expect(page.getByRole("tab", { name: /Histórico\s*1/ })).toBeVisible();
    expect(control.calls).toBe(before + 1);
  });

  test("nova tentativa que falha de novo mantém o erro e o botão acionável", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const control = await serveTimeline(page, [entry()]);
    control.failing = true;
    await page.goto(RECORDS_URL);
    await expect(retryButton(page)).toBeEnabled();

    await retryButton(page).click();

    await expect(timelineErrorTitle(page)).toBeVisible();
    await expect(retryButton(page)).toBeEnabled();
  });

  test("paciente inexistente continua avisando que o paciente não foi encontrado", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "professional" });
    await serveMissingPatient(page);
    await page.goto(RECORDS_URL);

    await expect(page.getByRole("heading", { name: "Paciente não encontrado" })).toBeVisible();
  });

  test("paciente inexistente não é apresentado como falha de carregamento", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "professional" });
    await serveMissingPatient(page);
    await page.goto(RECORDS_URL);

    await expect(page.getByRole("heading", { name: "Paciente não encontrado" })).toBeVisible();
    await expect(timelineErrorTitle(page)).toHaveCount(0);
    await expect(retryButton(page)).toHaveCount(0);
  });

  test("paciente recusado pelo cadastro esvazia a tela, mesmo com a linha do tempo respondendo", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "professional" });
    await serveTimeline(page, [entry()]);
    await page.route(
      (url) => url.pathname === `/api/proxy/api/v1/clients/${IDS.client}`,
      async (route) => {
        if (route.request().method() !== "GET") return route.fallback();
        await route.fulfill({
          status: 404,
          contentType: "application/json",
          body: JSON.stringify(apiError("NOT_FOUND", "Cliente não encontrado.")),
        });
      },
    );

    await page.goto(RECORDS_URL);

    await expect(page.getByRole("heading", { name: "Paciente não encontrado" })).toBeVisible();
    await expect.soft(page.getByRole("tab")).toHaveCount(0);
    await expect.soft(page.getByText(PROCEDURE)).toHaveCount(0);
    await expect.soft(timelineErrorTitle(page)).toHaveCount(0);
  });
});

// ---------------------------------------------------------------------------
// Conteúdo clínico da sessão: produtos aplicados e observações de pele
// ---------------------------------------------------------------------------

test.describe("linha do tempo — produtos aplicados", () => {
  const PRODUCTS = ["Ácido hialurônico 2%", "Vitamina C 10%", "Protetor solar FPS 50"];

  test("os produtos da sessão aparecem no cartão, sem interação e no texto gravado", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page, [entry({ applied_products: PRODUCTS })]);

    const target = card(page, PROCEDURE);
    await expect(tagList(target, "Produtos aplicados")).toBeVisible();
    await expect.soft(target.getByText("Produtos aplicados", { exact: true })).toBeVisible();
    await expect.soft(tags(target, "Produtos aplicados")).toHaveCount(PRODUCTS.length);
    for (const product of PRODUCTS) {
      await expect
        .soft(tags(target, "Produtos aplicados").filter({ hasText: product }))
        .toHaveCount(1);
    }
    await expect.soft(tags(target, "Produtos aplicados").getByText(/^\+ \d+$/)).toHaveCount(0);
  });

  test("mais de seis produtos mostram os seis primeiros e resumem o restante", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page, [entry({ applied_products: products(9) })]);

    const target = card(page, PROCEDURE);
    const list = tagList(target, "Produtos aplicados");
    // Seis produtos visíveis mais o marcador do restante.
    await expect(tags(target, "Produtos aplicados")).toHaveCount(7);
    for (const product of products(6)) {
      await expect.soft(list.getByText(product, { exact: true })).toBeVisible();
    }
    await expect.soft(list.getByText("Produto 07", { exact: true })).toHaveCount(0);
    await expect.soft(list.getByText("Produto 09", { exact: true })).toHaveCount(0);
    await expect.soft(list.getByText("+ 3", { exact: true })).toBeVisible();
  });

  test("exatamente seis produtos aparecem inteiros, sem marcador de restante", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page, [entry({ applied_products: products(6) })]);

    const target = card(page, PROCEDURE);
    await expect(tags(target, "Produtos aplicados")).toHaveCount(6);
    await expect.soft(
      tagList(target, "Produtos aplicados").getByText("Produto 06", { exact: true }),
    ).toBeVisible();
    await expect.soft(tags(target, "Produtos aplicados").getByText(/^\+ \d+$/)).toHaveCount(0);
  });

  test("um único produto além do limite é resumido como um só", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page, [entry({ applied_products: products(7) })]);

    const list = tagList(card(page, PROCEDURE), "Produtos aplicados");
    await expect(list.getByText("+ 1", { exact: true })).toBeVisible();
    await expect.soft(list.getByText("Produto 07", { exact: true })).toHaveCount(0);
  });
});

test.describe("linha do tempo — observações de pele", () => {
  test("as observações aparecem em grupo próprio, separado dos produtos", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page, [
      entry({
        applied_products: ["Vitamina C 10%"],
        skin_observations: ["Oleosa", "Vermelhidão"],
      }),
    ]);

    const target = card(page, PROCEDURE);
    const skin = tagList(target, "Observações de pele");
    const applied = tagList(target, "Produtos aplicados");
    await expect(skin).toBeVisible();
    await expect.soft(target.getByText("Observações de pele", { exact: true })).toBeVisible();
    await expect.soft(tags(target, "Observações de pele")).toHaveCount(2);
    await expect.soft(skin.getByText("Oleosa", { exact: true })).toBeVisible();
    await expect.soft(skin.getByText("Vermelhidão", { exact: true })).toBeVisible();
    // Cada grupo carrega apenas o seu conteúdo.
    await expect.soft(skin.getByText("Vitamina C 10%", { exact: true })).toHaveCount(0);
    await expect.soft(applied.getByText("Oleosa", { exact: true })).toHaveCount(0);
  });

  test("observação escrita fora do checklist é exibida exatamente como registrada", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    // Texto livre: o campo aceita qualquer descrição até 255 caracteres.
    const freeText = "Descamação leve no queixo após o peeling";
    const longText = "Descamação leve na região malar ".repeat(8).trim();
    await openTimeline(page, [entry({ skin_observations: [freeText, longText] })]);

    const skin = tagList(card(page, PROCEDURE), "Observações de pele");
    await expect(skin.getByText(freeText, { exact: true })).toBeVisible();
    await expect.soft(skin.getByText(longText, { exact: true })).toBeVisible();
    await expect.soft(skin.getByRole("listitem")).toHaveCount(2);
  });

  test("todas as observações permanecem visíveis, mesmo em quantidade alta", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const observations = Array.from({ length: 8 }, (_, index) => `Observação ${index + 1}`);
    await openTimeline(page, [entry({ skin_observations: observations })]);

    const target = card(page, PROCEDURE);
    await expect(tags(target, "Observações de pele")).toHaveCount(8);
    await expect
      .soft(tagList(target, "Observações de pele").getByText("Observação 8", { exact: true }))
      .toBeVisible();
    await expect.soft(tags(target, "Observações de pele").getByText(/^\+ \d+$/)).toHaveCount(0);
  });
});

test.describe("linha do tempo — sessões sem conteúdo clínico", () => {
  test("sessão sem produtos e sem observações não deixa rótulo órfão no cartão", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page, [entry({ applied_products: [], skin_observations: [] })]);

    const target = card(page, PROCEDURE);
    await expect(target).toBeVisible();
    await expect.soft(target.getByText(PROCEDURE, { exact: true })).toBeVisible();
    await expect.soft(target.getByText("01/07/2026", { exact: true })).toBeVisible();
    await expect.soft(target.getByText(PROFESSIONAL, { exact: true })).toBeVisible();
    await expect.soft(target.getByText("Finalizado", { exact: true })).toBeVisible();
    await expect.soft(target.getByText("Produtos aplicados")).toHaveCount(0);
    await expect.soft(target.getByText("Observações de pele")).toHaveCount(0);
    await expect.soft(target.getByRole("list")).toHaveCount(0);
  });

  test("cada grupo some sozinho quando só a sua lista está vazia", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page, [
      entry({ applied_products: ["Vitamina C 10%"], skin_observations: [] }),
      entry({
        id: IDS.recordNoAddenda,
        appointment_id: IDS.appointmentNoAddenda,
        procedure_name: "Peeling Químico",
        notes_summary: "Peeling superficial.",
        notes: "Peeling superficial.",
        applied_products: [],
        skin_observations: ["Sensível"],
      }),
    ]);

    const onlyProducts = card(page, PROCEDURE);
    const onlyObservations = card(page, "Peeling Químico");
    await expect(tagList(onlyProducts, "Produtos aplicados")).toBeVisible();
    await expect.soft(onlyProducts.getByText("Observações de pele")).toHaveCount(0);
    await expect.soft(tagList(onlyObservations, "Observações de pele")).toBeVisible();
    await expect.soft(onlyObservations.getByText("Produtos aplicados")).toHaveCount(0);
  });

  test("atendimento entregue sem as chaves clínicas não derruba a linha do tempo", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    // O backend só serializa as listas quando a relação foi carregada; a chave
    // pode simplesmente não vir na resposta.
    await openTimeline(page, [
      entryWithoutKeys({}, ["applied_products", "skin_observations"]),
      entryWithoutKeys(
        {
          id: IDS.recordNoAddenda,
          appointment_id: IDS.appointmentNoAddenda,
          procedure_name: "Peeling Químico",
          date: "2026-06-20T17:30:00.000000Z",
          notes_summary: "Peeling superficial.",
          notes: "Peeling superficial.",
          skin_observations: ["Sensível"],
        },
        ["applied_products"],
      ),
    ]);

    await expect(page.getByRole("tab", { name: /Histórico\s*2/ })).toBeVisible();
    const first = card(page, PROCEDURE);
    const second = card(page, "Peeling Químico");
    await expect.soft(first.getByText("01/07/2026", { exact: true })).toBeVisible();
    await expect.soft(first.getByText("Produtos aplicados")).toHaveCount(0);
    await expect.soft(first.getByText("Observações de pele")).toHaveCount(0);
    await expect.soft(second.getByText("Produtos aplicados")).toHaveCount(0);
    await expect.soft(tagList(second, "Observações de pele").getByText("Sensível")).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Adendos da sessão no cartão da linha do tempo
// ---------------------------------------------------------------------------

test.describe("linha do tempo — adendos da sessão", () => {
  const SINGLE_ADDENDUM_NOTES = "Paciente relatou ardência leve na noite seguinte.";

  // Anotação curta e poucos produtos: quem habilita a expansão é o adendo.
  test("um único adendo é anunciado no singular e revelado em bloco próprio", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page, [
      entry({
        notes_summary: SUMMARY,
        notes: SUMMARY,
        applied_products: products(6),
        addenda: [
          addendum("1", {
            notes: SINGLE_ADDENDUM_NOTES,
            author_name: ADDENDUM_AUTHOR,
            created_at: "2026-07-03T12:15:00Z",
          }),
        ],
      }),
    ]);

    const target = card(page, PROCEDURE);
    // A contagem é visível de saída, sem nenhuma interação.
    await expect(addendaCounter(target)).toHaveText("1 adendo");
    await expect.soft(addendaLabel(target)).toHaveCount(0);
    await expect.soft(addendaItems(target)).toHaveCount(0);
    await expect.soft(target.getByText(SINGLE_ADDENDUM_NOTES)).toHaveCount(0);

    await detailsToggle(target, "ver detalhes").click();

    await expect(addendaLabel(target)).toBeVisible();
    await expect.soft(addendaItems(target)).toHaveCount(1);
    await expect.soft(addendaItems(target).first()).toContainText(SINGLE_ADDENDUM_NOTES);
    await expect.soft(addendaItems(target).first()).toContainText(ADDENDUM_AUTHOR);
    await expect.soft(addendaItems(target).first()).toContainText("03/07/2026 · 08:15");
    // O texto das anotações fica fora do bloco de adendos.
    await expect.soft(target.getByText(SUMMARY, { exact: true })).toBeVisible();
    await expect.soft(addendaItems(target).filter({ hasText: SUMMARY })).toHaveCount(0);
    await expect.soft(addendaCounter(target)).toHaveText("1 adendo");

    await detailsToggle(target, "ver menos").click();

    await expect(addendaLabel(target)).toHaveCount(0);
    await expect.soft(addendaItems(target)).toHaveCount(0);
    await expect.soft(addendaCounter(target)).toHaveText("1 adendo");
  });

  test("vários adendos são anunciados no plural e listados do mais antigo ao mais recente", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const longAddendum =
      "Retorno em 15 dias para reavaliação da barreira cutânea, mantendo o protetor solar reaplicado a cada três horas e suspendendo os ácidos até a próxima sessão.";
    // A resposta chega do mais novo para o mais velho: a ordem é da tela.
    await openTimeline(page, [
      entry({
        notes_summary: SUMMARY,
        notes: SUMMARY,
        addenda: [
          addendum("3", {
            notes: "Terceiro registro complementar.",
            author_name: "Dra. E2E",
            created_at: "2026-07-10T22:45:00Z",
          }),
          addendum("2", { notes: longAddendum, created_at: "2026-07-05T18:00:00Z" }),
          addendum("1", {
            notes: "Primeiro registro complementar.",
            created_at: "2026-07-03T12:15:00Z",
          }),
        ],
      }),
    ]);

    const target = card(page, PROCEDURE);
    await expect(addendaCounter(target)).toHaveText("3 adendos");

    await detailsToggle(target, "ver detalhes").click();

    await expect(addendaItems(target)).toHaveCount(3);
    await expect.soft(addendaItems(target).nth(0)).toContainText("Primeiro registro complementar.");
    await expect.soft(addendaItems(target).nth(1)).toContainText(longAddendum);
    await expect.soft(addendaItems(target).nth(2)).toContainText("Terceiro registro complementar.");
    await expect.soft(addendaItems(target).nth(0)).toContainText("03/07/2026 · 08:15");
    await expect.soft(addendaItems(target).nth(1)).toContainText("05/07/2026 · 14:00");
    await expect.soft(addendaItems(target).nth(2)).toContainText("10/07/2026 · 18:45");
    await expect.soft(addendaItems(target).nth(2)).toContainText("Dra. E2E");
  });

  test("adendo sem autor é atribuído a autor não identificado sem perder texto e data", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page, [
      entry({
        notes_summary: SUMMARY,
        notes: SUMMARY,
        addenda: [
          addendum("1", {
            notes: "Adendo sem autor no payload.",
            author_name: null,
            created_at: "2026-07-04T15:30:00Z",
          }),
          addendumWithoutAuthorKey("2", {
            notes: "Adendo sem a chave do autor.",
            created_at: "2026-07-06T20:45:00Z",
          }),
        ],
      }),
    ]);

    const target = card(page, PROCEDURE);
    await expect(addendaCounter(target)).toHaveText("2 adendos");

    await detailsToggle(target, "ver detalhes").click();

    await expect(addendaItems(target)).toHaveCount(2);
    await expect.soft(addendaItems(target).nth(0)).toContainText("Adendo sem autor no payload.");
    await expect.soft(addendaItems(target).nth(0)).toContainText("Autor não identificado");
    await expect.soft(addendaItems(target).nth(0)).toContainText("04/07/2026 · 11:30");
    await expect.soft(addendaItems(target).nth(1)).toContainText("Adendo sem a chave do autor.");
    await expect.soft(addendaItems(target).nth(1)).toContainText("Autor não identificado");
    await expect.soft(addendaItems(target).nth(1)).toContainText("06/07/2026 · 16:45");
  });

  test("sessão sem adendos não anuncia contagem nem abre bloco de adendos", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page, [
      entry({ notes_summary: SUMMARY, notes: FULL_NOTES, addenda: [] }),
    ]);

    const target = card(page, PROCEDURE);
    await expect(detailsToggle(target, "ver detalhes")).toBeVisible();
    await expect.soft(addendaCounter(target)).toHaveCount(0);

    await detailsToggle(target, "ver detalhes").click();

    await expect(target.getByText(FULL_NOTES, { exact: true })).toBeVisible();
    await expect.soft(addendaLabel(target)).toHaveCount(0);
    await expect.soft(addendaItems(target)).toHaveCount(0);
    await expect.soft(addendaCounter(target)).toHaveCount(0);
  });

  test("sessão sem adendos, sem texto extra e dentro do limite de produtos não expande", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page, [
      entry({
        notes_summary: SUMMARY,
        notes: SUMMARY,
        applied_products: products(6),
        addenda: [],
      }),
    ]);

    const target = card(page, PROCEDURE);
    await expect(target.getByText(SUMMARY, { exact: true })).toBeVisible();
    await expect.soft(addendaCounter(target)).toHaveCount(0);
    await expect.soft(detailsToggle(target, "ver detalhes")).toHaveCount(0);
    await expect.soft(detailsToggle(target, "ver menos")).toHaveCount(0);
  });

  // O backend só serializa os adendos quando a relação foi carregada; a chave
  // pode simplesmente não vir na resposta.
  test("atendimento entregue sem a chave de adendos segue na linha do tempo", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page, [
      entryWithoutKeys({ notes_summary: SUMMARY, notes: FULL_NOTES }, ["addenda"]),
      entry({
        id: IDS.recordNoAddenda,
        appointment_id: IDS.appointmentNoAddenda,
        procedure_name: "Peeling Químico",
        date: "2026-06-20T17:30:00.000000Z",
        notes_summary: "Peeling superficial.",
        notes: "Peeling superficial.",
        addenda: [addendum("1", { notes: "Adendo do peeling." })],
      }),
    ]);

    await expect(page.getByRole("tab", { name: /Histórico\s*2/ })).toBeVisible();
    const missingKey = card(page, PROCEDURE);
    const withAddendum = card(page, "Peeling Químico");
    await expect.soft(addendaCounter(missingKey)).toHaveCount(0);
    await expect.soft(addendaCounter(withAddendum)).toHaveText("1 adendo");

    await detailsToggle(missingKey, "ver detalhes").click();

    await expect(missingKey.getByText(FULL_NOTES, { exact: true })).toBeVisible();
    await expect.soft(addendaLabel(missingKey)).toHaveCount(0);
    await expect.soft(addendaItems(missingKey)).toHaveCount(0);
  });

  test("o cartão apresenta os adendos sem oferecer criação ou edição", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page, [
      entry({
        notes_summary: SUMMARY,
        notes: SUMMARY,
        addenda: [addendum("1", { notes: SINGLE_ADDENDUM_NOTES })],
      }),
    ]);

    const target = card(page, PROCEDURE);
    await detailsToggle(target, "ver detalhes").click();
    await expect(addendaItems(target)).toHaveCount(1);

    await expect.soft(target.getByRole("textbox")).toHaveCount(0);
    await expect.soft(target.getByRole("button", { name: /adendo/i })).toHaveCount(0);
    await expect.soft(target.getByRole("button", { name: /^(Editar|Excluir|Salvar)/ })).toHaveCount(
      0,
    );
    // Somente leitura: em nenhum ponto da tela há campo de escrita de adendo.
    await expect.soft(page.getByRole("textbox", { name: "Adendos" })).toHaveCount(0);
  });

  test("um clique revela texto integral, produtos ocultos e adendos sem nova requisição", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    let proxyCalls = 0;
    page.on("request", (request) => {
      if (new URL(request.url()).pathname.startsWith("/api/proxy/")) proxyCalls += 1;
    });

    const control = await openTimeline(page, [
      entry({
        notes_summary: SUMMARY,
        notes: FULL_NOTES,
        applied_products: products(9),
        skin_observations: ["Oleosa"],
        addenda: [
          addendum("2", { notes: "Segundo complemento.", created_at: "2026-07-05T18:00:00Z" }),
          addendum("1", { notes: "Primeiro complemento.", created_at: "2026-07-03T12:15:00Z" }),
        ],
      }),
    ]);

    const target = card(page, PROCEDURE);
    const list = tagList(target, "Produtos aplicados");
    // Sem expandir: conteúdo clínico já visível e contagem de adendos anunciada.
    await expect(list.getByText("+ 3", { exact: true })).toBeVisible();
    await expect.soft(tags(target, "Produtos aplicados")).toHaveCount(7);
    await expect.soft(tagList(target, "Observações de pele").getByText("Oleosa")).toBeVisible();
    await expect.soft(addendaCounter(target)).toHaveText("2 adendos");
    const callsBefore = control.calls;
    const proxyBefore = proxyCalls;
    // Garante que a contagem de rede é significativa antes de exigir estabilidade.
    expect(proxyBefore).toBeGreaterThan(0);

    await detailsToggle(target, "ver detalhes").click();

    await expect(target.getByText(FULL_NOTES, { exact: true })).toBeVisible();
    await expect.soft(tags(target, "Produtos aplicados")).toHaveCount(9);
    await expect.soft(list.getByText("Produto 09", { exact: true })).toBeVisible();
    await expect.soft(addendaItems(target)).toHaveCount(2);
    await expect.soft(addendaItems(target).nth(0)).toContainText("Primeiro complemento.");
    await expect.soft(addendaItems(target).nth(1)).toContainText("Segundo complemento.");
    expect.soft(control.calls).toBe(callsBefore);
    expect.soft(proxyCalls).toBe(proxyBefore);
  });
});
