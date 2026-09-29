import { expect, test, type Locator, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { apiError } from "./fixtures/proxy-mock";
import {
  COMMISSION_PAGE_SIZE,
  COMMISSION_PROFESSIONALS,
  OTHER_PROFESSIONAL,
  OWN_COMMISSIONS,
  PROFESSIONAL_WITHOUT_COMMISSIONS,
  USERS,
} from "./stub/fixtures";
import { moneyRows } from "./fixtures/table";

const FINANCIAL_URL = "/financial";
const COMMISSIONS_PATH = "/api/proxy/api/v1/commissions";
const SUMMARY_PATH = "/api/proxy/api/v1/financial/summary";
const CLOSE_PATH = "/api/proxy/api/v1/commissions/close";
const PROFESSIONALS_PATH = "/api/proxy/api/v1/professionals";

const NOW = new Date("2026-08-11T10:00:00.000-03:00");

const FIRST = COMMISSION_PROFESSIONALS[0];
const SECOND = COMMISSION_PROFESSIONALS[1];

const CLINIC_GROSS = "R$ 4.200,00";
const CLINIC_COMMISSIONS = "R$ 575,00";
const CLINIC_NET = "R$ 3.625,00";
const FIRST_GROSS = "R$ 2.150,00";
const FIRST_COMMISSIONS = "R$ 295,00";
const FIRST_NET = "R$ 1.855,00";
const SECOND_GROSS = "R$ 3.200,50";
const SECOND_COMMISSIONS = "R$ 280,00";
const SECOND_NET = "R$ 2.920,50";
const SECOND_COMMISSION_COUNT = 21;

const professionalFilter = (page: Page): Locator =>
  page.getByRole("combobox", { name: "Filtrar por profissional" });

const statCard = (page: Page, label: string): Locator =>
  page.getByText(label, { exact: true }).locator("..");

const clinicHeading = (page: Page): Locator =>
  page.getByRole("heading", { name: "Resumo da clínica", exact: true });

const professionalHeading = (page: Page, name: string): Locator =>
  page.getByRole("heading", { name: `Resumo de ${name}`, exact: true });

const cell = (page: Page, name: string): Locator =>
  page.getByRole("cell", { name, exact: true });

const closeButton = (page: Page): Locator =>
  page.getByRole("main").getByRole("button", { name: "Fechar período", exact: true });

const dialog = (page: Page): Locator => page.getByRole("dialog");

const nextButton = (page: Page): Locator =>
  page.getByRole("button", { name: "Próxima página", exact: true });

const monthSelect = (page: Page): Locator => page.getByRole("combobox", { name: "Mês" });

type Call = { path: string; params: URLSearchParams; body: string | null };

function trackRequests(page: Page): Call[] {
  const calls: Call[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if ([COMMISSIONS_PATH, SUMMARY_PATH, CLOSE_PATH, PROFESSIONALS_PATH].includes(url.pathname)) {
      calls.push({ path: url.pathname, params: url.searchParams, body: request.postData() });
    }
  });
  return calls;
}

const lastOf = (calls: Call[], path: string): Call | undefined =>
  calls.filter((call) => call.path === path).at(-1);

const countOf = (calls: Call[], path: string): number =>
  calls.filter((call) => call.path === path).length;

/**
 * Lista de profissionais da clínica servida ao browser. Vem de um lookup à parte
 * do extrato — que só traz o nome de quem tem comissão —, então o teste controla
 * quem está na lista para chegar aos casos de profissional sem comissão e de
 * profissional que sai da lista no meio da sessão.
 */
async function serveProfessionals(page: Page, current: () => unknown): Promise<void> {
  await page.route(
    (url) => url.pathname === PROFESSIONALS_PATH,
    (route) => {
      const body = current();
      if (body === null) {
        return route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify(apiError("SERVER_ERROR", "Falha ao carregar profissionais.")),
        });
      }
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: body }),
      });
    },
  );
}

const EVERYONE = [FIRST, SECOND, PROFESSIONAL_WITHOUT_COMMISSIONS];

async function filterBy(page: Page, name: string): Promise<void> {
  await professionalFilter(page).click();
  await page.getByRole("option", { name, exact: true }).click();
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

test("filtrar por um profissional recorta resumo e extrato juntos, e voltar a todos devolve a clínica", async ({
  page,
  context,
}) => {
  const calls = trackRequests(page);
  await serveProfessionals(page, () => EVERYONE);
  await openPanel(page, context);

  await expect(clinicHeading(page)).toBeVisible();
  await expect.soft(page.getByText(/somando todos os profissionais/)).toBeVisible();
  await expect.soft(statCard(page, "Faturamento bruto")).toContainText(CLINIC_GROSS);
  await expect.soft(statCard(page, "Comissões do período")).toContainText(CLINIC_COMMISSIONS);
  await expect.soft(statCard(page, "Resultado líquido")).toContainText(CLINIC_NET);
  await expect(moneyRows(page)).toHaveCount(COMMISSION_PAGE_SIZE);
  await expect.soft(professionalFilter(page)).toHaveText("Todos os profissionais");

  await filterBy(page, FIRST.name);

  await expect(professionalHeading(page, FIRST.name)).toBeVisible();
  await expect
    .soft(page.getByText(/somando apenas os atendimentos deste profissional/))
    .toBeVisible();
  await expect.soft(clinicHeading(page)).toHaveCount(0);
  await expect.soft(page.getByText(/somando todos os profissionais/)).toHaveCount(0);
  await expect.soft(statCard(page, "Faturamento bruto")).toContainText(FIRST_GROSS);
  await expect.soft(statCard(page, "Comissões do período")).toContainText(FIRST_COMMISSIONS);
  await expect.soft(statCard(page, "Resultado líquido")).toContainText(FIRST_NET);
  await expect.soft(statCard(page, "Faturamento bruto")).not.toContainText(CLINIC_GROSS);

  await expect(moneyRows(page)).toHaveCount(2);
  await expect.soft(cell(page, "Limpeza de pele profunda")).toBeVisible();
  await expect.soft(cell(page, "Peeling de diamante")).toBeVisible();
  await expect.soft(cell(page, "Aplicação de toxina botulínica")).toHaveCount(0);
  await expect.soft(page.getByRole("cell", { name: /Sessão de manutenção/ })).toHaveCount(0);
  await expect.soft(statCard(page, "Total de comissões")).toContainText(FIRST_COMMISSIONS);
  await expect.soft(statCard(page, "Atendimentos com comissão")).toContainText("2");

  expect.soft(lastOf(calls, SUMMARY_PATH)?.params.get("professional_id")).toBe(FIRST.id);
  expect.soft(lastOf(calls, SUMMARY_PATH)?.params.get("period")).toBe("2026-08");
  expect.soft(lastOf(calls, COMMISSIONS_PATH)?.params.get("professional_id")).toBe(FIRST.id);
  expect.soft(lastOf(calls, COMMISSIONS_PATH)?.params.get("period")).toBe("2026-08");

  const beforeClearing = calls.length;
  await filterBy(page, "Todos os profissionais");

  await expect(clinicHeading(page)).toBeVisible();
  await expect.soft(statCard(page, "Faturamento bruto")).toContainText(CLINIC_GROSS);
  await expect.soft(statCard(page, "Comissões do período")).toContainText(CLINIC_COMMISSIONS);
  await expect(moneyRows(page)).toHaveCount(COMMISSION_PAGE_SIZE);
  await expect.soft(cell(page, "Aplicação de toxina botulínica")).toBeVisible();
  expect.soft(
    calls.slice(beforeClearing).filter((call) => call.params.get("professional_id")),
    "buscas recortadas depois de limpar o filtro",
  ).toEqual([]);
});

test("o dono da clínica é uma opção do filtro e recorta o resumo para ele", async ({
  page,
  context,
}) => {
  const calls = trackRequests(page);
  await openPanel(page, context);
  await expect(clinicHeading(page)).toBeVisible();

  await filterBy(page, USERS.owner.name);

  await expect(professionalHeading(page, USERS.owner.name)).toBeVisible();
  expect.soft(lastOf(calls, SUMMARY_PATH)?.params.get("professional_id")).toBe(USERS.owner.id);
});

test("o filtro recorta o consolidado do outro profissional sem misturar com o primeiro", async ({
  page,
  context,
}) => {
  await serveProfessionals(page, () => EVERYONE);
  await openPanel(page, context);
  await expect(clinicHeading(page)).toBeVisible();

  await filterBy(page, SECOND.name);

  await expect(professionalHeading(page, OTHER_PROFESSIONAL)).toBeVisible();
  await expect.soft(statCard(page, "Faturamento bruto")).toContainText(SECOND_GROSS);
  await expect.soft(statCard(page, "Comissões do período")).toContainText(SECOND_COMMISSIONS);
  await expect.soft(statCard(page, "Resultado líquido")).toContainText(SECOND_NET);
  await expect.soft(page.getByText(CLINIC_COMMISSIONS, { exact: true })).toHaveCount(0);
  await expect.soft(page.getByText(CLINIC_NET, { exact: true })).toHaveCount(0);

  await filterBy(page, FIRST.name);

  await expect(professionalHeading(page, FIRST.name)).toBeVisible();
  await expect.soft(statCard(page, "Comissões do período")).toContainText(FIRST_COMMISSIONS);
  await expect.soft(statCard(page, "Comissões do período")).not.toContainText(SECOND_COMMISSIONS);
  await expect(moneyRows(page)).toHaveCount(2);
});

test("o fechamento do período continua sendo da clínica com o filtro aplicado", async ({
  page,
  context,
}) => {
  const calls = trackRequests(page);
  await serveProfessionals(page, () => EVERYONE);
  await openPanel(page, context);

  await expect(moneyRows(page)).toHaveCount(COMMISSION_PAGE_SIZE);
  await filterBy(page, FIRST.name);
  await expect(professionalHeading(page, FIRST.name)).toBeVisible();

  await expect.soft(statCard(page, "Estado do período")).toContainText("Em aberto");
  await expect.soft(statCard(page, "Estado do período")).toContainText("Clínica inteira");
  await expect.soft(page.getByText(/vale para toda a clínica/i).first()).toBeVisible();

  await closeButton(page).click();

  // O valor confirmado é o do período na clínica — o do profissional filtrado
  // faria fechar 575,00 achando que se fecha 295,00, sem desfazer possível.
  await expect(dialog(page)).toBeVisible();
  await expect.soft(dialog(page)).toContainText(CLINIC_COMMISSIONS);
  await expect.soft(dialog(page)).not.toContainText(FIRST_COMMISSIONS);
  await expect.soft(dialog(page)).toContainText(/clínica/i);
  await expect.soft(dialog(page)).toContainText(/não pode ser desfeit|irrevers/i);

  await dialog(page).getByRole("button", { name: "Fechar período", exact: true }).click();

  await expect(page.locator("[data-sonner-toast]").first()).toContainText(CLINIC_COMMISSIONS);
  const sent = lastOf(calls, CLOSE_PATH);
  expect.soft(sent?.body, "corpo do fechamento").toBe(JSON.stringify({ period: "2026-08" }));
});

test("período fechado segue pago no extrato de um profissional sem comissão nele", async ({
  page,
  context,
}) => {
  await serveProfessionals(page, () => EVERYONE);
  await openPanel(page, context, { fault: "commissions-paid" });

  await expect(statCard(page, "Estado do período")).toContainText(/Pago em 31\/08\/2026,? 18:15/);

  await filterBy(page, PROFESSIONAL_WITHOUT_COMMISSIONS.name);

  await expect(professionalHeading(page, PROFESSIONAL_WITHOUT_COMMISSIONS.name)).toBeVisible();
  // O profissional não tem comissão no período; o período segue pago na clínica.
  await expect(statCard(page, "Estado do período")).toContainText(/Pago em 31\/08\/2026,? 18:15/);
  await expect.soft(statCard(page, "Estado do período")).not.toContainText("Em aberto");
  await expect.soft(statCard(page, "Estado do período")).toContainText("Clínica inteira");
  await expect.soft(statCard(page, "Total de comissões")).toContainText("R$ 0,00");
  await expect.soft(statCard(page, "Atendimentos com comissão")).toContainText("0");
  await expect.soft(statCard(page, "Faturamento bruto")).toContainText("R$ 0,00");
  await expect
    .soft(page.getByRole("heading", { name: "Nenhuma comissão deste profissional no período" }))
    .toBeVisible();
  await expect.soft(moneyRows(page)).toHaveCount(0);
  await expect.soft(page.getByText(/NaN|Invalid Date/)).toHaveCount(0);
  await expect.soft(closeButton(page)).toHaveCount(0);
  await expect.soft(page.getByText(/comissões pagas não podem ser alteradas/i)).toBeVisible();
});

test("extrato vazio sob filtro fala do profissional, e sem filtro fala do período", async ({
  page,
  context,
}) => {
  await serveProfessionals(page, () => EVERYONE);
  await openPanel(page, context, { fault: "commissions-empty" });

  await expect(
    page.getByRole("heading", { name: "Nenhuma comissão registrada neste período" }),
  ).toBeVisible();

  await filterBy(page, FIRST.name);

  await expect(
    page.getByRole("heading", { name: "Nenhuma comissão deste profissional no período" }),
  ).toBeVisible();
  await expect
    .soft(page.getByRole("heading", { name: "Nenhuma comissão registrada neste período" }))
    .toHaveCount(0);

  await filterBy(page, "Todos os profissionais");

  await expect(
    page.getByRole("heading", { name: "Nenhuma comissão registrada neste período" }),
  ).toBeVisible();
  await expect
    .soft(page.getByRole("heading", { name: "Nenhuma comissão deste profissional no período" }))
    .toHaveCount(0);
});

test("trocar de profissional volta à primeira página sem exibir as linhas do anterior", async ({
  page,
  context,
}) => {
  const calls = trackRequests(page);
  await serveProfessionals(page, () => EVERYONE);
  await openPanel(page, context);

  await expect(moneyRows(page)).toHaveCount(COMMISSION_PAGE_SIZE);
  await filterBy(page, SECOND.name);

  await expect(
    page.getByText(
      `Mostrando 1 a ${COMMISSION_PAGE_SIZE} de ${SECOND_COMMISSION_COUNT} comissões`,
    ),
  ).toBeVisible();

  await nextButton(page).click();

  await expect(
    page.getByText(
      `Mostrando ${COMMISSION_PAGE_SIZE + 1} a ${SECOND_COMMISSION_COUNT} de ${SECOND_COMMISSION_COUNT} comissões`,
    ),
  ).toBeVisible();
  await expect(moneyRows(page)).toHaveCount(SECOND_COMMISSION_COUNT - COMMISSION_PAGE_SIZE);

  // A resposta do novo profissional fica presa: é quando a tela poderia exibir as
  // linhas do anterior como se fossem dele.
  let release = (): void => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(
    (url) => url.pathname === COMMISSIONS_PATH,
    async (route) => {
      await held;
      await route.continue();
    },
  );

  await filterBy(page, FIRST.name);

  await expect(page.getByText("Carregando as comissões")).toBeVisible();
  await expect(page.getByRole("cell", { name: /Sessão de manutenção/ })).toHaveCount(0);
  await expect.soft(moneyRows(page)).toHaveCount(0);

  release();

  await expect(moneyRows(page)).toHaveCount(2);
  await expect.soft(cell(page, "Limpeza de pele profunda")).toBeVisible();
  // O extrato do novo profissional cabe numa página: a página 2 de antes não
  // sobrevive à troca, senão o extrato abriria vazio sem dizer por quê.
  await expect.soft(page.getByRole("navigation", { name: "Paginação" })).toHaveCount(0);
  await expect.soft(page.getByText("Mostrando 1 a 2 de 2 comissões")).toBeVisible();
  expect.soft(lastOf(calls, COMMISSIONS_PATH)?.params.get("page")).toBe("1");
  expect.soft(lastOf(calls, COMMISSIONS_PATH)?.params.get("professional_id")).toBe(FIRST.id);
});

test("o profissional não vê o filtro e a tela dele não consulta a lista de profissionais", async ({
  page,
  context,
}) => {
  const calls = trackRequests(page);
  await openPanel(page, context, { role: "professional" });

  await expect(moneyRows(page)).toHaveCount(OWN_COMMISSIONS.length);
  await expect(professionalFilter(page)).toHaveCount(0);
  await expect.soft(page.getByText("Todos os profissionais")).toHaveCount(0);
  await expect.soft(monthSelect(page)).toHaveText("agosto");
  expect.soft(
    calls.filter((call) => call.path === COMMISSIONS_PATH && call.params.get("professional_id")),
    "extrato recortado sem filtro na tela",
  ).toEqual([]);
  expect.soft(countOf(calls, PROFESSIONALS_PATH), "consultas à lista de profissionais").toBe(0);
});

test("profissional que sai da lista limpa o recorte em vez de deixar o painel filtrado sem controle", async ({
  page,
  context,
}) => {
  let list: unknown = EVERYONE;
  await serveProfessionals(page, () => list);
  await seedAuth(context, { role: "admin" });
  await page.clock.install({ time: NOW });
  await page.goto(FINANCIAL_URL);

  await expect(clinicHeading(page)).toBeVisible();
  await filterBy(page, FIRST.name);
  await expect(professionalHeading(page, FIRST.name)).toBeVisible();

  // O profissional é desativado com a tela aberta e some da lista.
  list = [SECOND, PROFESSIONAL_WITHOUT_COMMISSIONS];
  await refreshOnReturn(page);

  await expect(clinicHeading(page)).toBeVisible();
  await expect(professionalHeading(page, FIRST.name)).toHaveCount(0);
  await expect.soft(professionalFilter(page)).toHaveText("Todos os profissionais");
  await expect.soft(statCard(page, "Faturamento bruto")).toContainText(CLINIC_GROSS);
  await expect.soft(statCard(page, "Comissões do período")).toContainText(CLINIC_COMMISSIONS);
  await expect(moneyRows(page)).toHaveCount(COMMISSION_PAGE_SIZE);
});

test("lista de profissionais indisponível esconde o filtro e mantém o painel da clínica", async ({
  page,
  context,
}) => {
  await serveProfessionals(page, () => null);
  await openPanel(page, context);

  await expect(clinicHeading(page)).toBeVisible();
  await expect(professionalFilter(page)).toHaveCount(0);
  await expect.soft(statCard(page, "Faturamento bruto")).toContainText(CLINIC_GROSS);
  await expect.soft(statCard(page, "Comissões do período")).toContainText(CLINIC_COMMISSIONS);
  await expect(moneyRows(page)).toHaveCount(COMMISSION_PAGE_SIZE);
  await expect.soft(monthSelect(page)).toHaveText("agosto");
  await expect.soft(page.getByText(/Erro ao carregar profissionais/i)).toHaveCount(0);
});

test("resumo indisponível sob filtro avisa que é o do profissional e não derruba o extrato", async ({
  page,
  context,
}) => {
  await serveProfessionals(page, () => EVERYONE);
  // Só o consolidado recortado falha: sem filtro a tela abre inteira.
  await page.route(
    (url) => url.pathname === SUMMARY_PATH,
    async (route) => {
      const filtered = new URL(route.request().url()).searchParams.get("professional_id");
      if (!filtered) return route.continue();
      return route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify(apiError("SERVER_ERROR", "Falha ao carregar o resumo do período.")),
      });
    },
  );
  await openPanel(page, context);

  await expect(clinicHeading(page)).toBeVisible();

  await filterBy(page, FIRST.name);

  await expect(
    page.getByRole("heading", {
      name: "Não foi possível carregar o resumo do profissional",
      exact: true,
    }),
  ).toBeVisible();
  await expect
    .soft(page.getByRole("heading", { name: "Não foi possível carregar o resumo da clínica" }))
    .toHaveCount(0);
  await expect.soft(page.getByText("Faturamento bruto", { exact: true })).toHaveCount(0);
  await expect(moneyRows(page)).toHaveCount(2);
  await expect.soft(statCard(page, "Total de comissões")).toContainText(FIRST_COMMISSIONS);
  await expect.soft(cell(page, "Aplicação de toxina botulínica")).toHaveCount(0);
});

/**
 * A lista de profissionais só é relida quando envelhece e a aba volta ao foco —
 * é o caminho pelo qual uma desativação feita em outro lugar chega à tela aberta.
 * Exige `page.clock.install()` antes da navegação.
 */
async function refreshOnReturn(page: Page): Promise<void> {
  await page.clock.runFor(61_000);
  await page.evaluate(() => {
    const setVisibility = (state: string): void => {
      Object.defineProperty(document, "visibilityState", { value: state, configurable: true });
    };
    setVisibility("hidden");
    window.dispatchEvent(new Event("visibilitychange"));
    setVisibility("visible");
    window.dispatchEvent(new Event("visibilitychange"));
  });
}

test.describe("profissional informado na URL do financeiro", () => {
  const filteredCalls = (calls: Call[]): Call[] =>
    calls.filter((call) => call.params.get("professional_id"));

  test("abre o resumo e o extrato já recortados pelo profissional da URL", async ({ page, context }) => {
    const calls = trackRequests(page);
    await serveProfessionals(page, () => EVERYONE);
    await seedAuth(context, { role: "admin" });
    await page.clock.setFixedTime(NOW);
    await page.goto(`${FINANCIAL_URL}?professional=${FIRST.id}`);

    await expect(professionalHeading(page, FIRST.name)).toBeVisible();
    await expect.soft(professionalFilter(page)).toHaveText(FIRST.name);
    await expect.soft(statCard(page, "Faturamento bruto")).toContainText(FIRST_GROSS);
    await expect.soft(clinicHeading(page)).toHaveCount(0);
    await expect(moneyRows(page)).toHaveCount(2);
    const summaries = calls.filter((call) => call.path === SUMMARY_PATH);
    expect(summaries.length).toBeGreaterThan(0);
    expect.soft(summaries.map((call) => call.params.get("professional_id"))).toEqual(
      summaries.map(() => FIRST.id),
    );
  });

  test("valor que não é uuid é ignorado e o painel abre com os números da clínica", async ({
    page,
    context,
  }) => {
    const calls = trackRequests(page);
    await serveProfessionals(page, () => EVERYONE);
    await seedAuth(context, { role: "admin" });
    await page.clock.setFixedTime(NOW);
    await page.goto(`${FINANCIAL_URL}?professional=dra-e2e`);

    await expect(clinicHeading(page)).toBeVisible();
    await expect.soft(statCard(page, "Faturamento bruto")).toContainText(CLINIC_GROSS);
    await expect.soft(professionalFilter(page)).toHaveText("Todos os profissionais");
    await expect(moneyRows(page)).toHaveCount(COMMISSION_PAGE_SIZE);
    expect(filteredCalls(calls), "buscas com o valor da URL").toEqual([]);
  });

  test("o profissional ignora o profissional da URL e vê o próprio extrato", async ({ page, context }) => {
    const calls = trackRequests(page);
    await seedAuth(context, { role: "professional" });
    await page.clock.setFixedTime(NOW);
    await page.goto(`${FINANCIAL_URL}?professional=${SECOND.id}`);

    await expect(moneyRows(page)).toHaveCount(OWN_COMMISSIONS.length);
    await expect.soft(professionalFilter(page)).toHaveCount(0);
    expect(filteredCalls(calls), "buscas recortadas pelo profissional da URL").toEqual([]);
  });
});
