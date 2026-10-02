import { expect, test, type Locator, type Page } from "@playwright/test";
import { seedAuth, switchAuth } from "./fixtures/auth";
import { apiError } from "./fixtures/proxy-mock";
import {
  COMMISSION_PAGE_SIZE,
  COMMISSION_OFF_PAID_COMMISSIONS,
  PRIOR_PERIOD_COMMISSIONS,
} from "./stub/fixtures";
import { moneyRows } from "./fixtures/table";

const FINANCIAL_URL = "/financial";
const COMMISSIONS_PATH = "/api/proxy/api/v1/commissions";
const SUMMARY_PATH = "/api/proxy/api/v1/financial/summary";

const NOW = new Date("2026-08-11T10:00:00.000-03:00");

const GROSS = "R$ 4.200,00";
const EXTRACT_SUBTITLE = "Extrato das comissões geradas pelos atendimentos do período.";
const REVENUE_SUBTITLE = "Faturamento gerado pelos atendimentos concluídos do período.";
const CLINIC_WITHOUT_COMMISSION = "Esta clínica não trabalha com comissão";
const PERIOD_WITHOUT_COMMISSION = "Nenhuma comissão registrada neste período";
const CONSULT_ONLY = /este período fica só para consulta/;
const EXTRACT_UNREADABLE = "Não foi possível verificar se este período tem comissão registrada.";

const sidebar = (page: Page): Locator => page.getByRole("complementary");

const navItem = (page: Page, label: string): Locator =>
  sidebar(page).getByRole("link", { name: label, exact: true });

const statCard = (page: Page, label: string): Locator =>
  page.getByText(label, { exact: true }).locator("..");

const monthSelect = (page: Page): Locator => page.getByRole("combobox", { name: "Mês" });

const previousMonth = (page: Page): Locator => page.getByRole("button", { name: "Mês anterior" });

const closePeriod = (page: Page): Locator => page.getByRole("button", { name: "Fechar período" });

const exportButton = (page: Page): Locator =>
  page.getByRole("main").getByRole("button", { name: /Exportar CSV|Exportando/ });

const retry = (page: Page): Locator => page.getByRole("button", { name: "Tentar novamente" });

const statementButton = (page: Page): Locator =>
  page.getByRole("button", { name: /extrato em PDF/ });

async function pickOption(select: Locator, option: string): Promise<void> {
  await select.click();
  await select.page().getByRole("option", { name: option, exact: true }).click();
}

function trackFinancialRequests(page: Page): { commissions: string[]; summary: string[] } {
  const calls = { commissions: [] as string[], summary: [] as string[] };
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname === COMMISSIONS_PATH) calls.commissions.push(url.searchParams.get("period") ?? "");
    if (url.pathname === SUMMARY_PATH) calls.summary.push(url.searchParams.get("period") ?? "");
  });
  return calls;
}

async function expectNoCommissionPieces(page: Page): Promise<void> {
  await expect.soft(page.getByText("Comissões do período", { exact: true })).toHaveCount(0);
  await expect.soft(page.getByText("Resultado líquido", { exact: true })).toHaveCount(0);
  await expect.soft(page.getByText("Estado do período", { exact: true })).toHaveCount(0);
  await expect.soft(page.getByText("Total de comissões", { exact: true })).toHaveCount(0);
  await expect.soft(closePeriod(page)).toHaveCount(0);
  await expect.soft(page.getByRole("columnheader", { name: "Data", exact: true })).toHaveCount(0);
  await expect.soft(moneyRows(page)).toHaveCount(0);
  await expect.soft(page.getByText(EXTRACT_SUBTITLE)).toHaveCount(0);
  await expect.soft(page.getByText(PERIOD_WITHOUT_COMMISSION)).toHaveCount(0);
}

/**
 * Segura a busca do extrato até `release()` e responde 500 até `succeed()`.
 * Abre as duas janelas em que a tela ainda não sabe se o mês teve comissão.
 */
async function breakCommissions(page: Page): Promise<{
  readonly calls: number;
  release: () => void;
  succeed: () => void;
}> {
  let release = (): void => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  const state = { calls: 0, failing: true };

  await page.route(
    (url) => url.pathname === COMMISSIONS_PATH,
    async (route) => {
      state.calls += 1;
      await held;
      if (!state.failing) return route.continue();
      await route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify(apiError("SERVER_ERROR", "Falha ao carregar as comissões.")),
      });
    },
  );

  return {
    get calls() {
      return state.calls;
    },
    release: () => release(),
    succeed: () => {
      state.failing = false;
    },
  };
}

test("sem comissão, o gestor vê só o faturamento do mês que não gerou comissão", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin", fault: "clinic-without-commission" });
  await page.clock.setFixedTime(NOW);
  const calls = trackFinancialRequests(page);

  await page.goto(FINANCIAL_URL);

  await expect(page.getByRole("heading", { name: "Financeiro", exact: true })).toBeVisible();
  await expect.soft(page).toHaveTitle("Financeiro · Luxclin");
  await expect.soft(page.getByText(REVENUE_SUBTITLE)).toBeVisible();

  await expect(statCard(page, "Faturamento bruto")).toContainText(GROSS);
  await expect.soft(page.getByText(/Faturamento de agosto de 2026/)).toBeVisible();
  await expect.soft(page.getByText(/NaN|Invalid Date/)).toHaveCount(0);
  await expect.soft(page.getByText(CLINIC_WITHOUT_COMMISSION)).toHaveCount(0);
  await expect.soft(page.getByText(CONSULT_ONLY)).toHaveCount(0);
  await expectNoCommissionPieces(page);

  await expect(monthSelect(page)).toHaveText("agosto");
  expect.soft(calls.summary, "consultas do consolidado").toEqual(["2026-08"]);
  expect.soft(calls.commissions, "consultas de comissões").toEqual(["2026-08"]);
});

test("sem comissão, o gestor alcança o extrato e os números dos meses que geraram comissão", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin", fault: "clinic-without-commission" });
  await page.clock.setFixedTime(NOW);
  const calls = trackFinancialRequests(page);

  await page.goto(FINANCIAL_URL);
  await expect(statCard(page, "Faturamento bruto")).toContainText(GROSS);

  await previousMonth(page).click();

  await expect(monthSelect(page)).toHaveText("julho");
  await expect(moneyRows(page)).toHaveCount(PRIOR_PERIOD_COMMISSIONS.length);
  await expect
    .soft(page.getByRole("cell", { name: "Drenagem linfática", exact: true }))
    .toBeVisible();
  await expect.soft(page.getByRole("columnheader", { name: "Profissional" })).toBeVisible();
  await expect.soft(statCard(page, "Faturamento bruto")).toContainText("R$ 4.000,00");
  await expect.soft(statCard(page, "Faturamento bruto")).toContainText("vs. junho de 2026");
  await expect.soft(statCard(page, "Comissões do período")).toContainText("R$ 60,00");
  await expect.soft(statCard(page, "Resultado líquido")).toContainText("R$ 3.940,00");
  await expect.soft(page.getByText("Comissão média", { exact: true })).toHaveCount(0);
  await expect.soft(statCard(page, "Total de comissões")).toContainText("R$ 60,00");
  await expect.soft(statCard(page, "Estado do período")).toContainText("Em aberto");
  await expect.soft(page.getByText(CLINIC_WITHOUT_COMMISSION)).toHaveCount(0);
  await expect.soft(page.getByText(CONSULT_ONLY)).toBeVisible();
  await expect.soft(closePeriod(page)).toHaveCount(0);

  await previousMonth(page).click();

  await expect(monthSelect(page)).toHaveText("junho");
  await expect(moneyRows(page)).toHaveCount(COMMISSION_OFF_PAID_COMMISSIONS.length);
  await expect
    .soft(page.getByRole("cell", { name: "Massagem modeladora", exact: true }))
    .toBeVisible();
  await expect.soft(statCard(page, "Estado do período")).toContainText(/Pago em 30\/06\/2026/);
  await expect.soft(statCard(page, "Comissões do período")).toContainText("R$ 75,00");
  await expect.soft(statCard(page, "Resultado líquido")).toContainText("R$ 4.125,00");
  await expect.soft(page.getByText(CONSULT_ONLY)).toHaveCount(0);
  await expect.soft(closePeriod(page)).toHaveCount(0);

  expect.soft(calls.commissions, "consultas de comissões").toEqual([
    "2026-08",
    "2026-07",
    "2026-06",
  ]);
  expect.soft(calls.summary, "consultas do consolidado").toEqual([
    "2026-08",
    "2026-07",
    "2026-06",
    "2026-05",
  ]);
});

test("sem comissão, o profissional recebe a ausência do mês que consultou e o extrato do mês que teve comissão", async ({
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
        "Os atendimentos não geram comissão, e nenhuma foi registrada em agosto de 2026.",
      ),
    )
    .toBeVisible();
  await expect.soft(page).toHaveTitle("Financeiro · Luxclin");
  await expect
    .soft(page.getByRole("heading", { name: "Financeiro", exact: true, level: 1 }))
    .toBeVisible();

  await expect.soft(page.getByText("Faturamento bruto", { exact: true })).toHaveCount(0);
  await expect.soft(page.getByText("Resumo da clínica", { exact: true })).toHaveCount(0);
  await expect.soft(page.getByText(REVENUE_SUBTITLE)).toHaveCount(0);
  await expectNoCommissionPieces(page);

  await previousMonth(page).click();

  await expect(monthSelect(page)).toHaveText("julho");
  await expect(moneyRows(page)).toHaveCount(1);
  await expect
    .soft(page.getByRole("cell", { name: "Drenagem linfática", exact: true }))
    .toBeVisible();
  await expect.soft(statCard(page, "Total de comissões")).toContainText("R$ 60,00");
  await expect.soft(statCard(page, "Total de comissões")).toContainText("julho de 2026");
  await expect.soft(page.getByText(CLINIC_WITHOUT_COMMISSION)).toHaveCount(0);
  await expect.soft(page.getByRole("columnheader", { name: "Profissional" })).toHaveCount(0);
  await expect.soft(page.getByText("Faturamento bruto", { exact: true })).toHaveCount(0);
  await expect.soft(closePeriod(page)).toHaveCount(0);

  await pickOption(monthSelect(page), "maio");

  await expect(page.getByRole("heading", { name: CLINIC_WITHOUT_COMMISSION })).toBeVisible();
  await expect
    .soft(
      page.getByText(
        "Os atendimentos não geram comissão, e nenhuma foi registrada em maio de 2026.",
      ),
    )
    .toBeVisible();
  await expect.soft(page.getByText("agosto de 2026")).toHaveCount(0);
  await expectNoCommissionPieces(page);

  expect.soft(calls.summary, "consultas do consolidado").toEqual([]);
  expect.soft(calls.commissions, "consultas de comissões").toEqual([
    "2026-08",
    "2026-07",
    "2026-05",
  ]);
});

test("extrato ilegível não vira ausência de comissão para o profissional", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "professional", fault: "clinic-without-commission" });
  await page.clock.setFixedTime(NOW);
  const commissions = await breakCommissions(page);

  await page.goto(FINANCIAL_URL);
  await expect(monthSelect(page)).toBeVisible();

  await expect.soft(page.getByText(CLINIC_WITHOUT_COMMISSION)).toHaveCount(0);
  await expect.soft(retry(page)).toHaveCount(0);
  await expect.soft(statementButton(page)).toHaveCount(0);

  commissions.release();

  await expect(page.getByRole("heading", { name: "Não foi possível carregar" })).toBeVisible();
  await expect.soft(statementButton(page)).toHaveCount(0);
  await expect.soft(page.getByText(EXTRACT_UNREADABLE)).toBeVisible();
  await expect.soft(retry(page)).toBeVisible();
  await expect.soft(page.getByText(CLINIC_WITHOUT_COMMISSION)).toHaveCount(0);
  await expect.soft(page.getByText(PERIOD_WITHOUT_COMMISSION)).toHaveCount(0);

  const before = commissions.calls;
  commissions.succeed();
  await retry(page).click();

  await expect(page.getByRole("heading", { name: CLINIC_WITHOUT_COMMISSION })).toBeVisible();
  await expect
    .soft(
      page.getByText(
        "Os atendimentos não geram comissão, e nenhuma foi registrada em agosto de 2026.",
      ),
    )
    .toBeVisible();
  await expect.soft(page.getByText(EXTRACT_UNREADABLE)).toHaveCount(0);
  expect.soft(commissions.calls, "buscas do extrato após o retry").toBeGreaterThan(before);
});

test("extrato ilegível não vira ausência de comissão nem derruba o faturamento do gestor", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin", fault: "clinic-without-commission" });
  await page.clock.setFixedTime(NOW);
  const commissions = await breakCommissions(page);

  await page.goto(FINANCIAL_URL);
  commissions.release();

  await expect(page.getByText(EXTRACT_UNREADABLE)).toBeVisible();
  await expect.soft(retry(page)).toBeVisible();
  await expect.soft(statCard(page, "Faturamento bruto")).toContainText(GROSS);
  await expect.soft(page.getByText(CLINIC_WITHOUT_COMMISSION)).toHaveCount(0);
  await expect.soft(page.getByText(PERIOD_WITHOUT_COMMISSION)).toHaveCount(0);
  await expect.soft(page.getByText(CONSULT_ONLY)).toHaveCount(0);
  await expect.soft(closePeriod(page)).toHaveCount(0);

  const before = commissions.calls;
  commissions.succeed();
  await retry(page).click();

  await expect(page.getByText(EXTRACT_UNREADABLE)).toHaveCount(0);
  await expect.soft(statCard(page, "Faturamento bruto")).toContainText(GROSS);
  await expect.soft(page.getByText(CLINIC_WITHOUT_COMMISSION)).toHaveCount(0);
  await expectNoCommissionPieces(page);
  expect.soft(commissions.calls, "buscas do extrato após o retry").toBeGreaterThan(before);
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

  await switchAuth(context, { role: "owner", fault: "clinic-without-commission" });
  await page.goto("/dashboard");

  await expect(navItem(page, "Financeiro")).toBeVisible();
  await expect.soft(sidebar(page).getByText("Comissões")).toHaveCount(0);
});

test("sem comissão, o financeiro some do menu de quem não é gestão", async ({ page, context }) => {
  await seedAuth(context, { role: "professional", fault: "clinic-without-commission" });
  await page.goto("/dashboard");

  await expect(navItem(page, "Pacientes")).toBeVisible();
  await expect.soft(sidebar(page).getByText("Comissões")).toHaveCount(0);
  await expect.soft(sidebar(page).getByText("Financeiro")).toHaveCount(0);
  await expect.soft(sidebar(page).getByText("GESTÃO", { exact: true })).toHaveCount(0);
  await expect.soft(sidebar(page).getByText("OPERAÇÃO", { exact: true })).toBeVisible();

  await switchAuth(context, { role: "receptionist", fault: "clinic-without-commission" });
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
  await expect(moneyRows(page)).toHaveCount(COMMISSION_PAGE_SIZE);
  await expect.soft(page).toHaveTitle("Comissões · Luxclin");
  await expect.soft(page.getByText("Comissões do período", { exact: true })).toBeVisible();
  await expect.soft(page.getByText("Resultado líquido", { exact: true })).toBeVisible();
  await expect.soft(page.getByText("Estado do período", { exact: true })).toBeVisible();
  await expect.soft(closePeriod(page)).toBeVisible();
  await expect.soft(page.getByText(CLINIC_WITHOUT_COMMISSION)).toHaveCount(0);
  await expect.soft(page.getByText(CONSULT_ONLY)).toHaveCount(0);
  await expect.soft(page.getByText(REVENUE_SUBTITLE)).toHaveCount(0);
});

test("perfil ilegível usa o nome neutro do módulo, sem chutar o modo da clínica", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });

  await page.goto("/dashboard");
  await expect(navItem(page, "Comissões")).toBeVisible();
  await expect(statCard(page, "Faturamento mensal")).toContainText(GROSS);
  await expect(page.getByRole("heading", { name: "Faturamento por dia" })).toBeVisible();

  const calls = trackFinancialRequests(page);

  // A leitura do perfil cai com a tela já montada: a troca de segmento não
  // re-executa o layout, então quem responde pelo estado degradado é a página.
  await seedAuth(context, { role: "admin", fault: "me-unavailable" });
  await navItem(page, "Comissões").click();

  await expect(page).toHaveURL(/\/financial$/);
  await expect(page.getByRole("heading", { name: "Financeiro", exact: true })).toBeVisible();
  await expect.soft(page).toHaveTitle("Financeiro · Luxclin");
  await expect
    .soft(page.getByRole("heading", { name: "Não foi possível carregar seu acesso" }))
    .toBeVisible();
  await expect
    .soft(page.getByRole("heading", { name: "Sem permissão de acesso", exact: true }))
    .toHaveCount(0);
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

  await expect(page).toHaveURL(/\/financial$/);
  await expect(page.getByRole("heading", { name: "Comissões", exact: true })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Você não tem acesso ao módulo financeiro" }),
  ).toBeVisible();
  await expect
    .soft(page.getByText("Fale com um administrador da clínica se precisar deste acesso."))
    .toBeVisible();
  expect.soft(calls.commissions, "consultas de comissões").toEqual(["2026-08"]);

  await expect.soft(moneyRows(page)).toHaveCount(0);
  await expect.soft(page.getByRole("columnheader", { name: "Data", exact: true })).toHaveCount(0);
  await expect.soft(page.getByText("Faturamento bruto", { exact: true })).toHaveCount(0);
  await expect.soft(page.getByText(CLINIC_WITHOUT_COMMISSION)).toHaveCount(0);
  await expect.soft(navItem(page, "Comissões")).toHaveCount(0);

  await switchAuth(context, { role: "receptionist", fault: "clinic-without-commission" });
  calls.summary.length = 0;
  calls.commissions.length = 0;
  await page.goto(FINANCIAL_URL);

  await expect(page.getByRole("heading", { name: "Financeiro", exact: true })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Você não tem acesso ao módulo financeiro" }),
  ).toBeVisible();
  await expect.soft(page.getByText("Faturamento bruto", { exact: true })).toHaveCount(0);
  await expect.soft(page.getByText("Resumo da clínica", { exact: true })).toHaveCount(0);
  await expect.soft(page.getByText(CLINIC_WITHOUT_COMMISSION)).toHaveCount(0);
  await expect.soft(page.getByText(CONSULT_ONLY)).toHaveCount(0);
  await expect.soft(monthSelect(page)).toHaveCount(0);
  expect.soft(calls.commissions, "consultas de comissões").toEqual(["2026-08"]);
  expect.soft(calls.summary, "consultas do consolidado").toEqual([]);
});

test("sem comissão, o gestor mantém a exportação mesmo com o extrato negado", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin", fault: "clinic-without-commission" });
  await page.clock.setFixedTime(NOW);
  await page.route(
    (url) => url.pathname === COMMISSIONS_PATH,
    (route) =>
      route.fulfill({
        status: 403,
        contentType: "application/json",
        body: JSON.stringify(apiError("FORBIDDEN", "Acesso negado ao módulo financeiro.")),
      }),
  );

  await page.goto(FINANCIAL_URL);

  await expect(
    page.getByRole("heading", { name: "Financeiro", exact: true, level: 1 }),
  ).toBeVisible();
  await expect(exportButton(page)).toBeVisible();
  await expect.soft(closePeriod(page)).toHaveCount(0);
  await expect
    .soft(page.getByRole("heading", { name: "Você não tem acesso ao módulo financeiro" }))
    .toHaveCount(0);
  await expect.soft(statCard(page, "Faturamento bruto")).toContainText(GROSS);
  await expect.soft(page.getByText(REVENUE_SUBTITLE)).toBeVisible();
});
