import { expect, test, type Locator, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { COMMISSION_PAGE_SIZE, PRIOR_PERIOD_COMMISSIONS } from "./stub/fixtures";

// O fechamento é do mês que está em tela, não do mês em que se está. Como a
// tela abre no mês corrente, um fechamento que ignorasse o seletor pareceria
// certo o tempo todo — e pagaria o mês errado assim que alguém voltasse um mês
// para acertar um período anterior. Operação irreversível: o período que vai no
// pedido, o que a confirmação promete e o que o aviso de sucesso relata têm que
// ser o mesmo mês.

const FINANCIAL_URL = "/financial";
const COMMISSIONS_PATH = "/api/proxy/api/v1/commissions";
const SUMMARY_PATH = "/api/proxy/api/v1/financial/summary";
const CLOSE_PATH = "/api/proxy/api/v1/commissions/close";

const NOW = new Date("2026-08-11T10:00:00.000-03:00");

// Julho no stub: uma comissão em aberto, R$ 60,00, de um profissional só.
const JULY = "2026-07";
const JULY_LABEL = "julho de 2026";
const JULY_TOTAL = "R$ 60,00";
// Agosto, o mês corrente: 23 comissões em aberto, R$ 575,00, dois profissionais.
const AUGUST_LABEL = "agosto de 2026";
const AUGUST_TOTAL = "R$ 575,00";

const closeButton = (page: Page): Locator =>
  page.getByRole("main").getByRole("button", { name: "Fechar período", exact: true });

const dialog = (page: Page): Locator => page.getByRole("dialog");

const confirmButton = (page: Page): Locator =>
  dialog(page).getByRole("button", { name: "Fechar período", exact: true });

const toasts = (page: Page): Locator => page.locator("[data-sonner-toast]");

const commissionRows = (page: Page): Locator => page.getByRole("row").filter({ hasText: "R$" });

const statCard = (page: Page, label: string): Locator =>
  page.getByText(label, { exact: true }).locator("..");

const monthSelect = (page: Page): Locator => page.getByRole("combobox", { name: "Mês" });

const previousMonth = (page: Page): Locator => page.getByRole("button", { name: "Mês anterior" });

const nextMonth = (page: Page): Locator => page.getByRole("button", { name: "Próximo mês" });

/** Requisições do browser por caminho, na ordem em que saíram. */
function trackRequests(page: Page): { path: string; period: string | null; body: string | null }[] {
  const calls: { path: string; period: string | null; body: string | null }[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if ([COMMISSIONS_PATH, SUMMARY_PATH, CLOSE_PATH].includes(url.pathname)) {
      calls.push({
        path: url.pathname,
        period: url.searchParams.get("period"),
        body: request.postData(),
      });
    }
  });
  return calls;
}

const countOf = (calls: { path: string; period: string | null }[], path: string, period: string) =>
  calls.filter((call) => call.path === path && call.period === period).length;

/** Marca só em memória: sobrevive a re-render, não a um recarregamento. */
async function markPage(page: Page): Promise<void> {
  await page.evaluate(() => {
    (window as unknown as Record<string, boolean>).__e2eAlive = true;
  });
}

const stillSamePage = (page: Page): Promise<boolean> =>
  page.evaluate(() => "__e2eAlive" in window);

test("fechar um mês anterior fecha o mês escolhido no seletor, e não o mês corrente", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  await page.clock.setFixedTime(NOW);
  const calls = trackRequests(page);

  await page.goto(FINANCIAL_URL);
  await expect(commissionRows(page)).toHaveCount(COMMISSION_PAGE_SIZE);

  await previousMonth(page).click();

  await expect(monthSelect(page)).toHaveText("julho");
  await expect(commissionRows(page)).toHaveCount(PRIOR_PERIOD_COMMISSIONS.length);
  await expect(statCard(page, "Total de comissões")).toContainText(JULY_TOTAL);
  await markPage(page);

  const extractBefore = countOf(calls, COMMISSIONS_PATH, JULY);
  const summaryBefore = countOf(calls, SUMMARY_PATH, JULY);

  await closeButton(page).click();

  // Quem confirma lê o mês e o valor do período que escolheu: a confirmação do
  // mês corrente aqui seria um aval dado para outro fechamento.
  await expect(dialog(page)).toBeVisible();
  await expect.soft(dialog(page)).toContainText(JULY_LABEL);
  await expect.soft(dialog(page)).toContainText(JULY_TOTAL);
  await expect.soft(dialog(page)).not.toContainText(AUGUST_LABEL);
  await expect.soft(dialog(page)).not.toContainText(AUGUST_TOTAL);

  await confirmButton(page).click();

  const sent = calls.find((call) => call.path === CLOSE_PATH);
  expect.soft(sent?.body, "corpo do fechamento").toBe(JSON.stringify({ period: JULY }));

  // O relato do sucesso é do que foi fechado agora, em julho.
  await expect(toasts(page).first()).toContainText(JULY_TOTAL);
  await expect.soft(toasts(page).first()).toContainText(/\b1 comissão\b/);
  await expect.soft(toasts(page).first()).toContainText(/\b1 profissional\b/);
  await expect.soft(toasts(page).first()).not.toContainText(AUGUST_TOTAL);
  await expect(dialog(page)).toHaveCount(0);

  // Os números do mês fechado são relidos, sem sair da tela nem trocar o mês.
  await expect
    .poll(() => countOf(calls, COMMISSIONS_PATH, JULY), { message: "novas buscas do extrato" })
    .toBeGreaterThan(extractBefore);
  await expect
    .poll(() => countOf(calls, SUMMARY_PATH, JULY), { message: "novas buscas do consolidado" })
    .toBeGreaterThan(summaryBefore);
  expect.soft(await stillSamePage(page), "a tela foi recarregada").toBe(true);
  await expect.soft(monthSelect(page)).toHaveText("julho");
  await expect.soft(statCard(page, "Total de comissões")).toContainText(JULY_LABEL);
});

test("fechar um mês anterior não fecha o mês corrente junto", async ({ page, context }) => {
  await seedAuth(context, { role: "admin" });
  await page.clock.setFixedTime(NOW);
  const calls = trackRequests(page);

  await page.goto(FINANCIAL_URL);
  await expect(commissionRows(page)).toHaveCount(COMMISSION_PAGE_SIZE);

  await previousMonth(page).click();
  await expect(statCard(page, "Total de comissões")).toContainText(JULY_TOTAL);

  await closeButton(page).click();
  await confirmButton(page).click();
  await expect(toasts(page).first()).toContainText(JULY_TOTAL);

  await nextMonth(page).click();

  // Agosto não entrou no pedido, então continua em aberto e continua fechável:
  // dá-lo por pago esconderia comissão que ninguém mandou fechar.
  await expect(monthSelect(page)).toHaveText("agosto");
  await expect(statCard(page, "Total de comissões")).toContainText(AUGUST_TOTAL);
  await expect.soft(statCard(page, "Estado do período")).toContainText("Em aberto");
  await expect.soft(closeButton(page)).toBeVisible();
  await expect
    .soft(page.getByText(/comissões pagas não podem ser alteradas/i))
    .toHaveCount(0);

  // Um único fechamento saiu da tela, e foi o de julho.
  const closings = calls.filter((call) => call.path === CLOSE_PATH);
  expect.soft(closings.map((call) => call.body), "fechamentos enviados").toEqual([
    JSON.stringify({ period: JULY }),
  ]);
});
