import { expect, test, type Locator, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { solidPng } from "./fixtures/png";
import { IDS } from "./stub/fixtures";

const RECORDS_URL = `/patients/${IDS.client}/records`;
const PROFILE_URL = `/patients/${IDS.client}`;
const TIMELINE_URL_PATH = `/api/proxy/api/v1/clients/${IDS.client}/timeline`;
const COMPARE_URL_PATH = `/api/proxy/api/v1/clients/${IDS.client}/compare`;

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
  addenda: unknown[];
};

type ComparisonSession = {
  id: string;
  date: string;
  procedure_name: string | null;
  professional_name: string | null;
  before_photos: Photo[];
  after_photos: Photo[];
};

type Session = {
  procedure: string;
  professional: string;
  date: string;
  entry: Entry;
  before: Photo[];
  after: Photo[];
};

function photo(tag: string, type: PhotoType): Photo {
  const url = `${PIXEL_PNG}#${tag}`;
  return { id: tag, type, url, thumbnail_url: url, created_at: "2026-01-01T10:00:00" };
}

function entry(
  id: string,
  date: string,
  procedure: string,
  professional: string,
  photos: Photo[],
): Entry {
  return {
    id,
    appointment_id: `appointment-${id}`,
    date,
    procedure_name: procedure,
    professional_name: professional,
    notes_summary: `Evolução da sessão de ${procedure}.`,
    notes: `Evolução da sessão de ${procedure}.`,
    skin_observations: [],
    applied_products: [],
    status: "finalized",
    photos,
    addenda: [],
  };
}

/**
 * Sessão cujo instante UTC e dia local esperado são declarados à parte — usada
 * quando os dois não coincidem (virada do dia).
 */
function sessionAt(
  id: string,
  utcInstant: string,
  localDate: string,
  procedure: string,
  professional: string,
  before: Photo[],
  after: Photo[],
): Session {
  return {
    procedure,
    professional,
    date: localDate,
    entry: entry(id, utcInstant, procedure, professional, [...before, ...after]),
    before,
    after,
  };
}

/**
 * O backend entrega `date` como datetime ISO em UTC. 17:00Z são 14:00 em
 * America/Sao_Paulo, fuso do runner: o dia local é o mesmo do dia UTC.
 */
function session(
  id: string,
  isoDate: string,
  procedure: string,
  professional: string,
  before: Photo[],
  after: Photo[],
): Session {
  const [year, month, day] = isoDate.split("-");
  return sessionAt(
    id,
    `${isoDate}T17:00:00.000000Z`,
    `${day}/${month}/${year}`,
    procedure,
    professional,
    before,
    after,
  );
}

const OLDER_AFTER = photo("mais-antiga-depois", "after");
const MIDDLE_BEFORE_1 = photo("intermediaria-antes-1", "before");
const MIDDLE_BEFORE_2 = photo("intermediaria-antes-2", "before");
const MIDDLE_AFTER = photo("intermediaria-depois", "after");
const NEWER_BEFORE = photo("mais-recente-antes", "before");

const OLDER = session(
  "record-older",
  "2026-05-10",
  "Peeling Químico",
  "Dra. Antiga",
  [],
  [OLDER_AFTER],
);

const MIDDLE = session(
  "record-middle",
  "2026-06-20",
  "Limpeza de Pele",
  "Dr. Meio",
  [MIDDLE_BEFORE_1, MIDDLE_BEFORE_2],
  [MIDDLE_AFTER],
);

const NEWER = session(
  "record-newer",
  "2026-07-15",
  "Microagulhamento",
  "Dra. Recente",
  [NEWER_BEFORE],
  [],
);

const THREE_SESSIONS = [MIDDLE.entry, NEWER.entry, OLDER.entry];

const SESSIONS_BY_ID: Record<string, Session> = {
  [OLDER.entry.id]: OLDER,
  [MIDDLE.entry.id]: MIDDLE,
  [NEWER.entry.id]: NEWER,
};

function comparisonSide(source: Session): ComparisonSession {
  return {
    id: source.entry.id,
    // Mesmo valor da linha do tempo: os dois recursos do backend serializam
    // `date` do mesmo jeito, então o comparativo não pode reformatá-lo aqui.
    date: source.entry.date,
    procedure_name: source.procedure,
    professional_name: source.professional,
    before_photos: source.before,
    after_photos: source.after,
  };
}


function signedSide(source: Session, signature: number): ComparisonSession {
  const sign = (item: Photo): Photo => ({
    ...item,
    url: `${item.url}&assinatura=${signature}`,
    thumbnail_url: `${item.thumbnail_url}&assinatura=${signature}`,
  });
  const side = comparisonSide(source);
  return {
    ...side,
    before_photos: side.before_photos.map(sign),
    after_photos: side.after_photos.map(sign),
  };
}

/** Serve a linha do tempo do paciente com os atendimentos do teste. */
async function serveTimeline(page: Page, entries: Entry[]): Promise<void> {
  await page.route(
    (url) => url.pathname === TIMELINE_URL_PATH,
    async (route) => {
      if (route.request().method() !== "GET") return route.fallback();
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
}

type CompareReply = { status: number; body: unknown };

function comparisonForRequest(params: URLSearchParams): CompareReply {
  const a = SESSIONS_BY_ID[params.get("session_a") ?? ""];
  const b = SESSIONS_BY_ID[params.get("session_b") ?? ""];
  if (!a || !b) {
    return { status: 404, body: { error: true, code: "NOT_FOUND", message: "Não encontrado." } };
  }
  return { status: 200, body: { data: { session_a: comparisonSide(a), session_b: comparisonSide(b) } } };
}

type CompareRequest = { params: URLSearchParams; attempt: number };

async function serveComparison(
  page: Page,
  respond: (request: CompareRequest) => CompareReply | Promise<CompareReply>,
): Promise<URLSearchParams[]> {
  const calls: URLSearchParams[] = [];

  await page.route(
    (url) => url.pathname === COMPARE_URL_PATH,
    async (route) => {
      if (route.request().method() !== "GET") return route.fallback();
      const params = new URL(route.request().url()).searchParams;
      calls.push(params);
      const reply = await respond({ params, attempt: calls.length });
      await route.fulfill({
        status: reply.status,
        contentType: "application/json",
        body: JSON.stringify(reply.body),
      });
    },
  );

  return calls;
}

/** Abre o prontuário do paciente com a linha do tempo já servida. */
async function openTimeline(page: Page, entries: Entry[] = THREE_SESSIONS): Promise<void> {
  await serveTimeline(page, entries);
  await page.goto(RECORDS_URL);
  await expect(page.getByText(`${entries.length} atendimento(s)`)).toBeVisible();
}

/** Caixa de seleção da sessão, identificada pela data do atendimento. */
function sessionCheckbox(page: Page, target: { date: string }): Locator {
  return page.getByRole("checkbox", {
    name: `Selecionar sessão de ${target.date} para comparar`,
  });
}

function compareButton(page: Page): Locator {
  return page.getByRole("button", { name: "Comparar sessões" });
}

function compareDialog(page: Page): Locator {
  return page.getByRole("dialog", { name: "Comparar evolução" });
}


function column(page: Page, target: { procedure: string; date: string }): Locator {
  return compareDialog(page).getByRole("region", {
    name: `${target.procedure} em ${target.date}`,
  });
}


function columnAt(page: Page, index: number): Locator {
  return compareDialog(page).getByRole("region").nth(index);
}

function momentTab(scope: Locator, moment: "Antes" | "Depois"): Locator {
  return scope.getByRole("tab", { name: moment });
}

const NO_PHOTO_MESSAGE = "Sem foto registrada neste momento";

const MOMENT_WORD: Record<PhotoType, string> = { before: "antes", after: "depois" };

function photoName(
  target: { date: string },
  moment: PhotoType,
  position: number,
): string {
  return `Foto ${MOMENT_WORD[moment]} ${position} da sessão de ${target.date}`;
}

function photoThumbnail(scope: Locator, name: string): Locator {
  return scope.getByRole("button", { name });
}

function zoomDialog(page: Page, name: string): Locator {
  return page.getByRole("dialog", { name });
}

function zoomLevel(scope: Locator): Locator {
  return scope.getByText(/^\d+%$/);
}

function zoomControl(
  scope: Locator,
  action: "Ampliar zoom" | "Reduzir zoom" | "Redefinir zoom",
): Locator {
  return scope.getByRole("button", { name: action });
}

function zoomedPhoto(scope: Locator, name: string): Locator {
  return scope.getByRole("img", { name });
}

async function photoBox(photo: Locator): Promise<{
  x: number;
  y: number;
  width: number;
  height: number;
}> {
  const box = await photo.boundingBox();
  if (!box) throw new Error("A foto ampliada não está em tela.");
  return box;
}

/** Rola sobre a foto ampliada: deltaY negativo é o gesto de aproximar. */
async function scrollOverPhoto(
  page: Page,
  photo: Locator,
  deltaY: number,
  times = 1,
): Promise<void> {
  const box = await photoBox(photo);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  for (let i = 0; i < times; i += 1) {
    await page.mouse.wheel(0, deltaY);
  }
}

async function photoWidth(photo: Locator): Promise<number> {
  return (await photoBox(photo)).width;
}

/**
 * As URLs das fotos são assinadas com validade de 1 h. Todo avanço de relógio
 * dos testes para dentro dessa janela: até aqui a comparação em tela já precisa
 * ter buscado assinaturas novas, senão as imagens quebram com o modal aberto.
 */
const WITHIN_PHOTO_URL_TTL = "59:00";

/** Marca as sessões, na ordem informada, e abre o comparativo. */
async function compareSessions(
  page: Page,
  sessions: readonly { date: string }[],
): Promise<void> {
  for (const target of sessions) {
    await sessionCheckbox(page, target).click();
  }
  await compareButton(page).click();
  await expect(compareDialog(page)).toBeVisible();
}

// ---------------------------------------------------------------------------
// Seleção das sessões na linha do tempo
// ---------------------------------------------------------------------------

test.describe("linha do tempo — seleção de sessões para comparar", () => {
  test("sem nenhuma sessão marcada a tela não oferece a comparação", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page);

    await expect(compareButton(page)).toHaveCount(0);
  });

  test("cada atendimento da linha do tempo oferece uma caixa de seleção", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page);

    await expect(page.getByRole("checkbox")).toHaveCount(3);
    await expect(sessionCheckbox(page, MIDDLE)).not.toBeChecked();
  });

  test("marcar uma sessão pede que uma segunda seja escolhida", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page);

    await sessionCheckbox(page, MIDDLE).click();

    await expect(page.getByText("Selecione mais uma sessão")).toBeVisible();
  });

  test("com apenas uma sessão marcada a comparação fica indisponível", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page);

    await sessionCheckbox(page, MIDDLE).click();

    await expect(compareButton(page)).toBeDisabled();
  });

  test("marcar a segunda sessão libera a comparação", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page);

    await sessionCheckbox(page, MIDDLE).click();
    await sessionCheckbox(page, NEWER).click();

    await expect(compareButton(page)).toBeEnabled();
  });

  test("com duas sessões marcadas a barra avisa que trocar exige desmarcar", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page);

    await sessionCheckbox(page, MIDDLE).click();
    await sessionCheckbox(page, NEWER).click();

    await expect(
      page.getByText("2 sessões selecionadas — desmarque uma para trocar"),
    ).toBeVisible();
    await expect(page.getByText("Selecione mais uma sessão")).toHaveCount(0);
  });

  test("duas sessões marcadas impedem marcar uma terceira", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page);

    await sessionCheckbox(page, MIDDLE).click();
    await sessionCheckbox(page, NEWER).click();

    await expect(sessionCheckbox(page, OLDER)).toBeDisabled();
  });

  test("insistir na terceira sessão não a inclui na comparação", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page);
    await sessionCheckbox(page, MIDDLE).click();
    await sessionCheckbox(page, NEWER).click();

    await sessionCheckbox(page, OLDER).click({ force: true });

    await expect(sessionCheckbox(page, OLDER)).not.toBeChecked();
    await expect(sessionCheckbox(page, MIDDLE)).toBeChecked();
    await expect(sessionCheckbox(page, NEWER)).toBeChecked();
  });

  test("as sessões já marcadas continuam podendo ser desmarcadas", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page);

    await sessionCheckbox(page, MIDDLE).click();
    await sessionCheckbox(page, NEWER).click();

    await expect(sessionCheckbox(page, MIDDLE)).toBeEnabled();
    await expect(sessionCheckbox(page, NEWER)).toBeEnabled();
  });

  test("desmarcar uma das duas devolve a comparação ao estado indisponível", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page);
    await sessionCheckbox(page, MIDDLE).click();
    await sessionCheckbox(page, NEWER).click();
    await expect(compareButton(page)).toBeEnabled();

    await sessionCheckbox(page, NEWER).click();

    await expect(sessionCheckbox(page, NEWER)).not.toBeChecked();
    await expect(compareButton(page)).toBeDisabled();
    await expect(page.getByText("Selecione mais uma sessão")).toBeVisible();
  });

  test("desmarcar uma das duas libera de novo as demais sessões", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page);
    await sessionCheckbox(page, MIDDLE).click();
    await sessionCheckbox(page, NEWER).click();
    await expect(sessionCheckbox(page, OLDER)).toBeDisabled();

    await sessionCheckbox(page, NEWER).click();

    await expect(sessionCheckbox(page, OLDER)).toBeEnabled();
  });

  test("trocar a sessão liberada permite formar outro par", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page);
    await sessionCheckbox(page, MIDDLE).click();
    await sessionCheckbox(page, NEWER).click();

    await sessionCheckbox(page, NEWER).click();
    await sessionCheckbox(page, OLDER).click();

    await expect(sessionCheckbox(page, OLDER)).toBeChecked();
    await expect(compareButton(page)).toBeEnabled();
  });

  test("desmarcar a única sessão marcada retira a barra de comparação", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page);
    await sessionCheckbox(page, MIDDLE).click();
    await expect(compareButton(page)).toBeVisible();

    await sessionCheckbox(page, MIDDLE).click();

    await expect(compareButton(page)).toHaveCount(0);
    await expect(page.getByText("Selecione mais uma sessão")).toHaveCount(0);
  });

  test("histórico com um único atendimento nunca habilita a comparação", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page, [MIDDLE.entry]);

    await sessionCheckbox(page, MIDDLE).click();

    await expect(compareButton(page)).toBeDisabled();
    await expect(page.getByText("Selecione mais uma sessão")).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Requisição da comparação
// ---------------------------------------------------------------------------

test.describe("comparação — requisição do par escolhido", () => {
  test("o par marcado é pedido com a sessão mais antiga como session_a", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const calls = await serveComparison(page, ({ params }) => comparisonForRequest(params));
    await openTimeline(page);

    await compareSessions(page, [MIDDLE, NEWER]);
    await expect(column(page, MIDDLE)).toBeVisible();

    expect(calls).toHaveLength(1);
    expect(calls[0].get("session_a")).toBe(MIDDLE.entry.id);
    expect(calls[0].get("session_b")).toBe(NEWER.entry.id);
  });

  test("marcar a mais recente primeiro não inverte a ordem pedida ao backend", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const calls = await serveComparison(page, ({ params }) => comparisonForRequest(params));
    await openTimeline(page);

    await compareSessions(page, [NEWER, MIDDLE]);
    await expect(column(page, MIDDLE)).toBeVisible();

    expect(calls[0].get("session_a")).toBe(MIDDLE.entry.id);
    expect(calls[0].get("session_b")).toBe(NEWER.entry.id);
  });

  test("enquanto a comparação não responde a tela avisa o carregamento", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    await serveComparison(page, async ({ params }) => {
      await held;
      return comparisonForRequest(params);
    });
    await openTimeline(page);

    await compareSessions(page, [MIDDLE, NEWER]);

    await expect(compareDialog(page).getByText("Carregando comparação...")).toBeVisible();
    await expect(compareDialog(page).getByRole("region")).toHaveCount(0);

    release();
    await expect(column(page, MIDDLE)).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Conteúdo do comparativo
// ---------------------------------------------------------------------------

test.describe("comparação — colunas das duas sessões", () => {
  test.beforeEach(async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await serveComparison(page, ({ params }) => comparisonForRequest(params));
    await openTimeline(page);
  });

  test("o comparativo mostra uma coluna para cada sessão do par", async ({ page }) => {
    await compareSessions(page, [MIDDLE, NEWER]);

    await expect(compareDialog(page).getByRole("region")).toHaveCount(2);
  });

  test("o comparativo ocupa a tela para acomodar as duas colunas", async ({ page }) => {
    await compareSessions(page, [MIDDLE, NEWER]);

    const viewport = page.viewportSize();
    const box = await compareDialog(page).boundingBox();
    expect(box?.width ?? 0).toBeGreaterThan((viewport?.width ?? 0) * 0.9);
    expect(box?.height ?? 0).toBeGreaterThan((viewport?.height ?? 0) * 0.9);
  });

  test("as duas colunas aparecem lado a lado", async ({ page }) => {
    await compareSessions(page, [MIDDLE, NEWER]);

    const left = await columnAt(page, 0).boundingBox();
    const right = await columnAt(page, 1).boundingBox();
    expect(right?.x ?? 0).toBeGreaterThanOrEqual((left?.x ?? 0) + (left?.width ?? 0));
    expect(right?.y).toBe(left?.y);
  });

  test("cada coluna oferece os momentos antes e depois da sua sessão", async ({ page }) => {
    await compareSessions(page, [MIDDLE, NEWER]);

    await expect(column(page, MIDDLE).getByRole("tab")).toHaveText(["Antes", "Depois"]);
    await expect(column(page, NEWER).getByRole("tab")).toHaveText(["Antes", "Depois"]);
  });

  test("a sessão mais antiga do par ocupa a coluna da esquerda", async ({ page }) => {
    await compareSessions(page, [MIDDLE, NEWER]);

    await expect(columnAt(page, 0)).toHaveAccessibleName(
      `${MIDDLE.procedure} em ${MIDDLE.date}`,
    );
    await expect(columnAt(page, 1)).toHaveAccessibleName(
      `${NEWER.procedure} em ${NEWER.date}`,
    );
  });

  test("cada coluna traz o procedimento e a data da sua sessão", async ({ page }) => {
    await compareSessions(page, [OLDER, MIDDLE]);

    await expect(column(page, OLDER)).toContainText(OLDER.procedure);
    await expect(column(page, OLDER)).toContainText(OLDER.date);
    await expect(column(page, MIDDLE)).toContainText(MIDDLE.procedure);
    await expect(column(page, MIDDLE)).toContainText(MIDDLE.date);
  });

  test("cada coluna identifica o profissional que conduziu a sessão", async ({ page }) => {
    await compareSessions(page, [OLDER, MIDDLE]);

    await expect(column(page, OLDER)).toContainText(OLDER.professional);
    await expect(column(page, MIDDLE)).toContainText(MIDDLE.professional);
    await expect(column(page, OLDER)).not.toContainText(MIDDLE.professional);
  });

  test("o comparativo deixa de fora a sessão que não foi marcada", async ({ page }) => {
    await compareSessions(page, [MIDDLE, NEWER]);

    await expect(compareDialog(page).getByText(OLDER.procedure)).toHaveCount(0);
    await expect(compareDialog(page).getByText(OLDER.date)).toHaveCount(0);
  });

  test("cada coluna abre no momento Antes da sua sessão", async ({ page }) => {
    await compareSessions(page, [MIDDLE, NEWER]);

    await expect(momentTab(column(page, MIDDLE), "Antes")).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(momentTab(column(page, NEWER), "Antes")).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  test("a coluna mostra as fotos do momento Antes da sua própria sessão", async ({ page }) => {
    await compareSessions(page, [MIDDLE, NEWER]);

    await expect(
      column(page, NEWER).getByRole("img", {
        name: `Foto antes 1 da sessão de ${NEWER.date}`,
      }),
    ).toHaveAttribute("src", NEWER_BEFORE.url);
  });

  test("trocar para Depois mostra as fotos do momento depois da coluna", async ({ page }) => {
    await compareSessions(page, [OLDER, MIDDLE]);

    await momentTab(column(page, OLDER), "Depois").click();

    await expect(
      column(page, OLDER).getByRole("img", {
        name: `Foto depois 1 da sessão de ${OLDER.date}`,
      }),
    ).toHaveAttribute("src", OLDER_AFTER.url);
  });

  test("trocar o momento de uma coluna não muda a outra", async ({ page }) => {
    await compareSessions(page, [MIDDLE, NEWER]);

    await momentTab(column(page, MIDDLE), "Depois").click();

    await expect(momentTab(column(page, MIDDLE), "Depois")).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(momentTab(column(page, NEWER), "Antes")).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(
      column(page, NEWER).getByRole("img", {
        name: `Foto antes 1 da sessão de ${NEWER.date}`,
      }),
    ).toBeVisible();
  });

  test("momento com mais de uma foto mostra todas elas", async ({ page }) => {
    await compareSessions(page, [MIDDLE, NEWER]);

    await expect(column(page, MIDDLE).getByRole("img")).toHaveCount(2);
    await expect(
      column(page, MIDDLE).getByRole("img", {
        name: `Foto antes 2 da sessão de ${MIDDLE.date}`,
      }),
    ).toHaveAttribute("src", MIDDLE_BEFORE_2.url);
  });

  test("coluna sem foto no momento aberto avisa a ausência", async ({ page }) => {
    await compareSessions(page, [OLDER, MIDDLE]);

    await expect(column(page, OLDER).getByText(NO_PHOTO_MESSAGE)).toBeVisible();
    await expect(column(page, OLDER).getByRole("img")).toHaveCount(0);
  });

  test("a coluna sem foto no momento traz só a frase de ausência", async ({ page }) => {
    await compareSessions(page, [OLDER, MIDDLE]);

    await expect(column(page, OLDER).getByRole("tabpanel")).toHaveText(NO_PHOTO_MESSAGE);
  });

  test("o aviso de ausência aparece só na coluna sem foto naquele momento", async ({
    page,
  }) => {
    await compareSessions(page, [MIDDLE, NEWER]);

    await momentTab(column(page, NEWER), "Depois").click();

    await expect(column(page, NEWER).getByText(NO_PHOTO_MESSAGE)).toBeVisible();
    await expect(column(page, MIDDLE).getByText(NO_PHOTO_MESSAGE)).toHaveCount(0);
  });

  test("o comparativo não pede de novo qual sessão comparar", async ({ page }) => {
    await compareSessions(page, [MIDDLE, NEWER]);

    await expect(compareDialog(page).getByRole("combobox")).toHaveCount(0);
  });

  test("fechar o comparativo devolve a linha do tempo com o par ainda marcado", async ({
    page,
  }) => {
    await compareSessions(page, [MIDDLE, NEWER]);

    await compareDialog(page).getByRole("button", { name: "Fechar" }).click();

    await expect(compareDialog(page)).toBeHidden();
    await expect(sessionCheckbox(page, MIDDLE)).toBeChecked();
    await expect(sessionCheckbox(page, NEWER)).toBeChecked();
  });

  test("trocar o par depois de fechar o comparativo mostra as novas sessões", async ({
    page,
  }) => {
    await compareSessions(page, [MIDDLE, NEWER]);
    await compareDialog(page).getByRole("button", { name: "Fechar" }).click();
    await expect(compareDialog(page)).toBeHidden();

    await sessionCheckbox(page, NEWER).click();
    await sessionCheckbox(page, OLDER).click();
    await compareButton(page).click();

    await expect(column(page, OLDER)).toBeVisible();
    await expect(column(page, MIDDLE)).toBeVisible();
    await expect(column(page, NEWER)).toHaveCount(0);
  });
});

// ---------------------------------------------------------------------------
// Casos limite do conteúdo devolvido
// ---------------------------------------------------------------------------

test.describe("comparação — dados incomuns", () => {
  test("duas sessões na mesma data mantêm os momentos independentes", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const sameDate = "2026-06-20T14:00:00.000000Z";
    await serveComparison(page, () => ({
      status: 200,
      body: {
        data: {
          session_a: { ...comparisonSide(MIDDLE), date: sameDate },
          session_b: { ...comparisonSide(NEWER), date: sameDate },
        },
      },
    }));
    await openTimeline(page);

    await compareSessions(page, [MIDDLE, NEWER]);
    await expect(compareDialog(page).getByRole("region")).toHaveCount(2);

    await momentTab(columnAt(page, 0), "Depois").click();

    await expect(momentTab(columnAt(page, 0), "Depois")).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(momentTab(columnAt(page, 1), "Antes")).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  test("sessão sem procedimento e sem profissional ainda mostra data e fotos", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await serveComparison(page, () => ({
      status: 200,
      body: {
        data: {
          session_a: {
            ...comparisonSide(MIDDLE),
            procedure_name: null,
            professional_name: null,
          },
          session_b: comparisonSide(NEWER),
        },
      },
    }));
    await openTimeline(page);

    await compareSessions(page, [MIDDLE, NEWER]);

    await expect(columnAt(page, 0)).toContainText(MIDDLE.date);
    await expect(columnAt(page, 0).getByRole("img")).toHaveCount(2);
    await expect(column(page, NEWER)).toBeVisible();
  });

  test("sessão sem procedimento é apresentada como atendimento", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await serveComparison(page, () => ({
      status: 200,
      body: {
        data: {
          session_a: { ...comparisonSide(MIDDLE), procedure_name: null },
          session_b: comparisonSide(NEWER),
        },
      },
    }));
    await openTimeline(page);

    await compareSessions(page, [MIDDLE, NEWER]);

    await expect(columnAt(page, 0)).toContainText("Atendimento");
    await expect(columnAt(page, 0)).not.toContainText(MIDDLE.procedure);
  });
});

// ---------------------------------------------------------------------------
// Atendimento no fim do dia: em America/Sao_Paulo (UTC-3) um atendimento das
// 22:00 é 01:00Z do dia seguinte. O dia mostrado é o local, e a linha do tempo
// e o comparativo têm de concordar — os dois recebem o mesmo instante UTC.
// ---------------------------------------------------------------------------

const LATE_NIGHT = sessionAt(
  "record-late-night",
  "2026-07-16T01:00:00.000000Z",
  "15/07/2026",
  "Microagulhamento",
  "Dra. Noturna",
  [photo("noturna-antes", "before")],
  [photo("noturna-depois", "after")],
);

const LATE_NIGHT_UTC_DAY = "16/07/2026";

test.describe("atendimento na virada do dia", () => {
  test("o cartão e a coluna do comparativo mostram o dia local do atendimento", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await serveComparison(page, () => ({
      status: 200,
      body: {
        data: {
          session_a: comparisonSide(OLDER),
          session_b: comparisonSide(LATE_NIGHT),
        },
      },
    }));
    await openTimeline(page, [OLDER.entry, LATE_NIGHT.entry]);

    const card = page.getByRole("article").filter({ hasText: LATE_NIGHT.procedure });
    await expect
      .soft(card.getByText(LATE_NIGHT.date, { exact: true }))
      .toBeVisible();
    await expect.soft(card.getByText(LATE_NIGHT_UTC_DAY)).toHaveCount(0);
    await expect.soft(sessionCheckbox(page, LATE_NIGHT)).toBeVisible();

    await compareSessions(page, [OLDER, LATE_NIGHT]);

    // A coluna é localizada pelo nome acessível "<procedimento> em <data>":
    // achá-la já prova que o comparativo formatou o mesmo dia do cartão.
    await expect.soft(column(page, LATE_NIGHT)).toBeVisible();
    await expect.soft(columnAt(page, 1)).toContainText(LATE_NIGHT.date);
    await expect.soft(columnAt(page, 1)).not.toContainText(LATE_NIGHT_UTC_DAY);
    await expect(
      columnAt(page, 1).getByRole("button", { name: photoName(LATE_NIGHT, "before", 1) }),
    ).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Validade das URLs assinadas das fotos
// ---------------------------------------------------------------------------

test.describe("comparação — fotos assinadas por tempo limitado", () => {
  test("o comparativo aberto renova as fotos antes de a assinatura vencer", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.clock.install();
    const calls = await serveComparison(page, ({ attempt }) => ({
      status: 200,
      body: {
        data: {
          session_a: signedSide(MIDDLE, attempt),
          session_b: signedSide(NEWER, attempt),
        },
      },
    }));
    await openTimeline(page);
    await compareSessions(page, [MIDDLE, NEWER]);
    const firstPhoto = column(page, NEWER).getByRole("img", {
      name: `Foto antes 1 da sessão de ${NEWER.date}`,
    });
    await expect(firstPhoto).toHaveAttribute("src", `${NEWER_BEFORE.url}&assinatura=1`);

    await page.clock.fastForward(WITHIN_PHOTO_URL_TTL);

    await expect(firstPhoto).toHaveAttribute("src", `${NEWER_BEFORE.url}&assinatura=2`);
    expect(calls.length).toBeGreaterThan(1);
  });

  test("a renovação mantém pedindo o mesmo par de sessões", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await page.clock.install();
    const calls = await serveComparison(page, ({ params }) => comparisonForRequest(params));
    await openTimeline(page);
    await compareSessions(page, [MIDDLE, NEWER]);
    await expect(column(page, MIDDLE)).toBeVisible();

    await page.clock.fastForward(WITHIN_PHOTO_URL_TTL);
    await expect.poll(() => calls.length).toBeGreaterThan(1);

    const renewal = calls[calls.length - 1];
    expect(renewal.get("session_a")).toBe(MIDDLE.entry.id);
    expect(renewal.get("session_b")).toBe(NEWER.entry.id);
  });

  test("comparativo fechado deixa de renovar as fotos", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await page.clock.install();
    const calls = await serveComparison(page, ({ params }) => comparisonForRequest(params));
    await openTimeline(page);
    await compareSessions(page, [MIDDLE, NEWER]);
    await expect(column(page, MIDDLE)).toBeVisible();
    await compareDialog(page).getByRole("button", { name: "Fechar" }).click();
    await expect(compareDialog(page)).toBeHidden();

    await page.clock.fastForward(WITHIN_PHOTO_URL_TTL);

    await expect.poll(() => calls.length).toBe(1);
  });
});

// ---------------------------------------------------------------------------
// Falhas ao carregar a comparação
// ---------------------------------------------------------------------------

test.describe("comparação — falhas", () => {
  test("sessão indisponível avisa que uma delas não existe mais", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await serveComparison(page, () => ({
      status: 404,
      body: { error: true, code: "NOT_FOUND", message: "Prontuário não encontrado." },
    }));
    await openTimeline(page);

    await compareSessions(page, [MIDDLE, NEWER]);

    await expect(
      compareDialog(page).getByRole("heading", {
        name: "Uma das sessões não está mais disponível",
      }),
    ).toBeVisible();
  });

  test("sessão indisponível não oferece tentar de novo", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await serveComparison(page, () => ({
      status: 404,
      body: { error: true, code: "NOT_FOUND", message: "Prontuário não encontrado." },
    }));
    await openTimeline(page);

    await compareSessions(page, [MIDDLE, NEWER]);
    await expect(
      compareDialog(page).getByRole("heading", {
        name: "Uma das sessões não está mais disponível",
      }),
    ).toBeVisible();

    await expect(compareDialog(page).getByRole("button", { name: "Tentar novamente" })).toHaveCount(
      0,
    );
    await expect(compareDialog(page).getByRole("region")).toHaveCount(0);
  });

  test("falha do servidor avisa que a comparação não carregou", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await serveComparison(page, () => ({
      status: 500,
      body: { error: true, code: "SERVER_ERROR", message: "Erro interno." },
    }));
    await openTimeline(page);

    await compareSessions(page, [MIDDLE, NEWER]);

    await expect(
      compareDialog(page).getByRole("heading", {
        name: "Não foi possível carregar a comparação",
      }),
    ).toBeVisible();
    await expect(compareDialog(page).getByRole("region")).toHaveCount(0);
  });

  test("comparação sem resposta da rede avisa que não carregou e oferece tentar de novo", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.route(
      (url) => url.pathname === COMPARE_URL_PATH,
      (route) => route.abort("connectionfailed"),
    );
    await openTimeline(page);

    await compareSessions(page, [MIDDLE, NEWER]);

    await expect(
      compareDialog(page).getByRole("heading", {
        name: "Não foi possível carregar a comparação",
      }),
    ).toBeVisible();
    await expect(compareDialog(page).getByRole("button", { name: "Tentar novamente" })).toBeVisible();
  });

  test("depois da falha do servidor tentar novamente carrega a comparação", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    let failing = true;
    await serveComparison(page, ({ params }) =>
      failing
        ? { status: 500, body: { error: true, code: "SERVER_ERROR", message: "Erro interno." } }
        : comparisonForRequest(params),
    );
    await openTimeline(page);

    await compareSessions(page, [MIDDLE, NEWER]);
    const retry = compareDialog(page).getByRole("button", { name: "Tentar novamente" });
    await expect(retry).toBeVisible();

    failing = false;
    await retry.click();

    await expect(column(page, MIDDLE)).toBeVisible();
    await expect(column(page, NEWER)).toBeVisible();
    await expect(
      compareDialog(page).getByRole("heading", {
        name: "Não foi possível carregar a comparação",
      }),
    ).toHaveCount(0);
  });

  test("comparativo já em tela sobrevive à falha de uma revalidação", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.clock.install();
    let failing = false;
    await serveComparison(page, ({ params }) =>
      failing
        ? { status: 500, body: { error: true, code: "SERVER_ERROR", message: "Erro interno." } }
        : comparisonForRequest(params),
    );
    await openTimeline(page);
    await compareSessions(page, [MIDDLE, NEWER]);
    await expect(column(page, MIDDLE)).toBeVisible();

    failing = true;
    await page.clock.fastForward(WITHIN_PHOTO_URL_TTL);

    await expect(
      compareDialog(page).getByText(
        "Não foi possível atualizar a comparação. As fotos podem expirar em breve.",
      ),
    ).toBeVisible();
    await expect(column(page, MIDDLE)).toBeVisible();
    await expect(column(page, NEWER)).toBeVisible();
  });

  test("a falha de revalidação não troca as colunas pela tela de erro", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.clock.install();
    let failing = false;
    await serveComparison(page, ({ params }) =>
      failing
        ? { status: 500, body: { error: true, code: "SERVER_ERROR", message: "Erro interno." } }
        : comparisonForRequest(params),
    );
    await openTimeline(page);
    await compareSessions(page, [MIDDLE, NEWER]);
    await expect(column(page, MIDDLE)).toBeVisible();

    failing = true;
    await page.clock.fastForward(WITHIN_PHOTO_URL_TTL);
    await expect(
      compareDialog(page).getByText(
        "Não foi possível atualizar a comparação. As fotos podem expirar em breve.",
      ),
    ).toBeVisible();

    await expect(
      compareDialog(page).getByRole("heading", {
        name: "Não foi possível carregar a comparação",
      }),
    ).toHaveCount(0);
    await expect(compareDialog(page).getByRole("region")).toHaveCount(2);
  });
});

// ---------------------------------------------------------------------------
// Foto ampliada a partir do comparativo
// ---------------------------------------------------------------------------

test.describe("comparação — abrir a foto ampliada", () => {
  test.beforeEach(async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await serveComparison(page, ({ params }) => comparisonForRequest(params));
    await openTimeline(page);
  });

  test("clicar numa foto do comparativo a abre ampliada", async ({ page }) => {
    await compareSessions(page, [MIDDLE, NEWER]);
    const name = photoName(MIDDLE, "before", 1);

    await photoThumbnail(column(page, MIDDLE), name).click();

    const zoomed = zoomDialog(page, name);
    await expect(zoomed).toBeVisible();
    await expect(zoomedPhoto(zoomed, name)).toHaveAttribute("src", MIDDLE_BEFORE_1.url);
  });

  test("cada foto do momento abre a sua própria imagem", async ({ page }) => {
    await compareSessions(page, [MIDDLE, NEWER]);
    const name = photoName(MIDDLE, "before", 2);

    await photoThumbnail(column(page, MIDDLE), name).click();

    const zoomed = zoomDialog(page, name);
    await expect(zoomed).toBeVisible();
    await expect(zoomedPhoto(zoomed, name)).toHaveAttribute("src", MIDDLE_BEFORE_2.url);
    await expect(zoomDialog(page, photoName(MIDDLE, "before", 1))).toHaveCount(0);
  });

  test("a foto do momento depois também abre ampliada", async ({ page }) => {
    await compareSessions(page, [OLDER, MIDDLE]);
    await momentTab(column(page, OLDER), "Depois").click();
    const name = photoName(OLDER, "after", 1);

    await photoThumbnail(column(page, OLDER), name).click();

    await expect(zoomedPhoto(zoomDialog(page, name), name)).toHaveAttribute(
      "src",
      OLDER_AFTER.url,
    );
  });

  test("a foto da coluna da direita abre ampliada", async ({ page }) => {
    await compareSessions(page, [MIDDLE, NEWER]);
    const name = photoName(NEWER, "before", 1);

    await photoThumbnail(column(page, NEWER), name).click();

    await expect(zoomedPhoto(zoomDialog(page, name), name)).toHaveAttribute(
      "src",
      NEWER_BEFORE.url,
    );
  });

  test("a foto abre no tamanho original", async ({ page }) => {
    await compareSessions(page, [MIDDLE, NEWER]);
    const name = photoName(MIDDLE, "before", 1);

    await photoThumbnail(column(page, MIDDLE), name).click();

    await expect(zoomLevel(zoomDialog(page, name))).toHaveText("100%");
  });

  test("momento sem foto não oferece nada para ampliar", async ({ page }) => {
    await compareSessions(page, [OLDER, MIDDLE]);

    await expect(column(page, OLDER).getByText(NO_PHOTO_MESSAGE)).toBeVisible();
    await expect(column(page, OLDER).getByRole("tabpanel").getByRole("button")).toHaveCount(0);
  });
});

test.describe("comparação — sair da foto ampliada", () => {
  const ZOOMED_NAME = photoName(MIDDLE, "before", 1);

  test.beforeEach(async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await serveComparison(page, ({ params }) => comparisonForRequest(params));
    await openTimeline(page);
    await compareSessions(page, [MIDDLE, NEWER]);
    await photoThumbnail(column(page, MIDDLE), ZOOMED_NAME).click();
    await expect(zoomDialog(page, ZOOMED_NAME)).toBeVisible();
  });

  test("a tecla Esc fecha a foto ampliada e mantém o comparativo aberto", async ({ page }) => {
    await page.keyboard.press("Escape");

    await expect(zoomDialog(page, ZOOMED_NAME)).toHaveCount(0);
    await expect(compareDialog(page)).toBeVisible();
    await expect(compareDialog(page).getByRole("region")).toHaveCount(2);
  });

  test("depois do Esc o comparativo continua trocando de momento", async ({ page }) => {
    await page.keyboard.press("Escape");
    await expect(zoomDialog(page, ZOOMED_NAME)).toHaveCount(0);

    await momentTab(column(page, MIDDLE), "Depois").click();

    await expect(
      column(page, MIDDLE).getByRole("img", { name: photoName(MIDDLE, "after", 1) }),
    ).toBeVisible();
  });

  test("clicar fora fecha a foto ampliada e mantém o comparativo aberto", async ({ page }) => {
    await page.mouse.click(5, 5);

    await expect(zoomDialog(page, ZOOMED_NAME)).toHaveCount(0);
    await expect(compareDialog(page)).toBeVisible();
    await expect(compareDialog(page).getByRole("region")).toHaveCount(2);
  });

  test("depois do clique fora o comparativo continua abrindo outra foto", async ({ page }) => {
    await page.mouse.click(5, 5);
    await expect(zoomDialog(page, ZOOMED_NAME)).toHaveCount(0);

    const other = photoName(MIDDLE, "before", 2);
    await photoThumbnail(column(page, MIDDLE), other).click();

    await expect(zoomedPhoto(zoomDialog(page, other), other)).toHaveAttribute(
      "src",
      MIDDLE_BEFORE_2.url,
    );
  });

  test("o botão fechar da foto ampliada mantém o comparativo aberto", async ({ page }) => {
    await zoomDialog(page, ZOOMED_NAME).getByRole("button", { name: "Fechar" }).click();

    await expect(zoomDialog(page, ZOOMED_NAME)).toHaveCount(0);
    await expect(compareDialog(page)).toBeVisible();
    await expect(compareDialog(page).getByRole("region")).toHaveCount(2);
  });

  test("depois de fechar a foto o comparativo ainda pode ser encerrado", async ({ page }) => {
    await zoomDialog(page, ZOOMED_NAME).getByRole("button", { name: "Fechar" }).click();
    await expect(zoomDialog(page, ZOOMED_NAME)).toHaveCount(0);

    await compareDialog(page).getByRole("button", { name: "Fechar" }).click();

    await expect(compareDialog(page)).toBeHidden();
    await expect(sessionCheckbox(page, MIDDLE)).toBeChecked();
  });
});

test.describe("comparação — zoom da foto ampliada", () => {
  const ZOOMED_NAME = photoName(MIDDLE, "before", 1);

  async function openZoomed(
    page: Page,
  ): Promise<{ zoomed: Locator; image: Locator }> {
    await compareSessions(page, [MIDDLE, NEWER]);
    await photoThumbnail(column(page, MIDDLE), ZOOMED_NAME).click();
    const zoomed = zoomDialog(page, ZOOMED_NAME);
    await expect(zoomLevel(zoomed)).toHaveText("100%");
    return { zoomed, image: zoomedPhoto(zoomed, ZOOMED_NAME) };
  }

  test.beforeEach(async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await serveComparison(page, ({ params }) => comparisonForRequest(params));
    await openTimeline(page);
  });

  test("rolar sobre a foto a amplia", async ({ page }) => {
    const { zoomed, image } = await openZoomed(page);
    const original = await photoWidth(image);

    await scrollOverPhoto(page, image, -120);

    await expect(zoomLevel(zoomed)).toHaveText("125%");
    expect(await photoWidth(image)).toBeGreaterThan(original);
  });

  test("rolar no sentido oposto reduz a foto já ampliada", async ({ page }) => {
    const { zoomed, image } = await openZoomed(page);
    await scrollOverPhoto(page, image, -120, 2);
    await expect(zoomLevel(zoomed)).toHaveText("150%");

    await scrollOverPhoto(page, image, 120);

    await expect(zoomLevel(zoomed)).toHaveText("125%");
  });

  test("a rolagem não amplia a foto além do limite", async ({ page }) => {
    const { zoomed, image } = await openZoomed(page);

    await scrollOverPhoto(page, image, -120, 16);

    await expect(zoomLevel(zoomed)).toHaveText("400%");
    await expect(zoomControl(zoomed, "Ampliar zoom")).toBeDisabled();
    await expect(zoomControl(zoomed, "Reduzir zoom")).toBeEnabled();
  });

  test("a rolagem não reduz a foto abaixo do tamanho original", async ({ page }) => {
    const { zoomed, image } = await openZoomed(page);
    const original = await photoWidth(image);

    await scrollOverPhoto(page, image, 120, 4);

    await expect(zoomLevel(zoomed)).toHaveText("100%");
    expect(await photoWidth(image)).toBe(original);
  });

  test("no tamanho original só o controle de ampliar fica disponível", async ({ page }) => {
    const { zoomed } = await openZoomed(page);

    await expect(zoomControl(zoomed, "Reduzir zoom")).toBeDisabled();
    await expect(zoomControl(zoomed, "Redefinir zoom")).toBeDisabled();
    await expect(zoomControl(zoomed, "Ampliar zoom")).toBeEnabled();
  });

  test("os controles ampliam e reduzem a foto", async ({ page }) => {
    const { zoomed, image } = await openZoomed(page);
    const original = await photoWidth(image);

    await zoomControl(zoomed, "Ampliar zoom").click();
    await expect(zoomLevel(zoomed)).toHaveText("125%");
    expect(await photoWidth(image)).toBeGreaterThan(original);

    await zoomControl(zoomed, "Reduzir zoom").click();
    await expect(zoomLevel(zoomed)).toHaveText("100%");
    expect(await photoWidth(image)).toBe(original);
  });

  test("os controles refletem o zoom aplicado pela rolagem", async ({ page }) => {
    const { zoomed, image } = await openZoomed(page);

    await scrollOverPhoto(page, image, -120);
    await zoomControl(zoomed, "Ampliar zoom").click();

    await expect(zoomLevel(zoomed)).toHaveText("150%");
    await expect(zoomControl(zoomed, "Reduzir zoom")).toBeEnabled();
    await expect(zoomControl(zoomed, "Redefinir zoom")).toBeEnabled();
  });

  test("redefinir devolve a foto ao tamanho original", async ({ page }) => {
    const { zoomed, image } = await openZoomed(page);
    const original = await photoWidth(image);
    await scrollOverPhoto(page, image, -120, 3);
    await expect(zoomLevel(zoomed)).toHaveText("175%");

    await zoomControl(zoomed, "Redefinir zoom").click();

    await expect(zoomLevel(zoomed)).toHaveText("100%");
    expect(await photoWidth(image)).toBe(original);
  });

  test("reabrir a foto ampliada descarta o zoom anterior", async ({ page }) => {
    const { zoomed, image } = await openZoomed(page);
    await scrollOverPhoto(page, image, -120, 2);
    await expect(zoomLevel(zoomed)).toHaveText("150%");

    await page.keyboard.press("Escape");
    await expect(zoomed).toHaveCount(0);
    await photoThumbnail(column(page, MIDDLE), ZOOMED_NAME).click();

    await expect(zoomLevel(zoomDialog(page, ZOOMED_NAME))).toHaveText("100%");
  });

  test("o zoom de uma foto não vaza para a foto seguinte", async ({ page }) => {
    const { zoomed, image } = await openZoomed(page);
    await scrollOverPhoto(page, image, -120, 2);
    await expect(zoomLevel(zoomed)).toHaveText("150%");
    await page.keyboard.press("Escape");
    await expect(zoomed).toHaveCount(0);

    const other = photoName(MIDDLE, "before", 2);
    await photoThumbnail(column(page, MIDDLE), other).click();

    await expect(zoomLevel(zoomDialog(page, other))).toHaveText("100%");
  });
});

// ---------------------------------------------------------------------------
// Alcançar as bordas da foto ampliada
// ---------------------------------------------------------------------------

test.describe("comparação — deslocar a foto ampliada", () => {
  const ZOOMED_NAME = photoName(MIDDLE, "before", 1);
  const LARGE_URL = "/e2e-photos/foto-grande.png";
  // Uma foto maior que o viewport do lightbox é o que torna o deslocamento
  // observável: ampliada, ela tem bordas para fora da área visível.
  const LARGE_BODY = solidPng(1200, 1200);
  const LARGE_PHOTO: Photo = {
    id: "foto-grande",
    type: "before",
    url: LARGE_URL,
    thumbnail_url: LARGE_URL,
    created_at: "2026-01-01T10:00:00",
  };

  type Box = { x: number; y: number; width: number; height: number };

  /** Área visível do lightbox: o container que recorta o que passa da foto. */
  function zoomViewport(scope: Locator): Locator {
    return zoomedPhoto(scope, ZOOMED_NAME).locator("xpath=..");
  }

  /** Deslocamento da foto em relação a uma medição anterior, em pixels inteiros. */
  async function shiftFrom(image: Locator, origin: Box): Promise<{ x: number; y: number }> {
    const box = await photoBox(image);
    return { x: Math.round(box.x - origin.x), y: Math.round(box.y - origin.y) };
  }

  async function dragBy(
    page: Page,
    from: { x: number; y: number },
    by: { x: number; y: number },
    button: "left" | "right" = "left",
  ): Promise<void> {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down({ button });
    await page.mouse.move(from.x + by.x, from.y + by.y, { steps: 10 });
    await page.mouse.up({ button });
  }

  /**
   * Arrasta a partir do centro da área visível. Ampliada, a foto começa fora da
   * janela — só um ponto da área visível serve como origem do gesto.
   */
  async function dragOverViewport(
    page: Page,
    viewport: Locator,
    by: { x: number; y: number },
    button: "left" | "right" = "left",
  ): Promise<void> {
    const box = await photoBox(viewport);
    await dragBy(page, { x: box.x + box.width / 2, y: box.y + box.height / 2 }, by, button);
  }

  /** Abre a foto grande ampliada, já com a imagem carregada e medida. */
  async function openLargePhoto(page: Page): Promise<{
    zoomed: Locator;
    image: Locator;
    viewport: Locator;
    original: Box;
  }> {
    await compareSessions(page, [MIDDLE, NEWER]);
    await photoThumbnail(column(page, MIDDLE), ZOOMED_NAME).click();
    const zoomed = zoomDialog(page, ZOOMED_NAME);
    await expect(zoomLevel(zoomed)).toHaveText("100%");
    const image = zoomedPhoto(zoomed, ZOOMED_NAME);
    // A imagem só ganha dimensão depois de carregada: medir antes daria 0.
    await expect.poll(async () => (await photoBox(image)).width > 300).toBe(true);
    return { zoomed, image, viewport: zoomViewport(zoomed), original: await photoBox(image) };
  }

  async function zoomToMax(page: Page, zoomed: Locator, image: Locator): Promise<void> {
    await scrollOverPhoto(page, image, -120, 12);
    await expect(zoomLevel(zoomed)).toHaveText("400%");
  }

  type PointerProbeWindow = Window & { __pointerDownDefaults?: boolean[] };

  /** Registra, por gesto, se a ação padrão do navegador foi suprimida. */
  async function watchPointerDown(page: Page): Promise<void> {
    await page.evaluate(() => {
      const scope = window as PointerProbeWindow;
      scope.__pointerDownDefaults = [];
      document.addEventListener("pointerdown", (event) => {
        scope.__pointerDownDefaults?.push(event.defaultPrevented);
      });
    });
  }

  async function pointerDownDefaults(page: Page): Promise<boolean[]> {
    return page.evaluate(() => (window as PointerProbeWindow).__pointerDownDefaults ?? []);
  }

  type ArrowProbeWindow = Window & { __arrowKeyDefaults?: boolean[] };

  /** Registra, por seta pressionada, se a ação padrão do navegador foi suprimida. */
  async function watchArrowKeys(page: Page): Promise<void> {
    await page.evaluate(() => {
      const scope = window as ArrowProbeWindow;
      scope.__arrowKeyDefaults = [];
      document.addEventListener("keydown", (event) => {
        if (event.key.startsWith("Arrow")) scope.__arrowKeyDefaults?.push(event.defaultPrevented);
      });
    });
  }

  async function arrowKeyDefaults(page: Page): Promise<boolean[]> {
    return page.evaluate(() => (window as ArrowProbeWindow).__arrowKeyDefaults ?? []);
  }

  test.beforeEach(async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await page.route(`**${LARGE_URL}`, async (route) => {
      await route.fulfill({ status: 200, contentType: "image/png", body: LARGE_BODY });
    });
    await serveComparison(page, () => ({
      status: 200,
      body: {
        data: {
          session_a: { ...comparisonSide(MIDDLE), before_photos: [LARGE_PHOTO], after_photos: [] },
          session_b: comparisonSide(NEWER),
        },
      },
    }));
    await openTimeline(page);
  });

  test("arrastar com o mouse desloca a foto ampliada até as bordas dela", async ({ page }) => {
    const { zoomed, image, viewport } = await openLargePhoto(page);
    await zoomToMax(page, zoomed, image);
    const zoomedBox = await photoBox(image);

    await dragOverViewport(page, viewport, { x: 120, y: 90 });

    await expect.poll(() => shiftFrom(image, zoomedBox)).toEqual({ x: 120, y: 90 });

    // Arrastar muito além não solta a foto do viewport: no limite, a borda dela
    // encosta na borda da área visível, sem deixar faixa vazia.
    for (let i = 0; i < 3; i += 1) {
      await dragBy(page, { x: 150, y: 200 }, { x: 900, y: 300 });
    }

    const viewportBox = await photoBox(viewport);
    const farBox = await photoBox(image);
    expect.soft(Math.abs(farBox.x - viewportBox.x)).toBeLessThan(2);
    expect.soft(Math.abs(farBox.y - viewportBox.y)).toBeLessThan(2);
    expect.soft(farBox.width).toBe(zoomedBox.width);
  });

  test("o gesto de deslocar não deixa o navegador arrastar a imagem", async ({ page }) => {
    const { zoomed, image, viewport } = await openLargePhoto(page);
    // Uma imagem arrastável emite `dragstart` no primeiro pixel do gesto, e o
    // `pointercancel` que vem atrás encerra o deslocamento quase no início.
    await expect.soft(image).toHaveAttribute("draggable", "false");
    await watchPointerDown(page);

    // No tamanho original não há deslocamento em curso: o gesto continua sendo
    // um clique comum e a ação padrão do navegador segue valendo.
    await dragOverViewport(page, viewport, { x: 40, y: 30 });

    expect.soft(await pointerDownDefaults(page)).toEqual([false]);

    await zoomToMax(page, zoomed, image);
    const zoomedBox = await photoBox(image);
    await dragOverViewport(page, viewport, { x: 80, y: 60 });

    expect.soft(await pointerDownDefaults(page)).toEqual([false, true]);
    await expect.poll(() => shiftFrom(image, zoomedBox)).toEqual({ x: 80, y: 60 });
  });

  test("no tamanho original nem o arraste nem as setas deslocam a foto", async ({ page }) => {
    const { zoomed, image } = await openLargePhoto(page);
    const original = await photoBox(image);
    const start = { x: original.x + original.width / 2, y: original.y + original.height / 2 };

    await dragBy(page, start, { x: 200, y: 160 });

    await expect(zoomLevel(zoomed)).toHaveText("100%");
    expect.soft(await shiftFrom(image, original)).toEqual({ x: 0, y: 0 });

    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowUp");

    expect.soft(await shiftFrom(image, original)).toEqual({ x: 0, y: 0 });
  });

  test("as setas do teclado deslocam a foto ampliada nos dois sentidos, sem passar o foco para ela", async ({
    page,
  }) => {
    const { zoomed, image, viewport } = await openLargePhoto(page);
    await zoomToMax(page, zoomed, image);
    const zoomedBox = await photoBox(image);

    // Nenhum Tab até aqui: as setas valem a partir do foco que abrir a foto deixa.
    expect
      .soft(await viewport.evaluate((el) => el.contains(document.activeElement)))
      .toBe(false);

    // Ir para a esquerda revela a borda esquerda da foto: ela caminha para a direita.
    await page.keyboard.press("ArrowLeft");
    await expect.poll(() => shiftFrom(image, zoomedBox)).toEqual({ x: 40, y: 0 });

    await page.keyboard.press("ArrowUp");
    await expect.poll(() => shiftFrom(image, zoomedBox)).toEqual({ x: 40, y: 40 });

    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowDown");
    await expect.poll(() => shiftFrom(image, zoomedBox)).toEqual({ x: -40, y: 0 });
  });

  test("fechar a foto ampliada devolve as setas do teclado à página", async ({ page }) => {
    const { zoomed, image } = await openLargePhoto(page);
    await zoomToMax(page, zoomed, image);
    await watchArrowKeys(page);

    await page.keyboard.press("ArrowLeft");

    // Com a foto ampliada em tela, a seta é consumida para deslocá-la.
    expect.soft(await arrowKeyDefaults(page)).toEqual([true]);

    await page.keyboard.press("Escape");
    await expect(zoomed).toHaveCount(0);
    await page.keyboard.press("ArrowLeft");

    // Fechada, a seta volta a rolar a página em vez de continuar capturada.
    expect.soft(await arrowKeyDefaults(page)).toEqual([true, false]);
  });

  test("redefinir o zoom recentraliza a foto deslocada", async ({ page }) => {
    const { zoomed, image, viewport } = await openLargePhoto(page);
    const original = await photoBox(image);
    await zoomToMax(page, zoomed, image);
    const zoomedBox = await photoBox(image);
    await dragOverViewport(page, viewport, { x: 200, y: 150 });
    await expect.poll(() => shiftFrom(image, zoomedBox)).toEqual({ x: 200, y: 150 });

    await zoomControl(zoomed, "Redefinir zoom").click();

    await expect(zoomLevel(zoomed)).toHaveText("100%");
    await expect.poll(() => shiftFrom(image, original)).toEqual({ x: 0, y: 0 });
  });

  test("reduzir o zoom até o tamanho original recentraliza a foto deslocada", async ({ page }) => {
    const { zoomed, image, viewport } = await openLargePhoto(page);
    const original = await photoBox(image);
    await zoomToMax(page, zoomed, image);
    const zoomedBox = await photoBox(image);
    await dragOverViewport(page, viewport, { x: 200, y: 150 });
    await expect.poll(() => shiftFrom(image, zoomedBox)).toEqual({ x: 200, y: 150 });

    await scrollOverPhoto(page, image, 120, 12);

    await expect(zoomLevel(zoomed)).toHaveText("100%");
    await expect.poll(() => shiftFrom(image, original)).toEqual({ x: 0, y: 0 });
  });

  test("arrastar com o botão secundário não desloca a foto ampliada", async ({ page }) => {
    const { zoomed, image, viewport } = await openLargePhoto(page);
    await zoomToMax(page, zoomed, image);
    const zoomedBox = await photoBox(image);

    await dragOverViewport(page, viewport, { x: 150, y: 120 }, "right");

    expect.soft(await shiftFrom(image, zoomedBox)).toEqual({ x: 0, y: 0 });

    // O botão principal continua funcionando depois disso.
    await dragOverViewport(page, viewport, { x: 60, y: 40 });

    await expect.poll(() => shiftFrom(image, zoomedBox)).toEqual({ x: 60, y: 40 });
  });

  test("reabrir a foto ampliada descarta o deslocamento anterior", async ({ page }) => {
    const { zoomed, image, viewport } = await openLargePhoto(page);
    const original = await photoBox(image);
    await zoomToMax(page, zoomed, image);
    const zoomedBox = await photoBox(image);
    await dragOverViewport(page, viewport, { x: 180, y: 140 });
    await expect.poll(() => shiftFrom(image, zoomedBox)).toEqual({ x: 180, y: 140 });

    await page.keyboard.press("Escape");
    await expect(zoomed).toHaveCount(0);
    await photoThumbnail(column(page, MIDDLE), ZOOMED_NAME).click();

    const reopened = zoomDialog(page, ZOOMED_NAME);
    await expect(zoomLevel(reopened)).toHaveText("100%");
    await expect
      .poll(() => shiftFrom(zoomedPhoto(reopened, ZOOMED_NAME), original))
      .toEqual({ x: 0, y: 0 });
  });
});

// ---------------------------------------------------------------------------
// A renovação das URLs assinadas com a foto ampliada em tela
// ---------------------------------------------------------------------------

test.describe("comparação — foto ampliada durante a renovação da assinatura", () => {
  const ZOOMED_NAME = photoName(MIDDLE, "before", 1);
  const PHOTO_PATH = "/e2e-photos/foto-assinada.png";
  const LARGE_BODY = solidPng(1200, 1200);

  const signedPhoto = (signature: number): Photo => ({
    id: "foto-assinada",
    type: "before",
    url: `${PHOTO_PATH}?assinatura=${signature}`,
    thumbnail_url: `${PHOTO_PATH}?assinatura=${signature}`,
    created_at: "2026-01-01T10:00:00",
  });

  test("a renovação da assinatura preserva o zoom e o deslocamento em uso", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.clock.install();
    await page.route(`**${PHOTO_PATH}*`, async (route) => {
      await route.fulfill({ status: 200, contentType: "image/png", body: LARGE_BODY });
    });
    await serveComparison(page, ({ attempt }) => ({
      status: 200,
      body: {
        data: {
          session_a: {
            ...comparisonSide(MIDDLE),
            before_photos: [signedPhoto(attempt)],
            after_photos: [],
          },
          session_b: comparisonSide(NEWER),
        },
      },
    }));
    await openTimeline(page);
    await compareSessions(page, [MIDDLE, NEWER]);
    await photoThumbnail(column(page, MIDDLE), ZOOMED_NAME).click();

    const zoomed = zoomDialog(page, ZOOMED_NAME);
    const image = zoomedPhoto(zoomed, ZOOMED_NAME);
    await expect(image).toHaveAttribute("src", `${PHOTO_PATH}?assinatura=1`);
    await expect.poll(async () => (await photoBox(image)).width > 300).toBe(true);
    await scrollOverPhoto(page, image, -120, 12);
    await expect(zoomLevel(zoomed)).toHaveText("400%");
    const zoomedBox = await photoBox(image);
    const viewport = image.locator("xpath=..");
    const viewportBox = await photoBox(viewport);
    await page.mouse.move(viewportBox.x + viewportBox.width / 2, viewportBox.y + viewportBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      viewportBox.x + viewportBox.width / 2 + 150,
      viewportBox.y + viewportBox.height / 2 + 100,
      { steps: 10 },
    );
    await page.mouse.up();
    await expect
      .poll(async () => {
        const box = await photoBox(image);
        return { x: Math.round(box.x - zoomedBox.x), y: Math.round(box.y - zoomedBox.y) };
      })
      .toEqual({ x: 150, y: 100 });

    // A troca da URL é um detalhe técnico de fundo: quem está examinando a foto
    // ampliada não pode perder o enquadramento por causa dela.
    await page.clock.fastForward(WITHIN_PHOTO_URL_TTL);

    await expect(image).toHaveAttribute("src", `${PHOTO_PATH}?assinatura=2`);
    await expect.soft(zoomLevel(zoomed)).toHaveText("400%");
    const afterBox = await photoBox(image);
    expect.soft(Math.round(afterBox.x - zoomedBox.x)).toBe(150);
    expect.soft(Math.round(afterBox.y - zoomedBox.y)).toBe(100);
  });
});

// ---------------------------------------------------------------------------
// Fotos buscadas conforme o momento aberto
// ---------------------------------------------------------------------------

test.describe("comparação — carregamento das fotos sob demanda", () => {
  const PIXEL_BODY = Buffer.from(PIXEL_PNG.split(",")[1], "base64");
  const SERVED_BEFORE = servedPhoto("momento-antes", "before");
  const SERVED_AFTER = servedPhoto("momento-depois", "after");

  function servedPhoto(tag: string, type: PhotoType): Photo {
    const url = `/e2e-photos/${tag}.png`;
    return { id: tag, type, url, thumbnail_url: url, created_at: "2026-01-01T10:00:00" };
  }

  /** Registra cada arquivo de foto realmente buscado pela página. */
  async function servePhotoFiles(page: Page): Promise<string[]> {
    const requested: string[] = [];
    await page.route("**/e2e-photos/*", async (route) => {
      requested.push(new URL(route.request().url()).pathname);
      await route.fulfill({ status: 200, contentType: "image/png", body: PIXEL_BODY });
    });
    return requested;
  }

  test("as fotos do momento fechado só são buscadas ao abri-lo", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    const requested = await servePhotoFiles(page);
    await serveComparison(page, () => ({
      status: 200,
      body: {
        data: {
          session_a: {
            ...comparisonSide(MIDDLE),
            before_photos: [SERVED_BEFORE],
            after_photos: [SERVED_AFTER],
          },
          session_b: comparisonSide(NEWER),
        },
      },
    }));
    await openTimeline(page);

    await compareSessions(page, [MIDDLE, NEWER]);
    await expect
      .poll(() => requested)
      .toEqual([SERVED_BEFORE.url]);

    await momentTab(column(page, MIDDLE), "Depois").click();

    await expect.poll(() => requested).toContain(SERVED_AFTER.url);
  });
});

// ---------------------------------------------------------------------------
// A mesma comparação a partir da ficha do paciente
// ---------------------------------------------------------------------------

test.describe("ficha do paciente — comparação de sessões", () => {
  async function openRecordTab(page: Page): Promise<void> {
    await serveTimeline(page, THREE_SESSIONS);
    await page.goto(PROFILE_URL);
    await page.getByRole("tab", { name: "Histórico" }).click();
    await expect(page.getByText("3 atendimento(s)")).toBeVisible();
  }

  test("a aba do prontuário permite marcar duas sessões e comparar", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "professional" });
    await serveComparison(page, ({ params }) => comparisonForRequest(params));
    await openRecordTab(page);

    await compareSessions(page, [MIDDLE, NEWER]);

    await expect(column(page, MIDDLE)).toBeVisible();
    await expect(column(page, NEWER)).toBeVisible();
  });

  test("a aba do prontuário mantém a comparação indisponível com uma só sessão", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "professional" });
    await openRecordTab(page);

    await sessionCheckbox(page, MIDDLE).click();

    await expect(compareButton(page)).toBeDisabled();
  });
});
