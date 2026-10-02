import { expect, test, type Locator, type Page } from "@playwright/test";
import { seedAuth, switchAuth } from "./fixtures/auth";
import { apiError } from "./fixtures/proxy-mock";
import {
  COMMISSION_PROFESSIONALS,
  DISMISSED_PROFESSIONAL,
  OTHER_PROFESSIONAL,
} from "./stub/fixtures";

const FINANCIAL_URL = "/financial";
const BY_PROFESSIONAL_PATH = "/api/proxy/api/v1/financial/revenue-by-professional";
const BY_PROCEDURE_PATH = "/api/proxy/api/v1/financial/revenue-by-procedure";

const NOW = new Date("2026-08-18T10:00:00.000-04:00");

const COMPOSITION = "Composição da receita";
const SPLIT = "Repartição por profissional";
const SPLIT_FAILED = "Não foi possível carregar a repartição por profissional";
const COMPOSITION_FAILED = "Não foi possível carregar a composição da receita";
const PROCEDURE_CHART = "Faturamento por procedimento";
const PROCEDURE_CHART_FAILED = "Não foi possível carregar o faturamento por procedimento";
const NO_REVENUE = "Nenhuma receita no período";
const IGNORES_FILTER = /não segue o filtro de profissional/;

const FIRST = COMMISSION_PROFESSIONALS[0];

const AUGUST_BY_CATEGORY: [string, string][] = [
  ["Facial", "R$ 1.900,00"],
  ["Injetáveis", "R$ 1.400,00"],
  ["Corporal", "R$ 580,00"],
  ["Sem categoria", "R$ 320,00"],
];

const AUGUST_BY_PROFESSIONAL: { name: string; gross: string; commissions: string }[] = [
  { name: FIRST.name, gross: "R$ 2.150,00", commissions: "R$ 295,00" },
  { name: OTHER_PROFESSIONAL, gross: "R$ 1.600,00", commissions: "R$ 280,00" },
  {
    name: `${DISMISSED_PROFESSIONAL.name} (desligado)`,
    gross: "R$ 450,00",
    commissions: "R$ 0,00",
  },
];

const sectionWith = (page: Page, title: string): Locator =>
  page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: title, exact: true }) });

const categoryRows = (page: Page): Locator =>
  sectionWith(page, COMPOSITION)
    .getByRole("list", { name: "Receita por categoria" })
    .getByRole("listitem");

const professionalRows = (page: Page): Locator =>
  sectionWith(page, SPLIT)
    .getByRole("list", { name: "Faturamento por profissional" })
    .getByRole("listitem");

const retryIn = (section: Locator): Locator =>
  section.getByRole("button", { name: "Tentar novamente", exact: true });

const statCard = (page: Page, label: string): Locator =>
  page.getByText(label, { exact: true }).locator("..");

const isByProfessional = (url: URL): boolean => url.pathname === BY_PROFESSIONAL_PATH;

const isByProcedure = (url: URL): boolean => url.pathname === BY_PROCEDURE_PATH;

function trackByProcedure(page: Page): string[] {
  const calls: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (isByProcedure(url)) calls.push(url.search);
  });
  return calls;
}

function trackByProfessional(page: Page): URLSearchParams[] {
  const calls: URLSearchParams[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (isByProfessional(url)) calls.push(url.searchParams);
  });
  return calls;
}

async function openPanel(
  page: Page,
  context: Parameters<typeof seedAuth>[0],
  options: Parameters<typeof seedAuth>[1] = {},
): Promise<void> {
  await seedAuth(context, { role: "admin", ...options });
  await page.clock.setFixedTime(NOW);
  await page.goto(FINANCIAL_URL);
}

test("a composição soma a receita por categoria e junta o que não tem categoria", async ({
  page,
  context,
}) => {
  await openPanel(page, context);

  await expect(categoryRows(page)).toHaveCount(AUGUST_BY_CATEGORY.length);
  for (const [label, amount] of AUGUST_BY_CATEGORY) {
    await expect
      .soft(categoryRows(page).filter({ hasText: label }), label)
      .toContainText(amount);
  }
  await expect.soft(sectionWith(page, COMPOSITION).locator(".recharts-pie-sector")).toHaveCount(4);
});

test("categoria fora das conhecidas entra em Outros, somada à categoria outros, sem expor o valor cru", async ({
  page,
  context,
}) => {
  await page.route(isByProcedure, async (route) => {
    const response = await route.fetch();
    const { data } = await response.json();
    const [first] = data;
    const extra = [
      { ...first, procedure_id: `${first.procedure_id}-laser`, category: "laser", revenue: 250 },
      { ...first, procedure_id: `${first.procedure_id}-outros`, category: "other", revenue: 150 },
    ];

    return route.fulfill({ response, json: { data: [...data, ...extra] } });
  });

  await openPanel(page, context);

  await expect(categoryRows(page)).toHaveCount(AUGUST_BY_CATEGORY.length + 1);
  await expect.soft(categoryRows(page).filter({ hasText: "Outros" })).toHaveCount(1);
  await expect.soft(categoryRows(page).filter({ hasText: "Outros" })).toContainText("R$ 400,00");
  await expect.soft(sectionWith(page, COMPOSITION)).not.toContainText("laser");
});

test("as barras mostram bruto e repasse de cada profissional, com o desligado identificado, e ignoram o filtro", async ({
  page,
  context,
}) => {
  const calls = trackByProfessional(page);
  await openPanel(page, context);

  await expect(professionalRows(page)).toHaveCount(AUGUST_BY_PROFESSIONAL.length);
  for (const [index, row] of AUGUST_BY_PROFESSIONAL.entries()) {
    const line = professionalRows(page).nth(index);
    await expect.soft(line, row.name).toContainText(row.name);
    await expect.soft(line, row.name).toContainText(row.gross);
    await expect.soft(line, row.name).toContainText(row.commissions);
  }
  await expect.soft(sectionWith(page, SPLIT).getByText(IGNORES_FILTER)).toHaveCount(0);
  expect.soft(calls.map((params) => params.get("period"))).toEqual(["2026-08"]);

  await page.getByRole("combobox", { name: "Filtrar por profissional" }).click();
  await page.getByRole("option").filter({ hasNotText: "Todos os profissionais" }).first().click();

  await expect(sectionWith(page, SPLIT).getByText(IGNORES_FILTER)).toBeVisible();
  await expect.soft(professionalRows(page)).toHaveCount(AUGUST_BY_PROFESSIONAL.length);
  expect.soft(calls.every((params) => params.get("professional_id") === null)).toBe(true);
});

test("sem comissão na clínica as barras mostram só o bruto e a comissão média não aparece", async ({
  page,
  context,
}) => {
  await openPanel(page, context, { fault: "clinic-without-commission" });

  await expect(professionalRows(page)).toHaveCount(AUGUST_BY_PROFESSIONAL.length);
  for (const [index, row] of AUGUST_BY_PROFESSIONAL.entries()) {
    await expect.soft(professionalRows(page).nth(index), row.name).toContainText(row.gross);
  }
  await expect.soft(sectionWith(page, SPLIT).getByText(/Repasse/)).toHaveCount(0);
  await expect.soft(sectionWith(page, SPLIT)).not.toContainText("R$ 295,00");
  await expect.soft(statCard(page, "Faturamento bruto")).toContainText("R$ 4.200,00");
  await expect.soft(page.getByText("Comissão média", { exact: true })).toHaveCount(0);
});

test("sem comissão na clínica, o mês com comissão gravada mostra o repasse de cada profissional", async ({
  page,
  context,
}) => {
  await openPanel(page, context, { fault: "clinic-without-commission" });
  await expect(professionalRows(page)).toHaveCount(AUGUST_BY_PROFESSIONAL.length);

  await page.getByRole("button", { name: "Mês anterior" }).click();
  await expect(page.getByRole("combobox", { name: "Mês" })).toHaveText("julho");

  await expect(professionalRows(page).filter({ hasText: FIRST.name })).toContainText(
    "Repasse R$ 60,00",
  );
  await expect
    .soft(professionalRows(page).filter({ hasText: OTHER_PROFESSIONAL }))
    .toContainText("Repasse R$ 0,00");
  await expect.soft(sectionWith(page, SPLIT).getByText("Retido pela clínica")).toBeVisible();
});

test("mês sem receita por profissional explica a ausência no lugar das barras", async ({
  page,
  context,
}) => {
  await openPanel(page, context, { fault: "revenue-by-professional-empty" });

  await expect(sectionWith(page, SPLIT).getByRole("heading", { name: NO_REVENUE })).toBeVisible();
  await expect.soft(professionalRows(page)).toHaveCount(0);
  await expect.soft(categoryRows(page)).toHaveCount(AUGUST_BY_CATEGORY.length);
});

test("cada gráfico novo mostra o próprio carregamento sem segurar o vizinho", async ({
  page,
  context,
}) => {
  let release: () => void = () => undefined;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(isByProfessional, async (route) => {
    await held;
    await route.continue();
  });

  await openPanel(page, context);

  const split = sectionWith(page, SPLIT);
  await expect(split.locator(".animate-pulse")).toHaveCount(1);
  await expect.soft(categoryRows(page)).toHaveCount(AUGUST_BY_CATEGORY.length);
  await expect.soft(statCard(page, "Comissão média")).toContainText("13,7%");

  release();

  await expect(professionalRows(page)).toHaveCount(AUGUST_BY_PROFESSIONAL.length);
  await expect.soft(split.locator(".animate-pulse")).toHaveCount(0);
});

test("a queda de um gráfico novo avisa só nele, e tentar novamente refaz a busca", async ({
  page,
  context,
}) => {
  const calls = trackByProfessional(page);
  let failing = true;
  await page.route(isByProfessional, (route) =>
    failing
      ? route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify(apiError("SERVER_ERROR", "Erro interno.")),
        })
      : route.continue(),
  );

  await openPanel(page, context);

  const split = sectionWith(page, SPLIT);
  await expect(split.getByRole("heading", { name: SPLIT_FAILED })).toBeVisible();
  await expect.soft(categoryRows(page)).toHaveCount(AUGUST_BY_CATEGORY.length);
  await expect.soft(retryIn(sectionWith(page, COMPOSITION))).toHaveCount(0);
  await expect.soft(statCard(page, "Comissão média")).toContainText("13,7%");

  failing = false;
  const before = calls.length;
  await retryIn(split).click();

  await expect(professionalRows(page)).toHaveCount(AUGUST_BY_PROFESSIONAL.length);
  await expect.soft(split.getByRole("heading", { name: SPLIT_FAILED })).toHaveCount(0);
  expect.soft(calls.length).toBe(before + 1);

  await switchAuth(context, { role: "admin", fault: "revenue-by-procedure-unavailable" });
  await page.reload();

  const composition = sectionWith(page, COMPOSITION);
  await expect(composition.getByRole("heading", { name: COMPOSITION_FAILED })).toBeVisible();
  await expect.soft(retryIn(composition)).toBeVisible();
  await expect.soft(professionalRows(page)).toHaveCount(AUGUST_BY_PROFESSIONAL.length);
});

for (const retriedFrom of [PROCEDURE_CHART, COMPOSITION]) {
  test(`tentar novamente em "${retriedFrom}" recupera a composição e as barras por procedimento juntas`, async ({
    page,
    context,
  }) => {
    const calls = trackByProcedure(page);
    let failing = true;
    await page.route(isByProcedure, (route) =>
      failing
        ? route.fulfill({
            status: 500,
            contentType: "application/json",
            body: JSON.stringify(apiError("SERVER_ERROR", "Erro interno.")),
          })
        : route.continue(),
    );

    await openPanel(page, context);

    const composition = sectionWith(page, COMPOSITION);
    const procedures = sectionWith(page, PROCEDURE_CHART);
    await expect(composition.getByRole("heading", { name: COMPOSITION_FAILED })).toBeVisible();
    await expect(procedures.getByRole("heading", { name: PROCEDURE_CHART_FAILED })).toBeVisible();

    failing = false;
    const before = calls.length;
    await retryIn(sectionWith(page, retriedFrom)).click();

    await expect(categoryRows(page)).toHaveCount(AUGUST_BY_CATEGORY.length);
    await expect(procedures.locator(".recharts-bar-rectangle")).toHaveCount(6);
    await expect.soft(retryIn(composition)).toHaveCount(0);
    await expect.soft(retryIn(procedures)).toHaveCount(0);
    expect.soft(calls.length).toBe(before + 1);
  });
}

test("sem permissão para a repartição a seção some sem derrubar o resto", async ({
  page,
  context,
}) => {
  const answered = page.waitForResponse((response) => isByProfessional(new URL(response.url())));
  await openPanel(page, context, { fault: "revenue-by-professional-forbidden" });
  await answered;

  await expect(categoryRows(page)).toHaveCount(AUGUST_BY_CATEGORY.length);
  await expect(page.getByRole("heading", { name: SPLIT, exact: true })).toHaveCount(0);
  await expect.soft(page.getByRole("heading", { name: SPLIT_FAILED })).toHaveCount(0);
  await expect.soft(statCard(page, "Comissão média")).toContainText("13,7%");
});
