import { expect, test, type Locator, type Page } from "@playwright/test";
import { seedAuth, switchAuth } from "./fixtures/auth";
import { apiError } from "./fixtures/proxy-mock";
import {
  COMMISSION_PAGE_SIZE,
  OWN_COMMISSIONS,
  PRIOR_PERIOD_COMMISSIONS,
  financialSummaryFor,
} from "./stub/fixtures";

// O consolidado da clínica é uma leitura à parte do extrato: vem de outra rota,
// só a gestão tem permissão para ele e ele responde ao mesmo período escolhido
// na tela. Por isso as duas leituras precisam falhar de forma independente — um
// resumo indisponível que levasse o extrato junto (ou vice-versa) esconderia
// dados que o usuário tem direito de ver.

const FINANCIAL_URL = "/financial";
const SUMMARY_PATH = "/api/proxy/api/v1/financial/summary";

const NOW = new Date("2026-08-11T10:00:00.000-03:00");

// Faturamento de 4200,00 do stub contra as comissões de cada mês (575,00 em
// agosto, 60,00 em julho).
const GROSS = "R$ 4.200,00";
const AUGUST_COMMISSIONS = "R$ 575,00";
const AUGUST_NET = "R$ 3.625,00";
const JULY_COMMISSIONS = "R$ 60,00";
const JULY_NET = "R$ 4.140,00";

const summarySection = (page: Page): Locator =>
  page.getByRole("heading", { name: "Resumo da clínica", exact: true });

const statCard = (page: Page, label: string): Locator =>
  page.getByText(label, { exact: true }).locator("..");

const summaryFailedHeading = (page: Page): Locator =>
  page.getByRole("heading", { name: "Não foi possível carregar o resumo da clínica", exact: true });

const extractFailedHeading = (page: Page): Locator =>
  page.getByRole("heading", { name: "Não foi possível carregar", exact: true });

const commissionRows = (page: Page): Locator => page.getByRole("row").filter({ hasText: "R$" });

const monthSelect = (page: Page): Locator => page.getByRole("combobox", { name: "Mês" });

const previousMonth = (page: Page): Locator => page.getByRole("button", { name: "Mês anterior" });

const isSummaryRequest = (url: URL): boolean => url.pathname === SUMMARY_PATH;

/** Query string de cada busca do consolidado feita pelo browser, na ordem. */
function trackSummaryRequests(page: Page): URLSearchParams[] {
  const calls: URLSearchParams[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname === SUMMARY_PATH) calls.push(url.searchParams);
  });
  return calls;
}

/** Adianta os temporizadores da página para qualquer nova tentativa agendada disparar. */
async function flushPendingRetries(page: Page): Promise<void> {
  await page.clock.runFor(30_000);
  await page.evaluate(() => undefined);
}

test("o gestor vê faturamento, comissões e resultado do período consultado", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  await page.clock.setFixedTime(NOW);
  const calls = trackSummaryRequests(page);

  await page.goto(FINANCIAL_URL);

  await expect(summarySection(page)).toBeVisible();
  await expect(statCard(page, "Faturamento bruto")).toContainText(GROSS);
  await expect.soft(statCard(page, "Comissões do período")).toContainText(AUGUST_COMMISSIONS);
  await expect.soft(statCard(page, "Resultado líquido")).toContainText(AUGUST_NET);
  // O consolidado diz de que mês ele fala: números financeiros sem rótulo de
  // período são indistinguíveis dos de qualquer outro mês.
  await expect.soft(page.getByText(/Consolidado de agosto de 2026/)).toBeVisible();
  await expect.soft(page.getByText(/NaN|Invalid Date/)).toHaveCount(0);
  // O consolidado descreve o mesmo mês que o extrato: o período vai na consulta.
  expect.soft(calls.map((params) => params.get("period"))).toEqual(["2026-08"]);

  // Um seletor por tela: dois relógios discordantes seriam indistinguíveis de um
  // consolidado que não acompanha o extrato.
  await expect.soft(monthSelect(page)).toHaveCount(1);
  await expect.soft(commissionRows(page)).toHaveCount(COMMISSION_PAGE_SIZE);
});

test("trocar o mês recalcula o consolidado junto com o extrato", async ({ page, context }) => {
  await seedAuth(context, { role: "admin" });
  await page.clock.setFixedTime(NOW);
  const calls = trackSummaryRequests(page);

  await page.goto(FINANCIAL_URL);
  await expect(statCard(page, "Comissões do período")).toContainText(AUGUST_COMMISSIONS);

  calls.length = 0;
  await previousMonth(page).click();

  await expect(monthSelect(page)).toHaveText("julho");
  await expect(statCard(page, "Comissões do período")).toContainText(JULY_COMMISSIONS);
  await expect.soft(statCard(page, "Resultado líquido")).toContainText(JULY_NET);
  await expect.soft(statCard(page, "Faturamento bruto")).toContainText(GROSS);
  await expect.soft(page.getByText(/Consolidado de julho de 2026/)).toBeVisible();
  // Nada do mês anterior pode sobreviver sob o rótulo do mês novo.
  await expect.soft(statCard(page, "Comissões do período")).not.toContainText(AUGUST_COMMISSIONS);
  await expect.soft(statCard(page, "Resultado líquido")).not.toContainText(AUGUST_NET);
  // O extrato acompanha a mesma escolha de período.
  await expect.soft(commissionRows(page)).toHaveCount(PRIOR_PERIOD_COMMISSIONS.length);
  await expect
    .soft(page.getByRole("cell", { name: "Drenagem linfática", exact: true }))
    .toBeVisible();
  expect.soft(calls.map((params) => params.get("period"))).toEqual(["2026-07"]);
});

test("o consolidado é da gestão: o proprietário vê e o profissional não", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "owner" });
  await page.clock.setFixedTime(NOW);

  await page.goto(FINANCIAL_URL);

  await expect(summarySection(page)).toBeVisible();
  await expect.soft(statCard(page, "Faturamento bruto")).toContainText(GROSS);

  await switchAuth(context, { role: "professional" });
  await page.goto(FINANCIAL_URL);

  await expect(commissionRows(page)).toHaveCount(OWN_COMMISSIONS.length);
  await expect(summarySection(page)).toHaveCount(0);
  await expect.soft(page.getByText("Faturamento bruto", { exact: true })).toHaveCount(0);
  await expect.soft(page.getByText("Resultado líquido", { exact: true })).toHaveCount(0);
  await expect.soft(summaryFailedHeading(page)).toHaveCount(0);
  await expect.soft(extractFailedHeading(page)).toHaveCount(0);
});

test("consolidado indisponível avisa em separado e deixa o extrato de pé", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin", fault: "summary-unavailable" });
  await page.clock.setFixedTime(NOW);

  await page.goto(FINANCIAL_URL);

  await expect(summaryFailedHeading(page)).toBeVisible();
  await expect
    .soft(page.getByText("Os números do período não puderam ser lidos.", { exact: false }))
    .toBeVisible();
  // A falha é do consolidado: nem os KPIs zerados, nem o aviso do extrato.
  await expect.soft(page.getByText("Faturamento bruto", { exact: true })).toHaveCount(0);
  await expect.soft(extractFailedHeading(page)).toHaveCount(0);
  await expect
    .soft(page.getByText("Não foi possível carregar o extrato de comissões."))
    .toHaveCount(0);

  await expect(commissionRows(page)).toHaveCount(COMMISSION_PAGE_SIZE);
  await expect.soft(statCard(page, "Total de comissões")).toContainText(AUGUST_COMMISSIONS);
  await expect
    .soft(page.getByRole("cell", { name: "Limpeza de pele profunda", exact: true }))
    .toBeVisible();
  // O extrato continua consultável: o seletor de período segue na tela.
  await expect.soft(monthSelect(page)).toHaveText("agosto");
});

test("consolidado negado por permissão desaparece sem afetar o extrato", async ({
  page,
  context,
}) => {
  await page.clock.install({ time: NOW });
  await seedAuth(context, { role: "admin" });
  const calls = trackSummaryRequests(page);

  await page.route(isSummaryRequest, (route) =>
    route.fulfill({
      status: 403,
      contentType: "application/json",
      body: JSON.stringify(apiError("FORBIDDEN", "Você não tem permissão para esta ação.")),
    }),
  );

  await page.goto(FINANCIAL_URL);

  await expect(commissionRows(page)).toHaveCount(COMMISSION_PAGE_SIZE);
  await expect(summarySection(page)).toHaveCount(0);
  await expect.soft(summaryFailedHeading(page)).toHaveCount(0);
  await expect.soft(page.getByText("Faturamento bruto", { exact: true })).toHaveCount(0);
  // O extrato é outra permissão: negar o consolidado não fecha o módulo.
  await expect
    .soft(page.getByRole("heading", { name: "Você não tem acesso ao módulo financeiro" }))
    .toHaveCount(0);
  await expect.soft(statCard(page, "Total de comissões")).toContainText(AUGUST_COMMISSIONS);

  // Permissão negada não muda sozinha: insistir na chamada só faria barulho.
  await flushPendingRetries(page);
  expect.soft(calls).toHaveLength(1);
});

test("número ilegível no consolidado é recusado em vez de virar zero", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  await page.clock.setFixedTime(NOW);

  let broken: Record<string, unknown> = {};
  await page.route(isSummaryRequest, async (route) => {
    const period = new URL(route.request().url()).searchParams.get("period") ?? "";
    const data = financialSummaryFor(period) as Record<string, unknown>;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ data: { ...data, ...broken } }),
    });
  });

  // O backend pode devolver o valor vazio, nulo, fora de formato, ou rotular o
  // período de um jeito que a tela não sabe ler.
  const unreadable: Record<string, unknown>[] = [
    { gross_revenue: "" },
    { gross_revenue: null },
    { total_commissions: "  " },
    { net_profit: "quatro mil" },
    { period: "2026-13" },
  ];

  for (const payload of unreadable) {
    broken = payload;
    await page.goto(FINANCIAL_URL);

    const label = JSON.stringify(payload);
    await expect.soft(summaryFailedHeading(page), label).toBeVisible();
    // Zero seria indistinguível de uma clínica que faturou nada no mês.
    await expect.soft(page.getByText("Faturamento bruto", { exact: true }), label).toHaveCount(0);
    await expect.soft(page.getByText(/NaN|Invalid Date/), label).toHaveCount(0);
    // A falha do consolidado não contamina o extrato.
    await expect.soft(commissionRows(page), label).toHaveCount(COMMISSION_PAGE_SIZE);
    await expect.soft(extractFailedHeading(page), label).toHaveCount(0);
  }
});

test("excesso de requisições no consolidado troca o convite a recarregar pela espera", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  await page.clock.setFixedTime(NOW);

  await page.route(isSummaryRequest, async (route) => {
    await route.fulfill({
      status: 429,
      contentType: "application/json",
      headers: { "Retry-After": "90" },
      body: JSON.stringify(apiError("TOO_MANY_REQUESTS", "Muitas requisições.")),
    });
  });

  await page.goto(FINANCIAL_URL);

  await expect(summaryFailedHeading(page)).toBeVisible();
  await expect
    .soft(
      page.getByText(
        "Muitas requisições em pouco tempo. Aguarde 1 minuto e 30 segundos antes de tentar de novo.",
      ),
    )
    .toBeVisible();
  await expect
    .soft(page.getByText("Os números do período não puderam ser lidos.", { exact: false }))
    .toHaveCount(0);
  await expect.soft(page.getByText(/recarregue a página/)).toHaveCount(0);
  await expect.soft(page.getByText("Faturamento bruto", { exact: true })).toHaveCount(0);
});
