import { expect, test, type Locator, type Page } from "@playwright/test";
import { clearAuth, seedAuth } from "./fixtures/auth";
import { COMMISSION_PAGE_SIZE } from "./stub/fixtures";

// Desligar a comissão não desliga o dinheiro: a clínica continua faturando, e a
// gestão continua com o que consultar por período. O que some é o que só existe
// por causa da comissão — o extrato, os totais repassados, o fechamento. Para
// quem não é gestão, a tela deixa de ter número nenhum e passa a explicar a
// ausência. O nome do módulo acompanha o modo, no menu, no cabeçalho e na aba.

const FINANCIAL_URL = "/financial";
const COMMISSIONS_PATH = "/api/proxy/api/v1/commissions";
const SUMMARY_PATH = "/api/proxy/api/v1/financial/summary";

const NOW = new Date("2026-08-11T10:00:00.000-03:00");

const GROSS = "R$ 4.200,00";
const EXTRACT_SUBTITLE = "Extrato das comissões geradas pelos atendimentos do período.";
const REVENUE_SUBTITLE = "Faturamento gerado pelos atendimentos concluídos do período.";
const CLINIC_WITHOUT_COMMISSION = "Esta clínica não trabalha com comissão";
const PERIOD_WITHOUT_COMMISSION = "Nenhuma comissão registrada neste período";

const sidebar = (page: Page): Locator => page.getByRole("complementary");

const navItem = (page: Page, label: string): Locator =>
  sidebar(page).getByRole("link", { name: label, exact: true });

const commissionRows = (page: Page): Locator => page.getByRole("row").filter({ hasText: "R$" });

const statCard = (page: Page, label: string): Locator =>
  page.getByText(label, { exact: true }).locator("..");

const monthSelect = (page: Page): Locator => page.getByRole("combobox", { name: "Mês" });

/** Consultas de comissões e de consolidado feitas pelo browser, na ordem. */
function trackFinancialRequests(page: Page): { commissions: string[]; summary: string[] } {
  const calls = { commissions: [] as string[], summary: [] as string[] };
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname === COMMISSIONS_PATH) calls.commissions.push(url.search);
    if (url.pathname === SUMMARY_PATH) calls.summary.push(url.searchParams.get("period") ?? "");
  });
  return calls;
}

/** Peças que só fazem sentido quando o atendimento gera comissão. */
async function expectNoCommissionPieces(page: Page): Promise<void> {
  await expect.soft(page.getByText("Comissões do período", { exact: true })).toHaveCount(0);
  await expect.soft(page.getByText("Resultado líquido", { exact: true })).toHaveCount(0);
  await expect.soft(page.getByText("Estado do período", { exact: true })).toHaveCount(0);
  await expect.soft(page.getByText("Total de comissões", { exact: true })).toHaveCount(0);
  await expect.soft(page.getByRole("button", { name: "Fechar período" })).toHaveCount(0);
  await expect.soft(page.getByRole("columnheader", { name: "Data", exact: true })).toHaveCount(0);
  await expect.soft(commissionRows(page)).toHaveCount(0);
  await expect.soft(page.getByText(EXTRACT_SUBTITLE)).toHaveCount(0);
  await expect.soft(page.getByText(PERIOD_WITHOUT_COMMISSION)).toHaveCount(0);
}

test("gestor de clínica sem comissão consulta o faturamento do período, e só ele", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin", fault: "clinic-without-commission" });
  await page.clock.setFixedTime(NOW);
  const calls = trackFinancialRequests(page);

  await page.goto(FINANCIAL_URL);

  // O módulo deixa de se chamar Comissões quando não há comissão nenhuma.
  await expect(page.getByRole("heading", { name: "Financeiro", exact: true })).toBeVisible();
  await expect.soft(page).toHaveTitle("Financeiro · LuxClin");
  await expect.soft(page.getByText(REVENUE_SUBTITLE)).toBeVisible();

  await expect(statCard(page, "Faturamento bruto")).toContainText(GROSS);
  await expect.soft(page.getByText(/Faturamento de agosto de 2026/)).toBeVisible();
  await expect.soft(page.getByText(/NaN|Invalid Date/)).toHaveCount(0);
  // O gestor tem número para ver: o aviso de ausência é do profissional.
  await expect.soft(page.getByText(CLINIC_WITHOUT_COMMISSION)).toHaveCount(0);
  await expectNoCommissionPieces(page);

  // O período segue consultável, e nada do extrato é buscado.
  await expect(monthSelect(page)).toHaveText("agosto");
  expect.soft(calls.summary, "consultas do consolidado").toEqual(["2026-08"]);
  expect.soft(calls.commissions, "consultas de comissões").toEqual([]);

  await page.getByRole("button", { name: "Mês anterior" }).click();

  await expect(monthSelect(page)).toHaveText("julho");
  await expect.soft(page.getByText(/Faturamento de julho de 2026/)).toBeVisible();
  await expect.soft(statCard(page, "Faturamento bruto")).toContainText(GROSS);
  expect.soft(calls.summary, "consultas do consolidado").toEqual(["2026-08", "2026-07"]);
  expect.soft(calls.commissions, "consultas de comissões").toEqual([]);
});

test("profissional de clínica sem comissão recebe a explicação da ausência, sem faturamento", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "professional", fault: "clinic-without-commission" });
  await page.clock.setFixedTime(NOW);
  const calls = trackFinancialRequests(page);

  await page.goto(FINANCIAL_URL);

  await expect(page.getByRole("heading", { name: CLINIC_WITHOUT_COMMISSION })).toBeVisible();
  await expect
    .soft(
      page.getByText(
        "Os atendimentos não geram comissão, por isso não há extrato para nenhum período.",
      ),
    )
    .toBeVisible();
  await expect.soft(page).toHaveTitle("Financeiro · LuxClin");

  // O faturamento da clínica é leitura de gestão: prometê-lo aqui seria falso.
  await expect.soft(page.getByText("Faturamento bruto", { exact: true })).toHaveCount(0);
  await expect.soft(page.getByText("Resumo da clínica", { exact: true })).toHaveCount(0);
  await expect.soft(page.getByText(REVENUE_SUBTITLE)).toHaveCount(0);
  await expect.soft(monthSelect(page)).toHaveCount(0);
  await expectNoCommissionPieces(page);

  await page.waitForLoadState("networkidle");
  expect.soft(calls.summary, "consultas do consolidado").toEqual([]);
  expect.soft(calls.commissions, "consultas de comissões").toEqual([]);
});

test("sem comissão, o atalho da gestão continua no menu com o rótulo Financeiro", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin", fault: "clinic-without-commission" });
  await page.goto("/dashboard");

  await expect(navItem(page, "Financeiro")).toBeVisible();
  await expect.soft(navItem(page, "Financeiro")).toHaveAttribute("href", "/financial");
  await expect.soft(sidebar(page).getByText("Comissões")).toHaveCount(0);
  await expect.soft(navItem(page, "Profissionais")).toBeVisible();

  await clearAuth(context);
  await seedAuth(context, { role: "owner", fault: "clinic-without-commission" });
  await page.goto("/dashboard");

  await expect(navItem(page, "Financeiro")).toBeVisible();
  await expect.soft(sidebar(page).getByText("Comissões")).toHaveCount(0);
});

test("sem comissão, o financeiro some do menu de quem não é gestão", async ({ page, context }) => {
  await seedAuth(context, { role: "professional", fault: "clinic-without-commission" });
  await page.goto("/dashboard");

  await expect(navItem(page, "Agenda")).toBeVisible();
  await expect.soft(sidebar(page).getByText("Comissões")).toHaveCount(0);
  await expect.soft(sidebar(page).getByText("Financeiro")).toHaveCount(0);
  // Comissões era o único item de GESTÃO do profissional: sem ele, nem o rótulo.
  await expect.soft(sidebar(page).getByText("GESTÃO", { exact: true })).toHaveCount(0);
  await expect.soft(sidebar(page).getByText("OPERAÇÃO", { exact: true })).toBeVisible();

  await clearAuth(context);
  await seedAuth(context, { role: "receptionist", fault: "clinic-without-commission" });
  await page.goto("/dashboard");

  await expect(navItem(page, "Agenda")).toBeVisible();
  await expect.soft(sidebar(page).getByText("Comissões")).toHaveCount(0);
  await expect.soft(sidebar(page).getByText("Financeiro")).toHaveCount(0);
});

test("com a comissão ligada, o módulo volta a se chamar Comissões e entrega o extrato", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  await page.clock.setFixedTime(NOW);

  await page.goto("/dashboard");
  await expect(navItem(page, "Comissões")).toBeVisible();
  await expect.soft(sidebar(page).getByText("Financeiro")).toHaveCount(0);

  await navItem(page, "Comissões").click();

  await expect(page).toHaveURL(/\/financial$/);
  await expect(page.getByText(EXTRACT_SUBTITLE)).toBeVisible();
  await expect(commissionRows(page)).toHaveCount(COMMISSION_PAGE_SIZE);
  await expect.soft(page).toHaveTitle("Comissões · LuxClin");
  await expect.soft(page.getByText("Comissões do período", { exact: true })).toBeVisible();
  await expect.soft(page.getByText("Resultado líquido", { exact: true })).toBeVisible();
  await expect.soft(page.getByText("Estado do período", { exact: true })).toBeVisible();
  await expect.soft(page.getByRole("button", { name: "Fechar período" })).toBeVisible();
  await expect.soft(page.getByText(CLINIC_WITHOUT_COMMISSION)).toHaveCount(0);
  await expect.soft(page.getByText(REVENUE_SUBTITLE)).toHaveCount(0);
});

test("perfil ilegível usa o nome neutro do módulo, sem chutar o modo da clínica", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin", fault: "me-unavailable" });
  const calls = trackFinancialRequests(page);

  await page.goto(FINANCIAL_URL);

  // Sem saber o modo, nem "Comissões" nem a promessa de faturamento.
  await expect(page.getByRole("heading", { name: "Financeiro", exact: true })).toBeVisible();
  await expect.soft(page).toHaveTitle("Financeiro · LuxClin");
  await expect
    .soft(page.getByRole("heading", { name: "Não foi possível carregar seu acesso" }))
    .toBeVisible();
  await expect.soft(page.getByText(REVENUE_SUBTITLE)).toHaveCount(0);
  await expect.soft(page.getByText(EXTRACT_SUBTITLE)).toHaveCount(0);
  await expect.soft(page.getByText(CLINIC_WITHOUT_COMMISSION)).toHaveCount(0);
  await expect.soft(page.getByText("Faturamento bruto", { exact: true })).toHaveCount(0);
  await expect.soft(monthSelect(page)).toHaveCount(0);

  await page.waitForLoadState("networkidle");
  expect.soft(calls.summary, "consultas do consolidado").toEqual([]);
  expect.soft(calls.commissions, "consultas de comissões").toEqual([]);
});

test("recepcionista não alcança a visão de gestão em nenhum dos dois modos", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "receptionist" });
  await page.clock.setFixedTime(NOW);
  const calls = trackFinancialRequests(page);

  await page.goto(FINANCIAL_URL);

  // Sem bloqueio antes da tela: a rota abre e a negativa vem do backend.
  await expect(page).toHaveURL(/\/financial$/);
  await expect(page.getByRole("heading", { name: "Comissões", exact: true })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Você não tem acesso ao módulo financeiro" }),
  ).toBeVisible();
  await expect
    .soft(page.getByText("Fale com um administrador da clínica se precisar deste acesso."))
    .toBeVisible();
  expect.soft(calls.commissions.length, "consultas de comissões").toBeGreaterThan(0);

  await expect.soft(commissionRows(page)).toHaveCount(0);
  await expect.soft(page.getByRole("columnheader", { name: "Data", exact: true })).toHaveCount(0);
  await expect.soft(page.getByText("Faturamento bruto", { exact: true })).toHaveCount(0);
  await expect.soft(page.getByText(CLINIC_WITHOUT_COMMISSION)).toHaveCount(0);
  await expect.soft(navItem(page, "Comissões")).toHaveCount(0);

  await clearAuth(context);
  await seedAuth(context, { role: "receptionist", fault: "clinic-without-commission" });
  calls.summary.length = 0;
  await page.goto(FINANCIAL_URL);

  // Desligar a comissão não pode abrir o faturamento para quem não é gestão.
  await expect(page.getByRole("heading", { name: "Financeiro", exact: true })).toBeVisible();
  await expect.soft(page.getByText("Faturamento bruto", { exact: true })).toHaveCount(0);
  await expect.soft(page.getByText("Resumo da clínica", { exact: true })).toHaveCount(0);
  await expect.soft(monthSelect(page)).toHaveCount(0);
  await page.waitForLoadState("networkidle");
  expect.soft(calls.summary, "consultas do consolidado").toEqual([]);
});
