import { expect, test, type Locator, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { COMMISSION_PAGE_SIZE, PRIOR_PERIOD_COMMISSIONS } from "./stub/fixtures";

// O extrato abre no mês corrente e o seletor de período só olha para trás:
// comissão de mês que ainda não aconteceu não existe. Trocar o mês é uma nova
// consulta na mesma tela — recarregar a página perderia o estado do extrato.

const EXTRACT_URL = "/financial";
const COMMISSIONS_PATH = "/api/proxy/api/v1/commissions";

const NOW = new Date("2026-08-11T10:00:00.000-03:00");

const monthSelect = (page: Page): Locator => page.getByRole("combobox", { name: "Mês" });
const yearSelect = (page: Page): Locator => page.getByRole("combobox", { name: "Ano" });
const previousMonth = (page: Page): Locator => page.getByRole("button", { name: "Mês anterior" });
const nextMonth = (page: Page): Locator => page.getByRole("button", { name: "Próximo mês" });

const commissionRows = (page: Page): Locator =>
  page.getByRole("row").filter({ hasText: "R$" });

const statCard = (page: Page, label: string): Locator =>
  page.getByText(label, { exact: true }).locator("..");

/** Query string de cada busca do extrato feita pelo browser, na ordem. */
function trackRequests(page: Page): URLSearchParams[] {
  const calls: URLSearchParams[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname === COMMISSIONS_PATH) calls.push(url.searchParams);
  });
  return calls;
}

/** Marca só em memória: sobrevive a re-render, não a um recarregamento. */
async function markPage(page: Page): Promise<void> {
  await page.evaluate(() => {
    (window as unknown as Record<string, boolean>).__e2eAlive = true;
  });
}

const stillSamePage = (page: Page): Promise<boolean> =>
  page.evaluate(() => "__e2eAlive" in window);

async function pickOption(select: Locator, option: string): Promise<void> {
  await select.click();
  await select.page().getByRole("option", { name: option, exact: true }).click();
}

test("a tela abre no mês corrente e trocar de mês refaz a busca sem recarregar", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  await page.clock.setFixedTime(NOW);
  const calls = trackRequests(page);

  await page.goto(EXTRACT_URL);

  await expect(commissionRows(page)).toHaveCount(COMMISSION_PAGE_SIZE);
  await expect.soft(monthSelect(page)).toHaveText("agosto");
  await expect.soft(yearSelect(page)).toHaveText("2026");
  await expect.soft(statCard(page, "Total de comissões")).toContainText("agosto de 2026");
  expect.soft(calls[0]?.get("period"), "período consultado ao abrir").toBe("2026-08");

  // Paginar antes de trocar o mês: o outro mês tem uma única página, e insistir
  // na página 2 devolveria um extrato vazio.
  await page.getByRole("button", { name: "Próxima", exact: true }).click();
  await expect(page.getByText("Página 2 de 2 —", { exact: false })).toBeVisible();

  await markPage(page);
  calls.length = 0;

  await previousMonth(page).click();

  await expect(monthSelect(page)).toHaveText("julho");
  await expect(commissionRows(page)).toHaveCount(PRIOR_PERIOD_COMMISSIONS.length);
  await expect
    .soft(page.getByRole("cell", { name: "Drenagem linfática", exact: true }))
    .toBeVisible();
  await expect.soft(statCard(page, "Total de comissões")).toContainText("R$ 60,00");
  await expect.soft(statCard(page, "Total de comissões")).toContainText("julho de 2026");
  await expect.soft(statCard(page, "Atendimentos com comissão")).toContainText("1");
  // Mês novo, página 1: manter a página 2 mostraria um extrato vazio.
  expect.soft(calls.map((params) => [params.get("period"), params.get("page")])).toEqual([
    ["2026-07", "1"],
  ]);
  expect.soft(await stillSamePage(page), "trocar o mês recarregou a página").toBe(true);
});

test("o seletor de período não deixa passar do mês corrente", async ({ page, context }) => {
  await seedAuth(context, { role: "admin" });
  await page.clock.setFixedTime(NOW);
  const calls = trackRequests(page);

  await page.goto(EXTRACT_URL);
  await expect(commissionRows(page)).toHaveCount(COMMISSION_PAGE_SIZE);

  await expect.soft(nextMonth(page)).toBeDisabled();
  await expect.soft(previousMonth(page)).toBeEnabled();

  await monthSelect(page).click();
  await expect.soft(page.getByRole("option", { name: "setembro", exact: true })).toBeDisabled();
  await expect.soft(page.getByRole("option", { name: "dezembro", exact: true })).toBeDisabled();
  await expect.soft(page.getByRole("option", { name: "julho", exact: true })).toBeEnabled();
  await page.keyboard.press("Escape");

  // Dezembro de um ano passado é válido; voltar para o ano corrente não pode
  // deixar o extrato em dezembro de 2026, que ainda não aconteceu.
  await pickOption(yearSelect(page), "2025");
  await expect(yearSelect(page)).toHaveText("2025");
  await pickOption(monthSelect(page), "dezembro");
  await expect(monthSelect(page)).toHaveText("dezembro");
  await expect.soft(nextMonth(page)).toBeEnabled();

  calls.length = 0;
  await pickOption(yearSelect(page), "2026");

  await expect(monthSelect(page)).toHaveText("agosto");
  await expect.soft(yearSelect(page)).toHaveText("2026");
  await expect.soft(nextMonth(page)).toBeDisabled();
  await expect.soft(statCard(page, "Total de comissões")).toContainText("agosto de 2026");
  // Nenhuma busca de um mês futuro: o recorte acontece antes da consulta.
  expect.soft(calls.map((params) => params.get("period"))).not.toContain("2026-12");
});
