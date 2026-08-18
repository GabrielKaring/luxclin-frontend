import { expect, test, type Locator, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import {
  COMMISSION_PAGE_SIZE,
  PRIOR_PERIOD_COMMISSIONS,
  PROFESSIONALS,
  financialSummaryFor,
} from "./stub/fixtures";

const FINANCIAL_URL = "/financial";
const SUMMARY_PATH = "/api/proxy/api/v1/financial/summary";

const NOW = new Date("2026-08-11T10:00:00.000-03:00");

const FIRST_PROFESSIONAL = PROFESSIONALS[0];

const GROSS = "R$ 4.200,00";
const AUGUST_COMMISSIONS = "R$ 575,00";
const AUGUST_NET = "R$ 3.625,00";
const ZERO = "R$ 0,00";

const PAID_LABEL = "Comissões pagas";
const OPEN_LABEL = "Comissões em aberto";
const TOTAL_LABEL = "Comissões do período";
const NET_LABEL = "Resultado líquido";
const GROSS_LABEL = "Faturamento bruto";

const statCard = (page: Page, label: string): Locator =>
  page.getByText(label, { exact: true }).locator("..");

const summaryFailedHeading = (page: Page): Locator =>
  page.getByRole("heading", { name: "Não foi possível carregar o resumo da clínica", exact: true });

const commissionRows = (page: Page): Locator => page.getByRole("row").filter({ hasText: "R$" });

const professionalFilter = (page: Page): Locator =>
  page.getByRole("combobox", { name: "Filtrar por profissional" });

const previousMonth = (page: Page): Locator => page.getByRole("button", { name: "Mês anterior" });

type SummaryOverride = (
  base: Record<string, unknown>,
  params: URLSearchParams,
) => Record<string, unknown>;

/**
 * Serve o consolidado do stub com os campos que o teste quer controlar. As
 * fatias do stub derivam do extrato (agosto está todo em aberto), então cenários
 * como período pago ou fatia com centavos só chegam por aqui.
 */
async function serveSummary(page: Page, override: SummaryOverride): Promise<void> {
  await page.route(
    (url) => url.pathname === SUMMARY_PATH,
    async (route) => {
      const params = new URL(route.request().url()).searchParams;
      const base = financialSummaryFor(
        params.get("period") ?? "",
        false,
        params.get("professional_id") ?? "",
      ) as Record<string, unknown>;

      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: { ...base, ...override(base, params) } }),
      });
    },
  );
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

test("as duas fatias aparecem separadas e somam o total do período", async ({ page, context }) => {
  await serveSummary(page, () => ({
    total_commissions: "575.00",
    paid_commissions: "295.00",
    open_commissions: "280.00",
  }));
  await openPanel(page, context);

  await expect(statCard(page, TOTAL_LABEL)).toContainText(AUGUST_COMMISSIONS);
  // Duas fatias distintas: valores iguais nos dois cards seriam indistinguíveis
  // de um card repetindo o outro.
  await expect.soft(statCard(page, PAID_LABEL)).toContainText("R$ 295,00");
  await expect.soft(statCard(page, OPEN_LABEL)).toContainText("R$ 280,00");
  await expect.soft(statCard(page, PAID_LABEL)).not.toContainText("R$ 280,00");
  await expect.soft(statCard(page, OPEN_LABEL)).not.toContainText("R$ 295,00");
  // Cada fatia diz que é parte do total, senão os três números se leem como
  // três cobranças somáveis entre si.
  await expect.soft(statCard(page, PAID_LABEL)).toContainText("parte do total do período");
  await expect.soft(statCard(page, OPEN_LABEL)).toContainText("restante do total do período");
  // O resto do consolidado continua de pé ao lado das fatias novas.
  await expect.soft(statCard(page, GROSS_LABEL)).toContainText(GROSS);
  await expect.soft(statCard(page, NET_LABEL)).toContainText(AUGUST_NET);
  await expect.soft(page.getByText(/NaN|Invalid Date|undefined/)).toHaveCount(0);
});

test("período sem nenhum fechamento mostra tudo em aberto e nada pago", async ({
  page,
  context,
}) => {
  // Sem override: agosto do stub não teve fechamento, então a fatia paga é zero.
  await openPanel(page, context);

  await expect(statCard(page, TOTAL_LABEL)).toContainText(AUGUST_COMMISSIONS);
  await expect.soft(statCard(page, PAID_LABEL)).toContainText(ZERO);
  await expect.soft(statCard(page, OPEN_LABEL)).toContainText(AUGUST_COMMISSIONS);
  // Zero pago não some da tela: sem o card, o gestor leria o total como pago.
  await expect.soft(statCard(page, PAID_LABEL)).toBeVisible();
  await expect.soft(statCard(page, PAID_LABEL)).not.toContainText(AUGUST_COMMISSIONS);
  await expect.soft(statCard(page, NET_LABEL)).toContainText(AUGUST_NET);
});

test("período inteiro fechado mostra tudo pago e nada em aberto", async ({ page, context }) => {
  await serveSummary(page, () => ({
    total_commissions: "575.00",
    paid_commissions: "575.00",
    open_commissions: "0",
  }));
  await openPanel(page, context);

  await expect(statCard(page, TOTAL_LABEL)).toContainText(AUGUST_COMMISSIONS);
  await expect.soft(statCard(page, PAID_LABEL)).toContainText(AUGUST_COMMISSIONS);
  await expect.soft(statCard(page, OPEN_LABEL)).toContainText(ZERO);
  await expect.soft(statCard(page, OPEN_LABEL)).toBeVisible();
  // O rótulo do card zerado descreve o que sobrou do total: com zero ele lê
  // "nada restante", não promete um valor a receber que não existe.
  await expect.soft(statCard(page, OPEN_LABEL)).toContainText("restante do total do período");
  await expect.soft(statCard(page, OPEN_LABEL)).not.toContainText(AUGUST_COMMISSIONS);
  await expect.soft(page.getByText(/NaN|Invalid Date/)).toHaveCount(0);
});

test("as fatias preservam centavos e o total exibido é o do backend, não a soma dos cards", async ({
  page,
  context,
}) => {
  let summary: Record<string, unknown> = {
    total_commissions: "100.00",
    paid_commissions: "33.33",
    open_commissions: "66.67",
    net_profit: "4100.00",
  };
  await serveSummary(page, () => summary);
  await openPanel(page, context);

  // Centavo arredondado numa fatia faz as duas deixarem de fechar com o total.
  await expect(statCard(page, TOTAL_LABEL)).toContainText("R$ 100,00");
  await expect.soft(statCard(page, PAID_LABEL)).toContainText("R$ 33,33");
  await expect.soft(statCard(page, OPEN_LABEL)).toContainText("R$ 66,67");
  await expect.soft(statCard(page, PAID_LABEL)).not.toContainText("R$ 33,00");
  await expect.soft(statCard(page, OPEN_LABEL)).not.toContainText("R$ 67,00");
  await expect.soft(statCard(page, NET_LABEL)).toContainText("R$ 4.100,00");

  // O total é o campo do backend: se a tela somasse as fatias, um total que não
  // fecha viraria silêncio em vez de um número conferível com o extrato.
  summary = {
    total_commissions: "1000.00",
    paid_commissions: "33.33",
    open_commissions: "66.67",
  };
  await page.reload();

  await expect(statCard(page, TOTAL_LABEL)).toContainText("R$ 1.000,00");
  await expect.soft(statCard(page, TOTAL_LABEL)).not.toContainText("R$ 100,00");
  await expect.soft(statCard(page, PAID_LABEL)).toContainText("R$ 33,33");
  await expect.soft(statCard(page, OPEN_LABEL)).toContainText("R$ 66,67");
});

test("clínica sem comissão vê só o faturamento, sem as fatias nem o resultado líquido", async ({
  page,
  context,
}) => {
  await openPanel(page, context, { fault: "clinic-without-commission" });

  await expect(statCard(page, GROSS_LABEL)).toContainText(GROSS);
  // Comissão desligada: nenhum número derivado de comissão na tela do mês.
  await expect.soft(page.getByText(PAID_LABEL, { exact: true })).toHaveCount(0);
  await expect.soft(page.getByText(OPEN_LABEL, { exact: true })).toHaveCount(0);
  await expect.soft(page.getByText(TOTAL_LABEL, { exact: true })).toHaveCount(0);
  await expect.soft(page.getByText(NET_LABEL, { exact: true })).toHaveCount(0);
  await expect.soft(page.getByText(/Faturamento de agosto de 2026/)).toBeVisible();

  await previousMonth(page).click();

  // Julho gerou comissão antes de a chave ser desligada: o período tem números,
  // e as fatias acompanham o total em vez de sumir sozinhas.
  await expect(commissionRows(page)).toHaveCount(PRIOR_PERIOD_COMMISSIONS.length);
  await expect(statCard(page, TOTAL_LABEL)).toContainText("R$ 60,00");
  await expect.soft(statCard(page, PAID_LABEL)).toContainText(ZERO);
  await expect.soft(statCard(page, OPEN_LABEL)).toContainText("R$ 60,00");
  await expect.soft(statCard(page, NET_LABEL)).toContainText("R$ 4.140,00");
});

test("fatia ilegível ou ausente recusa o consolidado inteiro em vez de exibir zero", async ({
  page,
  context,
}) => {
  const broken: Record<string, unknown>[] = [
    { paid_commissions: undefined },
    { open_commissions: undefined },
    { paid_commissions: null },
    { open_commissions: "" },
    { paid_commissions: "trezentos" },
  ];
  let current: Record<string, unknown> = {};

  await page.route(
    (url) => url.pathname === SUMMARY_PATH,
    async (route) => {
      const params = new URL(route.request().url()).searchParams;
      const base = financialSummaryFor(params.get("period") ?? "", false, "") as Record<
        string,
        unknown
      >;
      const data = { ...base, ...current };
      for (const [field, value] of Object.entries(current)) {
        if (value === undefined) delete data[field];
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data }),
      });
    },
  );
  await seedAuth(context, { role: "admin" });
  await page.clock.setFixedTime(NOW);

  for (const payload of broken) {
    current = payload;
    await page.goto(FINANCIAL_URL);

    const label = JSON.stringify(payload, (_key, value) => (value === undefined ? "ausente" : value));
    await expect.soft(summaryFailedHeading(page), label).toBeVisible();
    // Zero seria indistinguível de "nada foi pago no período".
    await expect.soft(page.getByText(PAID_LABEL, { exact: true }), label).toHaveCount(0);
    await expect.soft(page.getByText(OPEN_LABEL, { exact: true }), label).toHaveCount(0);
    await expect.soft(page.getByText(GROSS_LABEL, { exact: true }), label).toHaveCount(0);
    await expect.soft(page.getByText(/NaN|Invalid Date/), label).toHaveCount(0);
    // A falha do consolidado não leva o extrato junto.
    await expect.soft(commissionRows(page), label).toHaveCount(COMMISSION_PAGE_SIZE);
  }
});

test("as fatias acompanham o filtro por profissional sem herdar as da clínica", async ({
  page,
  context,
}) => {
  await serveSummary(page, (_base, params) =>
    params.get("professional_id")
      ? {
          total_commissions: "295.00",
          paid_commissions: "120.00",
          open_commissions: "175.00",
        }
      : {
          total_commissions: "575.00",
          paid_commissions: "200.00",
          open_commissions: "375.00",
        },
  );
  await openPanel(page, context);

  await expect(statCard(page, PAID_LABEL)).toContainText("R$ 200,00");
  await expect.soft(statCard(page, OPEN_LABEL)).toContainText("R$ 375,00");

  await professionalFilter(page).click();
  await page.getByRole("option", { name: FIRST_PROFESSIONAL.name, exact: true }).click();

  await expect(
    page.getByRole("heading", { name: `Resumo de ${FIRST_PROFESSIONAL.name}`, exact: true }),
  ).toBeVisible();
  await expect(statCard(page, TOTAL_LABEL)).toContainText("R$ 295,00");
  await expect.soft(statCard(page, PAID_LABEL)).toContainText("R$ 120,00");
  await expect.soft(statCard(page, OPEN_LABEL)).toContainText("R$ 175,00");
  // Fatia da clínica sob o rótulo do profissional inventaria dívida que não é dele.
  await expect.soft(statCard(page, PAID_LABEL)).not.toContainText("R$ 200,00");
  await expect.soft(statCard(page, OPEN_LABEL)).not.toContainText("R$ 375,00");
});

test("o modo de remuneração vem da clínica, não do consolidado do período", async ({
  page,
  context,
}) => {
  // O consolidado ainda carrega a chave do modo; quem decide a tela é a
  // configuração da clínica. Confundir os dois esconderia as comissões de um mês
  // inteiro por causa de um campo de resposta.
  await serveSummary(page, () => ({ uses_commission: false }));
  await openPanel(page, context);

  await expect(statCard(page, TOTAL_LABEL)).toContainText(AUGUST_COMMISSIONS);
  await expect.soft(statCard(page, PAID_LABEL)).toContainText(ZERO);
  await expect.soft(statCard(page, OPEN_LABEL)).toContainText(AUGUST_COMMISSIONS);
  await expect.soft(statCard(page, NET_LABEL)).toContainText(AUGUST_NET);
  await expect.soft(page.getByText(/somando todos os profissionais/)).toBeVisible();
});
