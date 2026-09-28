import { expect, test, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { REVIEW_TODAY } from "./stub/fixtures";

const ONLY_LATER_REVIEW_LEFT = "2026-09-10";

const goToAgenda = (page: Page) => page.getByRole("button", { name: "Ir para a agenda" });

const statCard = (page: Page, label: string) =>
  page.getByText(label, { exact: true }).locator("..");

test.describe("aviso de agendamentos em revisão no painel da clínica", () => {
  test("conta os agendamentos em revisão das próximas semanas e leva à agenda na data do primeiro", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin", fault: "appointments-in-review" });
    await page.clock.setFixedTime(new Date(`${REVIEW_TODAY}T12:00:00Z`));

    await page.goto("/dashboard");

    await expect(page.getByText("2 agendamentos precisam de revisão", { exact: true })).toBeVisible();

    await goToAgenda(page).click();

    await expect(page).toHaveURL(/\/appointments\?date=2026-09-09$/);
    await expect(page.getByRole("heading", { name: "Agenda", exact: true, level: 1 })).toBeVisible();
  });

  test("a recepção vê o aviso no singular quando só um agendamento está em revisão", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "receptionist", fault: "appointments-in-review" });
    await page.clock.setFixedTime(new Date(`${ONLY_LATER_REVIEW_LEFT}T12:00:00Z`));

    await page.goto("/dashboard");

    await expect(page.getByText("1 agendamento precisa de revisão", { exact: true })).toBeVisible();

    await goToAgenda(page).click();

    await expect(page).toHaveURL(/\/appointments\?date=2026-09-21$/);
  });

  test("sem agendamento em revisão o painel fica de pé e não mostra o aviso", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.clock.setFixedTime(new Date(`${REVIEW_TODAY}T12:00:00Z`));
    const reviewScan = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === "/api/proxy/api/v1/appointments" &&
        new URL(response.url()).searchParams.get("to") === "2026-10-05",
    );

    await page.goto("/dashboard");
    await reviewScan;

    await expect(statCard(page, "Agendamentos hoje")).toContainText("6");
    await expect(page.getByRole("heading", { name: "Próximas 4 horas" })).toBeVisible();
    await expect.soft(page.getByText(/precisa(m)? de revisão/)).toHaveCount(0);
    await expect.soft(goToAgenda(page)).toHaveCount(0);
  });
});
