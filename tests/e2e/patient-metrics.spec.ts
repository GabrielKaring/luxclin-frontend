import { expect, test, type Locator, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { IDS } from "./stub/fixtures";

const RECORDS_URL = `/patients/${IDS.client}/records`;
const APPOINTMENTS_PATH = `/api/proxy/api/v1/clients/${IDS.client}/appointments`;

const metricValue = (page: Page, label: string): Locator =>
  page.getByText(label, { exact: true }).locator("xpath=following-sibling::dd");

test("a faixa do prontuário conta as sessões concluídas e data a mais recente delas", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  await page.goto(RECORDS_URL);

  await expect(page.getByRole("heading", { level: 1, name: "Paciente E2E" })).toBeVisible();
  await expect(metricValue(page, "Sessões totais")).toHaveText("2");
  await expect.soft(metricValue(page, "Última visita")).toHaveText("15/08/2026");
});

test("paciente sem sessão concluída mostra zero e nenhuma visita registrada", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  await page.route(
    (url) =>
      url.pathname === APPOINTMENTS_PATH && url.searchParams.get("status") === "completed",
    async (route) => {
      if (route.request().method() !== "GET") return route.fallback();
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: [],
          meta: { current_page: 1, last_page: 1, per_page: 15, total: 0 },
        }),
      });
    },
  );

  await page.goto(RECORDS_URL);

  await expect(metricValue(page, "Sessões totais")).toHaveText("0");
  await expect.soft(metricValue(page, "Última visita")).toHaveText("Nenhuma ainda");
});
