import { expect, test, type Locator, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { IDS, appointmentWithStatus } from "./stub/fixtures";

const NOW = new Date("2026-08-03T15:00:00Z");

const STARTS_AT = "2026-08-03T13:00:00Z";
const ENDS_AT = "2026-08-03T14:00:00Z";
const AGENDA_URL = "/appointments?date=2026-08-03";

const CLINIC_HOUR = "09:00";
const DEVICE_HOUR = "10:00";

const PATIENT = "Paciente E2E";

const APPOINTMENT = appointmentWithStatus(IDS.appointment, "confirmed", {
  starts_at: STARTS_AT,
  ends_at: ENDS_AT,
  client: { id: IDS.client, name: PATIENT },
});

const MOBILE = { width: 390, height: 844 };

async function serveAgenda(page: Page): Promise<void> {
  await page.route(
    (url) => url.pathname === "/api/proxy/api/v1/appointments",
    async (route) => {
      if (route.request().method() !== "GET") return route.fallback();
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: [APPOINTMENT] }),
      });
    },
  );
}

const rowCell = (page: Page, hour: string): Locator =>
  page
    .locator("xpath=//div[not(*)][not(ancestor::button)]")
    .filter({ hasText: new RegExp(`^${hour}$`), visible: true })
    .locator("xpath=following-sibling::*[1]");

const mobileCard = (page: Page): Locator =>
  page.getByRole("button", { name: new RegExp(`${PATIENT}`) }).filter({ visible: true });

test.describe("horário do agendamento na agenda da clínica", () => {
  test("o agendamento ocupa a linha e mostra a hora do relógio da clínica, na grade e na lista estreita", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.clock.setFixedTime(NOW);
    await serveAgenda(page);

    await page.goto(AGENDA_URL);
    await page.getByRole("button", { name: "Dia", exact: true }).click();

    await expect(rowCell(page, CLINIC_HOUR)).toContainText(PATIENT);
    await expect.soft(rowCell(page, CLINIC_HOUR)).toContainText(CLINIC_HOUR);
    await expect
      .soft(rowCell(page, DEVICE_HOUR))
      .toHaveAttribute("aria-label", "Criar agendamento neste horário");

    await page.setViewportSize(MOBILE);

    await expect(mobileCard(page)).toContainText(CLINIC_HOUR);
    await expect.soft(mobileCard(page)).not.toContainText(DEVICE_HOUR);
  });

  test("sem fuso utilizável da clínica, a agenda volta ao relógio do aparelho", async ({
    page,
    context,
  }) => {
    await page.clock.setFixedTime(NOW);
    await serveAgenda(page);

    for (const fault of ["clinic-timezone-null", "clinic-timezone-unknown"] as const) {
      await seedAuth(context, { role: "admin", fault });

      await page.goto(AGENDA_URL);
      await page.getByRole("button", { name: "Dia", exact: true }).click();

      await expect(rowCell(page, DEVICE_HOUR), fault).toContainText(PATIENT);
      await expect.soft(rowCell(page, DEVICE_HOUR), fault).toContainText(DEVICE_HOUR);
      await expect
        .soft(rowCell(page, CLINIC_HOUR), fault)
        .toHaveAttribute("aria-label", "Criar agendamento neste horário");
    }
  });
});
