import { expect, test, type Locator, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { APPOINTMENTS, atClinic } from "./stub/fixtures";

const NOW = new Date("2026-09-07T12:00:00Z");

type AgendaCall = { date: string; to: string | null };

function appointmentAt(index: number, day: string, hour: number) {
  const time = (value: number) => `${String(value).padStart(2, "0")}:00`;

  return {
    ...APPOINTMENTS[0],
    id: `month-${index}`,
    starts_at: atClinic(day, time(hour)),
    ends_at: atClinic(day, time(hour + 1)),
    client: { id: APPOINTMENTS[0].client_id, name: `Paciente ${index}` },
  };
}

const MONTH_APPOINTMENTS = [
  appointmentAt(1, "2026-09-15", 9),
  appointmentAt(2, "2026-09-15", 10),
  appointmentAt(3, "2026-09-15", 11),
  appointmentAt(4, "2026-09-15", 14),
  appointmentAt(5, "2026-09-16", 9),
];

async function serveAgenda(page: Page): Promise<AgendaCall[]> {
  const calls: AgendaCall[] = [];

  await page.route(
    (url) => url.pathname === "/api/proxy/api/v1/appointments",
    async (route) => {
      if (route.request().method() !== "GET") return route.fallback();

      const params = new URL(route.request().url()).searchParams;
      const date = params.get("date") ?? "";
      const to = params.get("to");
      calls.push({ date, to });

      const last = to ?? date;
      const data = MONTH_APPOINTMENTS.filter((item) => {
        const day = item.starts_at.slice(0, 10);
        return day >= date && day <= last;
      });

      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data }),
      });
    },
  );

  return calls;
}

const periodLabel = (page: Page): Locator =>
  page
    .getByRole("heading", { name: "Agenda", exact: true, level: 1 })
    .locator("xpath=following-sibling::p[1]");

const dayCell = (page: Page, label: string): Locator =>
  page.getByRole("button", { name: `Ver o dia ${label}`, exact: true }).locator("..");

test.describe("agenda — visão do mês", () => {
  test("o mês pede a grade inteira, resume o dia cheio, abre o dia clicado e avança para o próximo mês", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.clock.setFixedTime(NOW);
    const calls = await serveAgenda(page);
    await page.goto("/appointments");
    await expect(periodLabel(page)).toContainText(" · ");

    await page.getByRole("button", { name: "Mês", exact: true }).click();

    await expect(periodLabel(page)).toHaveText("Setembro de 2026 · 5 agendamentos");
    expect.soft(calls).toContainEqual({ date: "2026-08-31", to: "2026-10-04" });

    const busyDay = dayCell(page, "Terça-feira, 15 de setembro");
    await expect(busyDay.getByRole("button", { name: /Paciente/ })).toHaveText([
      /09:00\s*Paciente 1/,
      /10:00\s*Paciente 2/,
      /11:00\s*Paciente 3/,
    ]);
    await expect.soft(busyDay.getByRole("button", { name: "+1 agendamento", exact: true })).toBeVisible();
    await expect
      .soft(dayCell(page, "Quarta-feira, 16 de setembro").getByRole("button", { name: /Paciente 5/ }))
      .toBeVisible();

    await page.getByRole("button", { name: "Ver o dia Terça-feira, 15 de setembro", exact: true }).click();

    await expect(page.getByRole("button", { name: "Dia", exact: true })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(periodLabel(page)).toHaveText("Terça-feira, 15 de setembro · 4 agendamentos");
    expect.soft(calls.at(-1)).toEqual({ date: "2026-09-15", to: null });

    await page.getByRole("button", { name: "Mês", exact: true }).click();
    await page.getByRole("button", { name: "Próximo mês", exact: true }).click();

    await expect(periodLabel(page)).toHaveText("Outubro de 2026 · nenhum agendamento");
    expect(calls.at(-1)).toEqual({ date: "2026-09-28", to: "2026-11-01" });
  });
});
