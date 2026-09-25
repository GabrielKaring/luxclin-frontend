import { expect, test, type Locator, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { apiError } from "./fixtures/proxy-mock";
import { ACTIVITY_NOW, IDS } from "./stub/fixtures";

const ACTIVITY_PATH = "/api/proxy/api/v1/dashboard/activity";

const DEVICE_AHEAD = "Asia/Tokyo";

const LOAD_FAILED = "Não foi possível carregar a atividade.";

const activitySection = (page: Page): Locator =>
  page.locator("section").filter({
    has: page.getByRole("heading", { name: "Atividade recente" }),
  });

const statCard = (page: Page, label: string): Locator =>
  page.getByText(label, { exact: true }).locator("..");

const EXPECTED_LINES = [
  "Ana Lima confirmou Maria Silva · 31/08/2026",
  "Maria Silva reagendou Maria Silva · 31/08/2026",
  "Ana Lima fez o check-in de Maria Silva · 31/08/2026",
  "Ana Lima concluiu o atendimento de paciente sem nome · 30/08/2026",
  "Dra. E2E cancelou Joana Prado · 02/09/2026",
  "Ana Lima registrou falta de Beatriz Almeida · 29/08/2026",
  "Sistema agendou Paciente E2E · 03/08/2026",
  "Sistema agendou Joana Prado · 02/09/2026",
  "Sistema agendou Beatriz Almeida · 29/08/2026",
  "Sistema agendou paciente sem nome · 30/08/2026",
];

function gate(): [Promise<void>, () => void] {
  let release = () => {};
  const waiting = new Promise<void>((resolve) => {
    release = resolve;
  });

  return [waiting, release];
}

test.describe("atividade recente no painel da clínica", () => {
  test("lista os 10 eventos mais recentes com quem fez, a ação, o paciente, a data do atendimento e há quanto tempo", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.clock.setFixedTime(new Date(ACTIVITY_NOW));

    await page.goto("/dashboard");

    const rows = activitySection(page).getByRole("listitem");
    await expect(rows).toHaveCount(EXPECTED_LINES.length);
    await expect.soft(rows).toContainText(EXPECTED_LINES);
    await expect.soft(rows.first()).toContainText("Limpeza de pele");
    await expect.soft(rows.first()).toContainText("há 12 min");
    await expect.soft(rows.nth(2)).toContainText("Procedimento sem nome");
    await expect.soft(activitySection(page)).not.toContainText("null");
  });

  test("a recepção também vê a atividade recente", async ({ page, context }) => {
    await seedAuth(context, { role: "receptionist" });
    await page.clock.setFixedTime(new Date(ACTIVITY_NOW));

    await page.goto("/dashboard");

    await expect(activitySection(page).getByRole("listitem").first()).toContainText(
      EXPECTED_LINES[0],
    );
  });

  test("mostra o esqueleto enquanto a atividade carrega e a lista quando ela chega", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const [activityGate, releaseActivity] = gate();
    await page.route(
      (url) => url.pathname === ACTIVITY_PATH,
      async (route) => {
        await activityGate;
        await route.continue();
      },
    );

    await page.goto("/dashboard");

    const section = activitySection(page);
    await expect(section.getByRole("status")).toContainText("Carregando atividade");
    await expect.soft(section.getByRole("listitem")).toHaveCount(0);

    releaseActivity();

    await expect(section.getByRole("listitem")).toHaveCount(EXPECTED_LINES.length);
    await expect.soft(section.getByRole("status")).toHaveCount(0);
  });

  test("sem movimentação recente mostra o estado vazio e o resto do painel segue de pé", async ({
    page,
    context,
  }) => {
    await seedAuth(context, {
      role: "admin",
      fault: "dashboard-activity-empty",
    });

    await page.goto("/dashboard");

    const section = activitySection(page);
    await expect(
      section.getByText("Nenhuma movimentação na agenda nos últimos 7 dias."),
    ).toBeVisible();
    await expect.soft(section.getByRole("listitem")).toHaveCount(0);
    await expect.soft(statCard(page, "Agendamentos hoje")).toContainText("6");
  });

  test("falha ao carregar a atividade fica contida no bloco, com nova tentativa, e o painel segue de pé", async ({
    page,
    context,
  }) => {
    await seedAuth(context, {
      role: "admin",
      fault: "dashboard-activity-unavailable",
    });

    await page.goto("/dashboard");

    const section = activitySection(page);
    await expect(section.getByText(LOAD_FAILED)).toBeVisible();
    await expect.soft(section.getByRole("button", { name: "Tentar novamente" })).toBeVisible();
    await expect.soft(statCard(page, "Agendamentos hoje")).toContainText("6");
    await expect.soft(statCard(page, "Faturamento mensal")).toContainText("R$ 4.200,00");
    await expect
      .soft(
        page.getByRole("heading", {
          name: "Não foi possível carregar os indicadores da clínica",
        }),
      )
      .toHaveCount(0);
  });

  test("tentar novamente depois da falha carrega a lista", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    let failing = true;
    await page.route(
      (url) => url.pathname === ACTIVITY_PATH,
      async (route) => {
        if (!failing) return route.continue();

        await route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify(apiError("SERVER_ERROR", "Falha ao carregar a atividade recente.")),
        });
      },
    );

    await page.goto("/dashboard");

    const section = activitySection(page);
    await expect(section.getByText(LOAD_FAILED)).toBeVisible();

    failing = false;
    await section.getByRole("button", { name: "Tentar novamente" }).click();

    await expect(section.getByRole("listitem")).toHaveCount(EXPECTED_LINES.length);
    await expect.soft(section.getByText(LOAD_FAILED)).toHaveCount(0);
  });
});

test.describe("atividade recente com o dispositivo à frente da clínica", () => {
  test.use({ timezoneId: DEVICE_AHEAD });

  test("a data do atendimento e o atalho para a agenda usam o dia da clínica", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.clock.setFixedTime(new Date(ACTIVITY_NOW));

    await page.goto("/dashboard");

    const first = activitySection(page).getByRole("link").first();
    await expect(first).toContainText(EXPECTED_LINES[0]);

    await first.click();

    await expect(page).toHaveURL(
      `/appointments?date=2026-08-31&appointment=${IDS.appointmentUpcoming}`,
    );
  });
});
