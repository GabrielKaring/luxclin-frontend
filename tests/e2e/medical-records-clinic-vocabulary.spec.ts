import { expect, test, type Locator, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { exactText } from "./fixtures/text";
import { CLINIC_PRODUCT_VOCABULARY, IDS } from "./stub/fixtures";


const FRESH_APPOINTMENT = IDS.appointmentInProgress;
const TIMELINE_URL_PATH = `/api/proxy/api/v1/clients/${IDS.client}/timeline`;
const VOCABULARY_URL_PATH = "/api/proxy/api/v1/clinical/applied-products";

const CLINIC_NAMES = CLINIC_PRODUCT_VOCABULARY.map((product) => product.name);
const MAX_CLINIC_SUGGESTIONS = 10;

type TimelineFixture = {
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

let entrySeq = 0;

function makeEntry(date: string, products: string[]): TimelineFixture {
  entrySeq += 1;
  const suffix = String(entrySeq).padStart(2, "0");
  return {
    id: `eeeeeeee-eeee-4eee-8eee-eeeeeeeeee${suffix}`,
    appointment_id: `ffffffff-ffff-4fff-8fff-ffffffffff${suffix}`,
    // O backend devolve datetime ISO em UTC; 17:00Z cai no mesmo dia local.
    date: `${date}T17:00:00.000000Z`,
    procedure_name: "Sessão anterior",
    professional_name: "Dra. E2E",
    notes_summary: "Resumo da sessão.",
    notes: "Evolução registrada na sessão anterior.",
    skin_observations: [],
    applied_products: products,
    status: "finalized",
    photos: [],
    addenda: [],
  };
}

/** Serve a linha do tempo do paciente com as entradas informadas. */
async function stubTimeline(page: Page, entries: TimelineFixture[]): Promise<void> {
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

function recordsUrl(appointment: string): string {
  return `/patients/${IDS.client}/records?appointment=${appointment}`;
}

function dialog(page: Page): Locator {
  return page.getByRole("dialog");
}

function productField(page: Page): Locator {
  return dialog(page).getByLabel("Produtos aplicados");
}

function suggestionList(page: Page): Locator {
  return dialog(page).getByRole("listbox");
}

function suggestions(page: Page): Locator {
  return dialog(page).getByRole("option");
}

function suggestion(page: Page, name: string): Locator {
  return dialog(page).getByRole("option", { name, exact: true });
}

/** Chip do produto já adicionado — o `span` distingue da opção de mesmo texto. */
function productChip(page: Page, name: string): Locator {
  return dialog(page).locator("span").filter({ hasText: exactText(name) });
}

async function openDrawer(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Prontuário" }).click();
  await expect(dialog(page)).toBeVisible();
}

// ---------------------------------------------------------------------------
// Paciente sem histórico: o vocabulário da clínica é a única origem
// ---------------------------------------------------------------------------

test.describe("produtos aplicados — vocabulário da clínica", () => {
  test("paciente novo recebe os produtos da clínica, do mais usado ao menos usado", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin", fault: "vocabulary-seeded" });
    await stubTimeline(page, []);
    await page.goto(recordsUrl(FRESH_APPOINTMENT));
    await expect(page.getByText("Nenhum atendimento registrado ainda")).toBeVisible();
    await openDrawer(page);

    await productField(page).click();

    await expect(suggestions(page)).toHaveText(CLINIC_NAMES.slice(0, MAX_CLINIC_SUGGESTIONS));
    // A lista da clínica é maior que o teto: a cauda menos usada fica de fora.
    for (const excess of CLINIC_NAMES.slice(MAX_CLINIC_SUGGESTIONS)) {
      await expect.soft(suggestion(page, excess)).toHaveCount(0);
    }

    // Digitar filtra o vocabulário da clínica como filtra o do paciente.
    await productField(page).pressSequentially("glic");
    await expect(suggestions(page)).toHaveText(["Ácido glicólico"]);
  });

  test("clínica sem produtos registrados não abre lista para paciente novo", async ({
    page,
    context,
  }) => {
    // Sem a falha de seed, o stub responde vocabulário vazio.
    await seedAuth(context, { role: "admin" });
    await stubTimeline(page, []);
    await page.goto(recordsUrl(FRESH_APPOINTMENT));
    await expect(page.getByText("Nenhum atendimento registrado ainda")).toBeVisible();
    await openDrawer(page);

    await productField(page).click();

    await expect(suggestionList(page)).toHaveCount(0);
    await expect(suggestions(page)).toHaveCount(0);
  });

  test("escolher um produto da clínica preenche o campo e vira produto da sessão", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin", fault: "vocabulary-seeded" });
    const payloads: unknown[] = [];
    page.on("request", (request) => {
      if (request.method() !== "POST") return;
      if (!new URL(request.url()).pathname.endsWith("/records")) return;
      payloads.push(request.postDataJSON());
    });
    await stubTimeline(page, []);
    await page.goto(recordsUrl(FRESH_APPOINTMENT));
    await expect(page.getByText("Nenhum atendimento registrado ainda")).toBeVisible();
    await openDrawer(page);

    await dialog(page).getByLabel("Evolução clínica *").fill("Primeira sessão da paciente.");
    await productField(page).pressSequentially("toxina");
    await suggestion(page, "Toxina botulínica").click();
    await expect(productField(page)).toHaveValue("Toxina botulínica");
    await productField(page).press("Enter");
    await expect(productChip(page, "Toxina botulínica")).toBeVisible();

    await dialog(page).getByRole("button", { name: "Salvar prontuário" }).click();
    await expect(page.getByText("Prontuário salvo.")).toBeVisible();

    expect(payloads).toHaveLength(1);
    expect((payloads[0] as { applied_products: string[] }).applied_products).toEqual([
      "Toxina botulínica",
    ]);
  });
});

// ---------------------------------------------------------------------------
// Duas origens juntas: paciente antes, clínica depois, sem repetir
// ---------------------------------------------------------------------------

test.describe("produtos aplicados — histórico do paciente e clínica juntos", () => {
  test("produtos do paciente vêm antes dos da clínica e o repetido aparece uma vez", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin", fault: "vocabulary-seeded" });
    // "Vitamina C" está nas duas origens; "Ácido salicílico" só no paciente.
    await stubTimeline(page, [
      makeEntry("2026-07-15", ["Vitamina C"]),
      makeEntry("2026-07-01", ["Ácido salicílico"]),
    ]);
    await page.goto(recordsUrl(FRESH_APPOINTMENT));
    await expect(page.getByRole("tab", { name: /Histórico\s*2/ })).toBeVisible();
    await openDrawer(page);

    await productField(page).click();

    const clinicOnly = CLINIC_NAMES.filter((name) => name !== "Vitamina C");
    await expect(suggestions(page)).toHaveText([
      "Vitamina C",
      "Ácido salicílico",
      ...clinicOnly.slice(0, MAX_CLINIC_SUGGESTIONS),
    ]);

    await productField(page).pressSequentially("vitamina c");
    await expect(suggestions(page)).toHaveCount(1);
  });

  test("histórico que enche as dez vagas do paciente não apaga as sugestões da clínica", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin", fault: "vocabulary-seeded" });
    // 12 sessões, uma por produto: o dia 12 é a mais recente.
    const patientProducts = Array.from(
      { length: 12 },
      (_, index) => `Produto ${String(index + 1).padStart(2, "0")}`,
    );
    await stubTimeline(
      page,
      patientProducts.map((product, index) =>
        makeEntry(`2026-07-${String(index + 1).padStart(2, "0")}`, [product]),
      ),
    );
    await page.goto(recordsUrl(FRESH_APPOINTMENT));
    await expect(page.getByRole("tab", { name: /Histórico\s*12/ })).toBeVisible();
    await openDrawer(page);

    await productField(page).click();

    const patientTop = [...patientProducts].reverse().slice(0, 10);
    await expect(suggestions(page)).toHaveText([
      ...patientTop,
      ...CLINIC_NAMES.slice(0, MAX_CLINIC_SUGGESTIONS),
    ]);
    // O teto do paciente segue valendo: as duas sessões mais antigas ficam fora.
    await expect.soft(suggestion(page, "Produto 02")).toHaveCount(0);
    await expect.soft(suggestion(page, "Produto 01")).toHaveCount(0);
  });

  test("digitar valor fora das duas origens continua registrando o produto", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin", fault: "vocabulary-seeded" });
    const payloads: unknown[] = [];
    page.on("request", (request) => {
      if (request.method() !== "POST") return;
      if (!new URL(request.url()).pathname.endsWith("/records")) return;
      payloads.push(request.postDataJSON());
    });
    await stubTimeline(page, [makeEntry("2026-07-15", ["Ácido salicílico"])]);
    await page.goto(recordsUrl(FRESH_APPOINTMENT));
    await expect(page.getByRole("tab", { name: /Histórico\s*1/ })).toBeVisible();
    await openDrawer(page);

    await dialog(page).getByLabel("Evolução clínica *").fill("Sessão com produto novo.");
    // A clínica tem "Máscara de argila": o nome digitado é outro produto.
    await productField(page).fill("Máscara de argila verde importada");
    await productField(page).press("Enter");

    await expect(productChip(page, "Máscara de argila verde importada")).toBeVisible();
    await expect(productField(page)).toHaveValue("");

    await dialog(page).getByRole("button", { name: "Salvar prontuário" }).click();
    await expect(page.getByText("Prontuário salvo.")).toBeVisible();

    expect((payloads[0] as { applied_products: string[] }).applied_products).toEqual([
      "Máscara de argila verde importada",
    ]);
  });
});

// ---------------------------------------------------------------------------
// Vocabulário indisponível: o campo não perde função nem reclama
// ---------------------------------------------------------------------------

test.describe("produtos aplicados — vocabulário indisponível", () => {
  test("falha do vocabulário mantém sugestões do paciente, digitação livre e silêncio", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin", fault: "vocabulary-unavailable" });
    await stubTimeline(page, [
      makeEntry("2026-07-15", ["Ácido salicílico"]),
      makeEntry("2026-07-01", ["Niacinamida"]),
    ]);
    await page.goto(recordsUrl(FRESH_APPOINTMENT));
    await expect(page.getByRole("tab", { name: /Histórico\s*2/ })).toBeVisible();
    // Espera a resposta de erro do vocabulário chegar antes de julgar a tela.
    // Registrada antes do clique: se ela chegar durante a abertura do drawer, um
    // `waitForResponse` posterior perde o evento e trava até o timeout.
    const vocabulary = page.waitForResponse(
      (response) => new URL(response.url()).pathname === VOCABULARY_URL_PATH,
    );
    await openDrawer(page);
    await vocabulary;

    await productField(page).click();
    await expect(suggestions(page)).toHaveText(["Ácido salicílico", "Niacinamida"]);

    await expect.soft(page.locator("[data-sonner-toast]")).toHaveCount(0);
    await expect.soft(dialog(page).getByText(/falha|erro|indisponível/i)).toHaveCount(0);

    await productField(page).fill("Gel de calêndula");
    await productField(page).press("Enter");
    await expect(productChip(page, "Gel de calêndula")).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Momento do disparo: só quando o formulário abre
// ---------------------------------------------------------------------------

test.describe("produtos aplicados — quando o vocabulário é buscado", () => {
  test("formulário fechado não busca o vocabulário; abrir busca uma vez só", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin", fault: "vocabulary-seeded" });
    const vocabularyCalls: string[] = [];
    page.on("request", (request) => {
      if (new URL(request.url()).pathname === VOCABULARY_URL_PATH) {
        vocabularyCalls.push(request.method());
      }
    });
    await stubTimeline(page, [makeEntry("2026-07-15", ["Ácido salicílico"])]);

    await page.goto(recordsUrl(FRESH_APPOINTMENT));
    await expect(page.getByRole("tab", { name: /Histórico\s*1/ })).toBeVisible();
    await page.waitForLoadState("networkidle");

    expect(vocabularyCalls).toEqual([]);

    const firstCall = page.waitForRequest(
      (request) => new URL(request.url()).pathname === VOCABULARY_URL_PATH,
      { timeout: 5_000 },
    );
    await openDrawer(page);
    await firstCall;
    await productField(page).click();
    await expect(suggestion(page, "Ácido hialurônico")).toBeVisible();
    expect(vocabularyCalls).toEqual(["GET"]);

    // Fechar e reabrir aproveita o vocabulário já carregado.
    await dialog(page).getByRole("button", { name: "Fechar", exact: true }).click();
    await expect(dialog(page)).toBeHidden();
    await openDrawer(page);
    await productField(page).click();
    await expect(suggestion(page, "Ácido hialurônico")).toBeVisible();

    expect(vocabularyCalls).toEqual(["GET"]);
  });
});
