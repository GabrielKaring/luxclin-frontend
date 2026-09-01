import { expect, test, type Locator, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";

const DASHBOARD_URL = "/dashboard";
const REVENUE_DAILY_PATH = "/api/proxy/api/v1/financial/revenue-daily";

const CHART_TITLE = "Faturamento por dia";
const CHART_SUBTITLE = "Atendimentos concluídos ao longo de agosto de 2026.";
const CHART_LOADING = "Carregando o faturamento por dia";
const CHART_FAILED = "Não foi possível carregar o faturamento por dia";

const chartTitle = (page: Page): Locator =>
  page.getByRole("heading", { name: CHART_TITLE, exact: true });

const chartSection = (page: Page): Locator =>
  page.locator("section").filter({ has: chartTitle(page) });

const surface = (page: Page): Locator => chartSection(page).locator(".recharts-surface");

const loadingChart = (page: Page): Locator => page.getByText(CHART_LOADING, { exact: true });

const statCard = (page: Page, label: string): Locator =>
  page.getByText(label, { exact: true }).locator("..");

const upcoming = (page: Page): Locator =>
  page.getByRole("heading", { name: "Próximas 4 horas", exact: true });

test("gestor espera o faturamento do mês no esqueleto e depois vê a série no painel", async ({
  page,
  context,
}) => {
  let release = (): void => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  const periods: string[] = [];
  await page.route(
    (url) => url.pathname === REVENUE_DAILY_PATH,
    async (route) => {
      periods.push(new URL(route.request().url()).searchParams.get("period") ?? "");
      await held;
      await route.continue();
    },
  );

  await seedAuth(context, { role: "admin" });
  await page.goto(DASHBOARD_URL);

  await expect(loadingChart(page)).toBeAttached();
  await expect.soft(chartTitle(page)).toHaveCount(0);
  await expect.soft(statCard(page, "Agendamentos hoje")).toContainText("6");

  release();

  await expect(chartTitle(page)).toBeVisible();
  await expect.soft(page.getByText(CHART_SUBTITLE, { exact: true })).toBeVisible();
  await expect(surface(page)).toBeVisible();
  await expect.soft(loadingChart(page)).toHaveCount(0);
  await expect.soft(page.getByRole("heading", { name: CHART_FAILED })).toHaveCount(0);
  await expect.soft(upcoming(page)).toBeVisible();
  expect.soft(periods).toContain("2026-08");
});

test("recepcionista fica sem a seção de faturamento por dia e com o resto do painel", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "receptionist" });

  await page.goto(DASHBOARD_URL);

  await expect(statCard(page, "Agendamentos hoje")).toContainText("6");
  await expect(upcoming(page)).toBeVisible();
  await expect(chartTitle(page)).toHaveCount(0);
  await expect.soft(page.getByText(CHART_SUBTITLE)).toHaveCount(0);
  await expect.soft(surface(page)).toHaveCount(0);
  await expect.soft(loadingChart(page)).toHaveCount(0);
  await expect.soft(page.getByRole("heading", { name: CHART_FAILED })).toHaveCount(0);
  await expect.soft(statCard(page, "Procedimentos realizados")).toContainText("42");
});
