import { expect, test, type Locator, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { IDS } from "./stub/fixtures";

const RECORDS_URL = `/patients/${IDS.client}/records`;
const PROFILE_URL = `/patients/${IDS.client}`;
const TIMELINE_URL_PATH = `/api/proxy/api/v1/clients/${IDS.client}/timeline`;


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

function photo(tag: string, type: PhotoType): Photo {
  const url = `${PIXEL_PNG}#${tag}`;
  return { id: tag, type, url, thumbnail_url: url, created_at: "2026-01-01T10:00:00" };
}

function entry(
  id: string,
  date: string,
  procedure: string,
  photos: Photo[] = [],
): Entry {
  return {
    id,
    appointment_id: `appointment-${id}`,
    date,
    procedure_name: procedure,
    professional_name: "Dra. E2E",
    notes_summary: `Evolução da sessão de ${procedure}.`,
    notes: `Evolução da sessão de ${procedure}.`,
    skin_observations: [],
    applied_products: [],
    status: "finalized",
    photos,
    addenda: [],
  };
}

const OLDER_AFTER_PHOTO = photo("mais-antiga-depois", "after");
const MIDDLE_BEFORE_PHOTO = photo("intermediaria-antes", "before");
const MIDDLE_AFTER_PHOTO = photo("intermediaria-depois", "after");
const NEWER_BEFORE_PHOTO = photo("mais-recente-antes", "before");

const OLDER = {
  procedure: "Peeling Químico",
  date: "10/05/2026",
  entry: entry("record-older", "2026-05-10", "Peeling Químico", [OLDER_AFTER_PHOTO]),
};
const MIDDLE = {
  procedure: "Limpeza de Pele",
  date: "20/06/2026",
  entry: entry("record-middle", "2026-06-20", "Limpeza de Pele", [
    MIDDLE_BEFORE_PHOTO,
    MIDDLE_AFTER_PHOTO,
  ]),
};
const NEWER = {
  procedure: "Microagulhamento",
  date: "15/07/2026",
  entry: entry("record-newer", "2026-07-15", "Microagulhamento", [NEWER_BEFORE_PHOTO]),
};

const THREE_SESSIONS = [MIDDLE.entry, NEWER.entry, OLDER.entry];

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

/** Abre o prontuário do paciente com a linha do tempo já servida. */
async function openTimeline(page: Page, entries: Entry[] = THREE_SESSIONS): Promise<void> {
  await serveTimeline(page, entries);
  await page.goto(RECORDS_URL);
  await expect(page.getByText(`${entries.length} atendimento(s)`)).toBeVisible();
}

/** Caixa de seleção da sessão, identificada pela data do atendimento. */
function sessionCheckbox(page: Page, session: { date: string }): Locator {
  return page.getByRole("checkbox", {
    name: `Selecionar sessão de ${session.date} para comparar`,
  });
}

function compareButton(page: Page): Locator {
  return page.getByRole("button", { name: "Comparar sessões" });
}

function compareDialog(page: Page): Locator {
  return page.getByRole("dialog", { name: "Comparar evolução" });
}

/**
 * Coluna do comparativo: sobe do rótulo ("Antes"/"Depois") para o bloco que
 * reúne o cabeçalho da sessão e a foto correspondente.
 */
function comparePane(page: Page, label: "Antes" | "Depois"): Locator {
  return compareDialog(page).getByText(label, { exact: true }).locator("xpath=ancestor::div[2]");
}

/** Marca as sessões, na ordem informada, e abre o comparativo. */
async function compareSessions(
  page: Page,
  sessions: readonly { date: string }[],
): Promise<void> {
  for (const session of sessions) {
    await sessionCheckbox(page, session).click();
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
// Comparativo das duas sessões escolhidas
// ---------------------------------------------------------------------------

test.describe("comparação — par escolhido na linha do tempo", () => {
  test("comparar abre o comparativo das duas sessões marcadas", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page);

    await compareSessions(page, [MIDDLE, NEWER]);

    await expect(compareDialog(page)).toBeVisible();
  });

  test("a sessão mais antiga do par ocupa a coluna Antes", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page);

    await compareSessions(page, [MIDDLE, NEWER]);

    await expect(comparePane(page, "Antes")).toContainText(
      `${MIDDLE.date} — ${MIDDLE.procedure}`,
    );
    await expect(comparePane(page, "Antes")).not.toContainText(NEWER.date);
  });

  test("a sessão mais recente do par ocupa a coluna Depois", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page);

    await compareSessions(page, [MIDDLE, NEWER]);

    await expect(comparePane(page, "Depois")).toContainText(
      `${NEWER.date} — ${NEWER.procedure}`,
    );
    await expect(comparePane(page, "Depois")).not.toContainText(MIDDLE.date);
  });

  test("marcar a mais recente primeiro não a leva para a coluna Antes", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page);

    await compareSessions(page, [NEWER, MIDDLE]);

    await expect(comparePane(page, "Antes")).toContainText(
      `${MIDDLE.date} — ${MIDDLE.procedure}`,
    );
    await expect(comparePane(page, "Antes")).not.toContainText(NEWER.date);
  });

  test("o comparativo deixa de fora a sessão que não foi marcada", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page);

    await compareSessions(page, [MIDDLE, NEWER]);

    await expect(compareDialog(page).getByText(OLDER.procedure)).toHaveCount(0);
    await expect(compareDialog(page).getByText(OLDER.date)).toHaveCount(0);
  });

  test("a coluna Antes traz a foto de antes da sessão mais antiga", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page);

    await compareSessions(page, [MIDDLE, NEWER]);

    await expect(comparePane(page, "Antes").getByRole("img", { name: "Antes" })).toHaveAttribute(
      "src",
      MIDDLE_BEFORE_PHOTO.url,
    );
  });

  test("a coluna Depois traz a foto de depois da sessão mais recente", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page);

    await compareSessions(page, [OLDER, MIDDLE]);

    await expect(comparePane(page, "Depois").getByRole("img", { name: "Depois" })).toHaveAttribute(
      "src",
      MIDDLE_AFTER_PHOTO.url,
    );
  });

  test("sessão mais antiga sem foto de antes avisa a ausência", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page);

    await compareSessions(page, [OLDER, MIDDLE]);

    await expect(comparePane(page, "Antes").getByText("Sem foto antes")).toBeVisible();
    await expect(comparePane(page, "Antes").getByRole("img")).toHaveCount(0);
  });

  test("sessão mais recente sem foto de depois avisa a ausência", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page);

    await compareSessions(page, [MIDDLE, NEWER]);

    await expect(comparePane(page, "Depois").getByText("Sem foto depois")).toBeVisible();
    await expect(comparePane(page, "Depois").getByRole("img")).toHaveCount(0);
  });

  test("o comparativo não pede de novo qual sessão comparar", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page);

    await compareSessions(page, [MIDDLE, NEWER]);

    await expect(compareDialog(page).getByRole("combobox")).toHaveCount(0);
  });

  test("trocar o par depois de fechar o comparativo mostra as novas sessões", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page);
    await compareSessions(page, [MIDDLE, NEWER]);
    await compareDialog(page).getByRole("button", { name: "Fechar" }).click();
    await expect(compareDialog(page)).toBeHidden();

    await sessionCheckbox(page, NEWER).click();
    await sessionCheckbox(page, OLDER).click();
    await compareButton(page).click();

    await expect(comparePane(page, "Antes")).toContainText(
      `${OLDER.date} — ${OLDER.procedure}`,
    );
    await expect(comparePane(page, "Depois")).toContainText(
      `${MIDDLE.date} — ${MIDDLE.procedure}`,
    );
  });

  test("fechar o comparativo devolve a linha do tempo com o par ainda marcado", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openTimeline(page);
    await compareSessions(page, [MIDDLE, NEWER]);

    await compareDialog(page).getByRole("button", { name: "Fechar" }).click();

    await expect(compareDialog(page)).toBeHidden();
    await expect(sessionCheckbox(page, MIDDLE)).toBeChecked();
    await expect(sessionCheckbox(page, NEWER)).toBeChecked();
  });
});

// ---------------------------------------------------------------------------
// A mesma comparação a partir da ficha do paciente
// ---------------------------------------------------------------------------

test.describe("ficha do paciente — comparação de sessões", () => {
  async function openRecordTab(page: Page): Promise<void> {
    await serveTimeline(page, THREE_SESSIONS);
    await page.goto(PROFILE_URL);
    await page.getByRole("tab", { name: "Prontuário" }).click();
    await expect(page.getByText("3 atendimento(s)")).toBeVisible();
  }

  test("a aba do prontuário permite marcar duas sessões e comparar", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "professional" });
    await openRecordTab(page);

    await compareSessions(page, [MIDDLE, NEWER]);

    await expect(comparePane(page, "Antes")).toContainText(
      `${MIDDLE.date} — ${MIDDLE.procedure}`,
    );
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
