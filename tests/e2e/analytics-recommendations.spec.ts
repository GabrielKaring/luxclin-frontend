import { expect, test, type BrowserContext, type Locator, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { apiError } from "./fixtures/proxy-mock";
import { IDS, type Fault, type Role } from "./stub/fixtures";

const UNKNOWN_CLIENT_ID = "00000000-0000-4000-8000-000000000000";

const CLINICAL_NOTICE =
  "Sugestão comercial baseada no histórico da clínica. Não substitui avaliação clínica.";

const sidebar = (page: Page): Locator => page.getByRole("complementary");

const recommendationsNavItem = (page: Page): Locator =>
  sidebar(page).getByRole("link", { name: "Recomendações", exact: true });

const recommendationList = (page: Page): Locator =>
  page.getByRole("list", { name: "Procedimentos recomendados" });

const recommendationItems = (page: Page): Locator =>
  recommendationList(page).getByRole("listitem");

const procedureNames = (page: Page): Locator => recommendationItems(page).getByRole("heading");

const resultTitle = (page: Page): Locator => page.getByRole("heading", { level: 3 });

function trackAnalyticsCalls(page: Page): string[] {
  const calls: string[] = [];

  page.on("request", (req) => {
    const { pathname } = new URL(req.url());
    if (pathname.includes("/api/v1/analytics/")) calls.push(pathname);
  });

  return calls;
}

async function openAs(
  page: Page,
  context: BrowserContext,
  role: Role,
  path: string,
  fault?: Fault,
): Promise<void> {
  await seedAuth(context, { role, fault });
  await page.goto(path);
}

async function pickPatientBySearch(page: Page, term: string, name: string): Promise<void> {
  await page.getByLabel("Buscar paciente").fill(term);
  await page.getByRole("list", { name: "Pacientes encontradas" }).getByRole("button", { name }).click();
}

async function pickAgeBand(page: Page, band: string): Promise<void> {
  await page.getByRole("button", { name: "Por faixa etária" }).click();
  await page.getByRole("combobox", { name: "Faixa etária" }).click();
  await page.getByRole("option", { name: `${band} anos` }).click();
}

test.describe("acesso à página de recomendações", () => {
  for (const role of ["admin", "owner"] as Role[]) {
    test(`${role} chega na página pelo item Recomendações do menu`, async ({ page, context }) => {
      await openAs(page, context, role, "/dashboard");

      await recommendationsNavItem(page).click();

      await expect(page).toHaveURL(/\/analytics$/);
      await expect(page.getByRole("heading", { level: 1, name: "Recomendações" })).toBeVisible();
      await expect(page.getByLabel("Buscar paciente")).toBeVisible();
      await expect(page.getByText("Você não tem acesso a esta área")).toHaveCount(0);
    });
  }

  for (const role of ["receptionist", "professional"] as Role[]) {
    test(`${role} não recebe o atalho na ficha e pela URL vê acesso negado sem nenhuma recomendação`, async ({
      page,
      context,
    }) => {
      const analyticsCalls = trackAnalyticsCalls(page);

      await openAs(page, context, role, `/patients/${IDS.client}`);
      await expect(page.getByRole("heading", { level: 1, name: "Paciente E2E" })).toBeVisible();
      await expect.soft(page.getByRole("link", { name: "Ver recomendações" })).toHaveCount(0);

      await page.goto(`/analytics?client=${IDS.client}`);

      await expect(page.getByText("Você não tem acesso a esta área")).toBeVisible();
      await expect.soft(recommendationList(page)).toHaveCount(0);
      await expect.soft(page.getByText(/\d+,\d%/)).toHaveCount(0);
      await expect.soft(page.getByLabel("Buscar paciente")).toHaveCount(0);
      expect.soft(analyticsCalls).toEqual([]);
    });
  }
});

test.describe("recomendação por paciente", () => {
  test("buscar a paciente pelo nome mostra os procedimentos com percentual, evidência, data do cálculo e aviso clínico", async ({
    page,
    context,
  }) => {
    await openAs(page, context, "admin", "/analytics");

    await pickPatientBySearch(page, "Paciente E", "Paciente E2E");

    await expect(resultTitle(page)).toHaveText("Paciente E2E");
    await expect(procedureNames(page)).toHaveText([
      "Limpeza de Pele",
      "Massagem Relaxante",
      "Drenagem Linfática",
    ]);
    await expect(recommendationItems(page).first()).toContainText("47,1%");
    await expect(recommendationItems(page).first()).toContainText(
      "47.1% das 34 pacientes de 35-44 anos nesta clínica realizaram Limpeza de Pele.",
    );
    await expect(page.getByText("Calculado em 27/09/2026")).toBeVisible();
    await expect(page.getByText(CLINICAL_NOTICE)).toBeVisible();
  });

  test("busca sem resultado anuncia Nenhuma paciente encontrada como status que descreve o campo", async ({
    page,
    context,
  }) => {
    await openAs(page, context, "admin", "/analytics");

    await page.getByLabel("Buscar paciente").fill("Inexistente");

    const status = page.getByRole("status").filter({ hasText: "Nenhuma paciente encontrada." });
    await expect(status).toBeVisible();
    await expect(page.getByLabel("Buscar paciente")).toHaveAttribute(
      "aria-describedby",
      (await status.getAttribute("id")) ?? "",
    );
  });

  test("a lista segue a propensão decrescente mesmo quando a API devolve fora de ordem", async ({
    page,
    context,
  }) => {
    await page.route(
      `**/api/proxy/api/v1/analytics/procedure-propensity/clients/${IDS.client}`,
      (route) =>
        route.fulfill({
          contentType: "application/json",
          body: JSON.stringify({
            data: {
              client_id: IDS.client,
              feature_date: "2026-09-27",
              feature_version: "v2",
              model_version: "age-band-popularity-0.1.0",
              age_band: "35-44",
              missing_age: false,
              below_minimum_age: false,
              low_confidence: false,
              recommendations: [
                unorderedRow(IDS.procedure, "Limpeza de Pele", 0.2, 20),
                unorderedRow(IDS.procedureSecond, "Massagem Relaxante", 0.6, 60),
                unorderedRow(IDS.procedureThird, "Drenagem Linfática", 0.4, 40),
              ],
            },
          }),
        }),
    );
    await openAs(page, context, "admin", "/analytics");

    await pickPatientBySearch(page, "Paciente E", "Paciente E2E");

    await expect(procedureNames(page)).toHaveText([
      "Massagem Relaxante",
      "Drenagem Linfática",
      "Limpeza de Pele",
    ]);
  });

  const AGE_FAULTS: { fault: Fault; notice: string }[] = [
    {
      fault: "propensity-low-confidence",
      notice: "Poucos casos nesta clínica: resultado baseado no conjunto geral",
    },
    {
      fault: "propensity-missing-age",
      notice: "Paciente sem data de nascimento: sugestões baseadas no conjunto geral da clínica",
    },
    {
      fault: "propensity-below-minimum-age",
      notice: "Paciente abaixo da idade mínima para recomendações",
    },
  ];

  for (const { fault, notice } of AGE_FAULTS) {
    test(`a resposta ${fault} aparece com o aviso correspondente na paciente escolhida`, async ({
      page,
      context,
    }) => {
      await openAs(page, context, "admin", "/analytics", fault);

      await pickPatientBySearch(page, "Paciente E", "Paciente E2E");

      await expect(resultTitle(page)).toHaveText("Paciente E2E");
      await expect(page.getByText(notice, { exact: true })).toBeVisible();
    });
  }
});

function unorderedRow(procedureId: string, name: string, score: number, share: number) {
  return {
    procedure_id: procedureId,
    procedure_name: name,
    propensity_score: score,
    evidence: { share_percent: share, sample_size: 34, summary: `${share}% fizeram ${name}.` },
  };
}

test.describe("recomendação por faixa etária", () => {
  test("escolher a faixa mostra o perfil da faixa com percentual e evidência, sem nome de paciente", async ({
    page,
    context,
  }) => {
    await openAs(page, context, "owner", "/analytics");
    await pickPatientBySearch(page, "Paciente E", "Paciente E2E");
    await expect(resultTitle(page)).toHaveText("Paciente E2E");

    await pickAgeBand(page, "25-34");

    await expect(resultTitle(page)).toHaveText("Perfil da faixa 25-34");
    await expect(procedureNames(page)).toHaveText([
      "Limpeza de Pele",
      "Massagem Relaxante",
      "Drenagem Linfática",
    ]);
    await expect(recommendationItems(page).first()).toContainText("42,3%");
    await expect(recommendationItems(page).first()).toContainText(
      "42.3% das 52 pacientes de 25-34 anos nesta clínica realizaram Limpeza de Pele.",
    );
    await expect(page.getByText("Calculado em 27/09/2026")).toBeVisible();
    await expect(page.getByText(CLINICAL_NOTICE)).toBeVisible();
    await expect(page.getByText("Paciente E2E")).toHaveCount(0);
  });
});

test.describe("atalho pela ficha da paciente", () => {
  for (const role of ["admin", "owner"] as Role[]) {
    test(`${role} abre as recomendações da paciente pela ficha, já carregadas`, async ({
      page,
      context,
    }) => {
      await openAs(page, context, role, `/patients/${IDS.client}`);

      await page.getByRole("link", { name: "Ver recomendações" }).click();

      await expect(page).toHaveURL(new RegExp(`/analytics\\?client=${IDS.client}$`));
      await expect(page.getByRole("button", { name: "Por paciente" })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await expect(resultTitle(page)).toHaveText("Paciente E2E");
      await expect(procedureNames(page)).toHaveCount(3);
    });
  }
});

test.describe("paciente indicada no endereço", () => {
  test("paciente inexistente no endereço mostra Paciente não encontrada sem consultar a propensão", async ({
    page,
    context,
  }) => {
    const analyticsCalls = trackAnalyticsCalls(page);
    await page.route(`**/api/proxy/api/v1/clients/${UNKNOWN_CLIENT_ID}`, (route) =>
      route.fulfill({
        status: 404,
        contentType: "application/json",
        body: JSON.stringify(apiError("NOT_FOUND", "Recurso não encontrado.")),
      }),
    );

    await openAs(page, context, "admin", `/analytics?client=${UNKNOWN_CLIENT_ID}`);

    await expect(page.getByText("Paciente não encontrada")).toBeVisible();
    await expect.soft(page.getByText("Ainda não há dados suficientes para este recorte")).toHaveCount(0);
    expect.soft(analyticsCalls.filter((path) => path.includes("/clients/"))).toEqual([]);
  });
});
