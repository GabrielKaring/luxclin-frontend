import { expect, test, type Locator, type Page } from "@playwright/test";
import { seedAuth, switchAuth } from "./fixtures/auth";
import { apiError } from "./fixtures/proxy-mock";
import {
  COMMISSION_PAGE_SIZE,
  COMMISSION_OFF_PAID_COMMISSIONS,
  PRIOR_PERIOD_COMMISSIONS,
} from "./stub/fixtures";
import { moneyRows } from "./fixtures/table";

// Desligar a comissão não desliga o dinheiro: a clínica continua faturando, e a
// gestão continua com o que consultar por período. O que a chave interrompe é a
// geração de comissão nova — o que já foi registrado continua consultável no mês
// dele, para a gestão e para o profissional, sem fechamento a fazer. Só o mês
// que o backend disse não ter comissão nenhuma é apresentado como vazio: nem o
// carregamento nem a falha podem afirmar ausência. O nome do módulo acompanha o
// modo, no menu, no cabeçalho e na aba.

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

async function pickOption(select: Locator, option: string): Promise<void> {
  await select.click();
  await select.page().getByRole("option", { name: option, exact: true }).click();
}

/** Consultas de comissões e de consolidado feitas pelo browser, na ordem. */
function trackFinancialRequests(page: Page): { commissions: string[]; summary: string[] } {
  const calls = { commissions: [] as string[], summary: [] as string[] };
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname === COMMISSIONS_PATH) calls.commissions.push(url.searchParams.get("period") ?? "");
    if (url.pathname === SUMMARY_PATH) calls.summary.push(url.searchParams.get("period") ?? "");
  });
  return calls;
}

/** Peças que só fazem sentido quando o mês tem comissão registrada. */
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

  // O módulo deixa de se chamar Comissões quando não se trabalha com comissão.
  await expect(page.getByRole("heading", { name: "Financeiro", exact: true })).toBeVisible();
  await expect.soft(page).toHaveTitle("Financeiro · LuxClin");
  await expect.soft(page.getByText(REVENUE_SUBTITLE)).toBeVisible();

  await expect(statCard(page, "Faturamento bruto")).toContainText(GROSS);
  await expect.soft(page.getByText(/Faturamento de agosto de 2026/)).toBeVisible();
  await expect.soft(page.getByText(/NaN|Invalid Date/)).toHaveCount(0);
  // O gestor tem número para ver: o aviso de ausência é do profissional.
  await expect.soft(page.getByText(CLINIC_WITHOUT_COMMISSION)).toHaveCount(0);
  await expect.soft(page.getByText(CONSULT_ONLY)).toHaveCount(0);
  await expectNoCommissionPieces(page);

  // O mês sem comissão só é declarado vazio porque o backend foi consultado.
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

  // Julho ficou com comissão em aberto: os números são do período, não do modo.
  await expect(monthSelect(page)).toHaveText("julho");
  await expect(moneyRows(page)).toHaveCount(PRIOR_PERIOD_COMMISSIONS.length);
  await expect
    .soft(page.getByRole("cell", { name: "Drenagem linfática", exact: true }))
    .toBeVisible();
  await expect.soft(page.getByRole("columnheader", { name: "Profissional" })).toBeVisible();
  await expect.soft(statCard(page, "Faturamento bruto")).toContainText(GROSS);
  await expect.soft(statCard(page, "Comissões do período")).toContainText("R$ 60,00");
  await expect.soft(statCard(page, "Resultado líquido")).toContainText("R$ 4.140,00");
  await expect.soft(statCard(page, "Total de comissões")).toContainText("R$ 60,00");
  await expect.soft(statCard(page, "Estado do período")).toContainText("Em aberto");
  await expect.soft(page.getByText(CLINIC_WITHOUT_COMMISSION)).toHaveCount(0);
  // Comissão que não é mais gerada não se fecha: só se consulta.
  await expect.soft(page.getByText(CONSULT_ONLY)).toBeVisible();
  await expect.soft(closePeriod(page)).toHaveCount(0);

  await previousMonth(page).click();

  // Junho já tinha sido fechado antes: nada a consultar sobre fechamento.
  await expect(monthSelect(page)).toHaveText("junho");
  await expect(moneyRows(page)).toHaveCount(COMMISSION_OFF_PAID_COMMISSIONS.length);
  await expect
    .soft(page.getByRole("cell", { name: "Massagem modeladora", exact: true }))
    .toBeVisible();
  await expect.soft(statCard(page, "Estado do período")).toContainText(/Pago em 30\/06\/2026/);
  await expect.soft(statCard(page, "Comissões do período")).toContainText("R$ 75,00");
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
  await expect.soft(page).toHaveTitle("Financeiro · LuxClin");
  await expect
    .soft(page.getByRole("heading", { name: "Financeiro", exact: true, level: 1 }))
    .toBeVisible();

  // O faturamento da clínica é leitura de gestão: prometê-lo aqui seria falso.
  await expect.soft(page.getByText("Faturamento bruto", { exact: true })).toHaveCount(0);
  await expect.soft(page.getByText("Resumo da clínica", { exact: true })).toHaveCount(0);
  await expect.soft(page.getByText(REVENUE_SUBTITLE)).toHaveCount(0);
  await expectNoCommissionPieces(page);

  // O que ele alcança depende do mês, então o seletor precisa estar ali.
  await previousMonth(page).click();

  await expect(monthSelect(page)).toHaveText("julho");
  await expect(moneyRows(page)).toHaveCount(1);
  await expect
    .soft(page.getByRole("cell", { name: "Drenagem linfática", exact: true }))
    .toBeVisible();
  await expect.soft(statCard(page, "Total de comissões")).toContainText("R$ 60,00");
  await expect.soft(statCard(page, "Total de comissões")).toContainText("julho de 2026");
  await expect.soft(page.getByText(CLINIC_WITHOUT_COMMISSION)).toHaveCount(0);
  // Extrato próprio: a coluna do profissional só existe na visão de gestão.
  await expect.soft(page.getByRole("columnheader", { name: "Profissional" })).toHaveCount(0);
  await expect.soft(page.getByText("Faturamento bruto", { exact: true })).toHaveCount(0);
  await expect.soft(closePeriod(page)).toHaveCount(0);

  // A ausência é do mês consultado, e o texto tem que dizer qual é.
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

  // Enquanto a resposta não chega, a tela não sabe se o mês teve comissão.
  await expect.soft(page.getByText(CLINIC_WITHOUT_COMMISSION)).toHaveCount(0);
  await expect.soft(retry(page)).toHaveCount(0);

  commissions.release();

  await expect(page.getByRole("heading", { name: "Não foi possível carregar" })).toBeVisible();
  await expect.soft(page.getByText(EXTRACT_UNREADABLE)).toBeVisible();
  await expect.soft(retry(page)).toBeVisible();
  // Falhar não é o backend dizer que não houve comissão.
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
  // O faturamento não depende do extrato: falhar num não pode apagar o outro.
  await expect.soft(statCard(page, "Faturamento bruto")).toContainText(GROSS);
  await expect.soft(page.getByText(CLINIC_WITHOUT_COMMISSION)).toHaveCount(0);
  await expect.soft(page.getByText(PERIOD_WITHOUT_COMMISSION)).toHaveCount(0);
  // Sem saber se o mês teve comissão, não se promete consulta nem fechamento.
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
  // Comissões era o único item de GESTÃO do profissional: sem ele, nem o rótulo.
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
  await expect.soft(page).toHaveTitle("Comissões · LuxClin");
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
  // Sem saber o modo, nem "Comissões" nem a promessa de faturamento.
  await expect(page.getByRole("heading", { name: "Financeiro", exact: true })).toBeVisible();
  await expect.soft(page).toHaveTitle("Financeiro · LuxClin");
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

  // Sem bloqueio antes da tela: a rota abre e a negativa vem do backend.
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

  // Desligar a comissão não abre o faturamento para quem não é gestão: quem
  // barra é a negativa do backend no extrato, não o modo da clínica.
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
