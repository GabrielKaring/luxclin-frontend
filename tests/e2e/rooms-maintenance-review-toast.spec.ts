import { expect, test, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { REVIEW_TODAY } from "./stub/fixtures";

async function scheduleRoomMaintenance(page: Page, startsAt: string, endsAt: string) {
  await page.goto("/rooms");
  await page.getByRole("button", { name: "Agendar manutenção" }).click();
  const drawer = page.getByRole("dialog");
  await drawer.getByLabel("Sala *").selectOption({ label: "Sala 1" });
  await drawer.getByLabel("Início *").fill(startsAt);
  await drawer.getByLabel("Fim *").fill(endsAt);
  await drawer.getByRole("button", { name: "Agendar manutenção" }).click();
}

const seeInAgenda = (page: Page) => page.getByRole("button", { name: "Ver na agenda" });

test.describe("aviso de revisão ao agendar manutenção de sala", () => {
  test.beforeEach(async ({ page, context }) => {
    await seedAuth(context, { role: "admin", fault: "appointments-in-review" });
    await page.clock.setFixedTime(new Date(`${REVIEW_TODAY}T12:00:00Z`));
  });

  const flagged = [
    {
      case: "dois agendamentos na manhã da parada",
      startsAt: "2026-09-09T08:00",
      endsAt: "2026-09-09T12:00",
      message: "Manutenção agendada. 2 agendamentos foram marcados para revisão.",
      agendaDate: "2026-09-09",
    },
    {
      case: "um agendamento numa parada que começa à noite no fuso da clínica",
      startsAt: "2026-09-09T21:00",
      endsAt: "2026-09-21T15:00",
      message: "Manutenção agendada. 1 agendamento foi marcado para revisão.",
      agendaDate: "2026-09-09",
    },
  ];

  for (const scenario of flagged) {
    test(`o aviso conta os marcados e abre a agenda no dia de início: ${scenario.case}`, async ({
      page,
    }) => {
      await scheduleRoomMaintenance(page, scenario.startsAt, scenario.endsAt);

      await expect(page.getByText(scenario.message, { exact: true })).toBeVisible();

      await seeInAgenda(page).click();

      await expect(page).toHaveURL(new RegExp(`/appointments\\?date=${scenario.agendaDate}$`));
    });
  }

  test("parada sem agendamento em conflito avisa só que a manutenção foi agendada", async ({
    page,
  }) => {
    await scheduleRoomMaintenance(page, "2030-06-01T10:00", "2030-06-01T12:00");

    const toast = page
      .getByRole("region", { name: /Notifications/ })
      .getByRole("listitem")
      .filter({ hasText: "Manutenção agendada." });
    await expect(toast).toHaveText("Manutenção agendada.");
  });

  test("resposta sem a contagem de marcados avisa só que a manutenção foi agendada, sem abrir a agenda", async ({
    page,
  }) => {
    await page.route("**/api/proxy/api/v1/maintenance-windows", async (route) => {
      if (route.request().method() !== "POST") return route.fallback();

      const response = await route.fetch();
      const { data } = await response.json();
      delete data.flagged_for_review;

      return route.fulfill({ response, json: { data } });
    });

    await scheduleRoomMaintenance(page, "2026-09-09T08:00", "2026-09-09T12:00");

    const toast = page
      .getByRole("region", { name: /Notifications/ })
      .getByRole("listitem")
      .filter({ hasText: "Manutenção agendada." });
    await expect(toast).toHaveText("Manutenção agendada.");
    await expect.soft(seeInAgenda(page)).toHaveCount(0);
  });
});
