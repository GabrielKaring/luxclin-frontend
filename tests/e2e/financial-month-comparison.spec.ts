import { expect, test, type Locator, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { financialSummaryFor } from "./stub/fixtures";

const FINANCIAL_URL = "/financial";
const SUMMARY_PATH = "/api/proxy/api/v1/financial/summary";

const MID_AUGUST_AT_CLINIC = new Date("2026-08-11T10:00:00.000-04:00");
const LAST_EVENING_OF_AUGUST_AT_CLINIC = new Date("2026-08-31T22:00:00.000-04:00");
const DEVICE_AHEAD = "Asia/Tokyo";

const GROSS_LABEL = "Faturamento bruto";
const RATE_LABEL = "Comissão média";
const VS_JUNE = "vs. junho de 2026";

const NOTHING_BILLED = {
  gross_revenue: "0.00",
  total_commissions: "0.00",
  paid_commissions: "0.00",
  open_commissions: "0.00",
  net_profit: "0.00",
};

const statCard = (page: Page, label: string): Locator =>
  page.getByText(label, { exact: true }).locator("..");

const summarySection = (page: Page): Locator =>
  page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "Resumo da clínica", exact: true }) });

const monthSelect = (page: Page): Locator => page.getByRole("combobox", { name: "Mês" });

const previousMonth = (page: Page): Locator => page.getByRole("button", { name: "Mês anterior" });

function trackSummaryCalls(page: Page): URLSearchParams[] {
  const calls: URLSearchParams[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname === SUMMARY_PATH) calls.push(url.searchParams);
  });
  return calls;
}

async function serveSummary(
  page: Page,
  override: (period: string) => Record<string, string> | undefined,
): Promise<void> {
  await page.route(
    (url) => url.pathname === SUMMARY_PATH,
    async (route) => {
      const params = new URL(route.request().url()).searchParams;
      const period = params.get("period") ?? "";
      const data = { ...financialSummaryFor(period), ...override(period) };
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data }),
      });
    },
  );
}

test("o mês corrente mostra a comissão média sem comparação, e o mês encerrado compara com o anterior", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  await page.clock.setFixedTime(MID_AUGUST_AT_CLINIC);
  const calls = trackSummaryCalls(page);
  const periods = () => calls.map((params) => params.get("period"));

  await page.goto(FINANCIAL_URL);

  await expect(statCard(page, RATE_LABEL)).toContainText("13,7%");
  await expect.soft(summarySection(page).getByText(/^vs\./)).toHaveCount(0);
  await expect.soft(statCard(page, GROSS_LABEL)).not.toContainText("%");
  await expect.soft(statCard(page, RATE_LABEL)).not.toContainText("pt");
  expect.soft(periods()).toEqual(["2026-08"]);

  await previousMonth(page).click();

  await expect(monthSelect(page)).toHaveText("julho");
  await expect(statCard(page, RATE_LABEL)).toContainText("1,5%");
  await expect.soft(statCard(page, GROSS_LABEL)).toContainText("R$ 4.000,00");
  await expect.soft(statCard(page, GROSS_LABEL)).toContainText("−5%");
  await expect.soft(statCard(page, GROSS_LABEL)).toContainText(VS_JUNE);
  await expect.soft(statCard(page, RATE_LABEL)).toContainText("−12,2 pt");
  await expect.soft(statCard(page, RATE_LABEL)).toContainText(VS_JUNE);
  expect.soft(periods().sort()).toEqual(["2026-06", "2026-07", "2026-08"]);
});

test("com o filtro de profissional, a comparação busca o mês anterior do mesmo profissional", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  await page.clock.setFixedTime(MID_AUGUST_AT_CLINIC);
  const calls = trackSummaryCalls(page);

  await page.goto(FINANCIAL_URL);
  await expect(statCard(page, RATE_LABEL)).toContainText("13,7%");
  await previousMonth(page).click();
  await expect(statCard(page, GROSS_LABEL)).toContainText(VS_JUNE);

  await page.getByRole("combobox", { name: "Filtrar por profissional" }).click();
  await page.getByRole("option").filter({ hasNotText: "Todos os profissionais" }).first().click();

  const professionalOf = (period: string) =>
    calls.filter((params) => params.get("period") === period).at(-1)?.get("professional_id");

  await expect.poll(() => professionalOf("2026-07")).toBeTruthy();
  await expect.poll(() => professionalOf("2026-06")).toBe(professionalOf("2026-07"));
});

test("sem faturamento no mês anterior não há comparação, e sem faturamento no mês a comissão média fica vazia", async ({
  page,
  context,
}) => {
  await serveSummary(page, (period) => (period === "2026-06" ? NOTHING_BILLED : undefined));
  await seedAuth(context, { role: "admin" });
  await page.clock.setFixedTime(MID_AUGUST_AT_CLINIC);

  await page.goto(FINANCIAL_URL);
  await expect(statCard(page, RATE_LABEL)).toContainText("13,7%");
  await previousMonth(page).click();

  await expect(monthSelect(page)).toHaveText("julho");
  await expect(statCard(page, RATE_LABEL)).toContainText("1,5%");
  await expect.soft(summarySection(page).getByText(VS_JUNE)).toHaveCount(0);
  await expect.soft(statCard(page, GROSS_LABEL)).not.toContainText("%");
  await expect.soft(statCard(page, RATE_LABEL)).not.toContainText("pt");

  await previousMonth(page).click();

  await expect(monthSelect(page)).toHaveText("junho");
  await expect(statCard(page, GROSS_LABEL)).toContainText("R$ 0,00");
  await expect.soft(statCard(page, RATE_LABEL)).toContainText("—");
  await expect.soft(statCard(page, RATE_LABEL)).not.toContainText("%");
  await expect.soft(statCard(page, RATE_LABEL)).not.toContainText("pt");
});

test("variação que arredonda a zero não aparece como comparação", async ({ page, context }) => {
  await serveSummary(page, (period) =>
    period === "2026-06" ? { gross_revenue: "4010.00", total_commissions: "60.20" } : undefined,
  );
  await seedAuth(context, { role: "admin" });
  await page.clock.setFixedTime(MID_AUGUST_AT_CLINIC);

  await page.goto(FINANCIAL_URL);
  await expect(statCard(page, RATE_LABEL)).toContainText("13,7%");
  await previousMonth(page).click();

  await expect(monthSelect(page)).toHaveText("julho");
  await expect(statCard(page, RATE_LABEL)).toContainText("1,5%");
  await expect(statCard(page, GROSS_LABEL)).toContainText("R$ 4.000,00");
  await expect.soft(summarySection(page).getByText(VS_JUNE)).toHaveCount(0);
  await expect.soft(statCard(page, GROSS_LABEL)).not.toContainText("0%");
  await expect.soft(statCard(page, RATE_LABEL)).not.toContainText("pt");
});

test.describe("com o dispositivo à frente da clínica", () => {
  test.use({ timezoneId: DEVICE_AHEAD });

  test("o mês que ainda corre na clínica não vira mês encerrado", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await page.clock.setFixedTime(LAST_EVENING_OF_AUGUST_AT_CLINIC);
    const calls = trackSummaryCalls(page);
    const periods = () => calls.map((params) => params.get("period"));

    await page.goto(FINANCIAL_URL);
    await expect(monthSelect(page)).toHaveText("setembro");
    await expect(statCard(page, RATE_LABEL)).toContainText("13,7%");
    await expect.soft(summarySection(page).getByText(/^vs\./)).toHaveCount(0);

    await previousMonth(page).click();

    await expect(monthSelect(page)).toHaveText("agosto");
    await expect(statCard(page, RATE_LABEL)).toContainText("13,7%");
    await expect.soft(summarySection(page).getByText(/^vs\./)).toHaveCount(0);
    await expect.soft(statCard(page, GROSS_LABEL)).not.toContainText("%");
    await expect.soft(statCard(page, RATE_LABEL)).not.toContainText("pt");
    expect.soft(periods()).not.toContain("2026-07");
  });
});
