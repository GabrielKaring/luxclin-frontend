import { expect, test, type Locator, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import {
  CLINIC_BUSINESS_HOURS,
  CLINIC_SETTINGS,
  IDS,
  appointmentWithStatus,
  atClinic,
} from "./stub/fixtures";

const SATURDAY_NOON = new Date("2026-09-12T15:00:00Z");

const SATURDAY = "2026-09-12";
const SUNDAY = "2026-09-13";

const LATE_ON_SUNDAY = appointmentWithStatus(IDS.appointment, "confirmed", {
  starts_at: atClinic(SUNDAY, "19:00"),
  ends_at: atClinic(SUNDAY, "20:00"),
  client: { id: IDS.client, name: "Paciente E2E" },
});

const hoursRange = (first: number, last: number): string[] =>
  Array.from({ length: last - first + 1 }, (_, index) => `${String(first + index).padStart(2, "0")}:00`);

async function serveAgenda(
  page: Page,
  byDate: Record<string, Record<string, unknown>[]>,
): Promise<void> {
  await page.route(
    (url) => url.pathname === "/api/proxy/api/v1/appointments",
    async (route) => {
      if (route.request().method() !== "GET") return route.fallback();

      const date = new URL(route.request().url()).searchParams.get("date") ?? "";

      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: byDate[date] ?? [] }),
      });
    },
  );
}

const hourLabels = (page: Page): Locator =>
  page.locator("xpath=//div[not(*)][not(ancestor::button)]").filter({ hasText: /^\d{2}:00$/, visible: true });

async function openDay(page: Page, date: string): Promise<void> {
  await page.goto(`/appointments?date=${date}`);
  await page.getByRole("button", { name: "Dia", exact: true }).click();
}

test.describe("faixa de horas da grade do dia", () => {
  test.beforeEach(async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await page.clock.setFixedTime(SATURDAY_NOON);
  });

  test("o sábado para no fechamento do próprio dia, sem herdar o dos dias úteis", async ({
    page,
  }) => {
    await serveAgenda(page, {});

    await openDay(page, SATURDAY);

    await expect(hourLabels(page)).toHaveText(hoursRange(8, 12));
  });

  test("o dia fechado mostra a faixa padrão e se estica até o agendamento fora do expediente", async ({
    page,
  }) => {
    await serveAgenda(page, { [SUNDAY]: [] });

    await openDay(page, SUNDAY);

    await expect(hourLabels(page)).toHaveText(hoursRange(8, 18));

    await serveAgenda(page, { [SUNDAY]: [LATE_ON_SUNDAY] });
    await page.reload();
    await page.getByRole("button", { name: "Dia", exact: true }).click();

    await expect(hourLabels(page)).toHaveText(hoursRange(8, 19));
  });

  test("o dia que fecha à meia-noite estica a grade até a última hora do dia", async ({
    page,
  }) => {
    await serveAgenda(page, {});
    await page.route(
      (url) => url.pathname === "/api/proxy/api/v1/clinic/settings",
      async (route) => {
        if (route.request().method() !== "GET") return route.fallback();
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            data: {
              ...CLINIC_SETTINGS,
              business_hours: CLINIC_BUSINESS_HOURS.map((hour) =>
                hour.weekday === 6 ? { ...hour, closing_time: "00:00" } : hour,
              ),
            },
          }),
        });
      },
    );

    await openDay(page, SATURDAY);

    await expect(hourLabels(page)).toHaveText(hoursRange(8, 23));
  });
});
