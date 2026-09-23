import { expect, test, type Locator, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";

const SUNDAY_NOON = new Date("2026-09-13T15:00:00Z");

const SUNDAY = "2026-09-13";

type AgendaCall = { date: string; to: string };

async function serveAgenda(page: Page): Promise<AgendaCall[]> {
  const calls: AgendaCall[] = [];

  await page.route(
    (url) => url.pathname === "/api/proxy/api/v1/appointments",
    async (route) => {
      if (route.request().method() !== "GET") return route.fallback();

      const params = new URL(route.request().url()).searchParams;
      calls.push({ date: params.get("date") ?? "", to: params.get("to") ?? "" });

      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: [] }),
      });
    },
  );

  return calls;
}

const spanInDays = (call: AgendaCall) =>
  call.to === ""
    ? 0
    : (Date.parse(`${call.to}T00:00:00Z`) - Date.parse(`${call.date}T00:00:00Z`)) / 86_400_000;

const gridCalls = (calls: AgendaCall[]) => calls.filter((call) => spanInDays(call) <= 7);

const periodLabel = (page: Page): Locator =>
  page
    .getByRole("heading", { name: "Agenda", exact: true, level: 1 })
    .locator("xpath=following-sibling::p[1]");

const columnHeader = (page: Page, weekday: string): Locator =>
  page.locator("div").filter({ hasText: new RegExp(`^${weekday}\\d{2}$`), visible: true });

const slotAt = (page: Page, day: string, hour: string): Locator =>
  page.getByRole("button", { name: `Criar agendamento em ${day} às ${hour}` });

test.describe("domingo na agenda da semana", () => {
  test("a semana corrente termina no domingo, que é pedido ao backend e destacado como hoje", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.clock.setFixedTime(SUNDAY_NOON);
    const calls = await serveAgenda(page);

    await page.goto("/appointments");

    await expect(periodLabel(page)).toHaveText(
      "Semana de 07 a 13 de setembro · nenhum agendamento",
    );
    await expect.soft(columnHeader(page, "Dom")).toHaveText("Dom13");
    await expect.soft(slotAt(page, SUNDAY, "08:00")).toBeVisible();
    await expect.soft(columnHeader(page, "Dom")).toHaveAttribute("aria-current", "date");
    await expect.soft(columnHeader(page, "Seg")).not.toHaveAttribute("aria-current");
    expect.soft(gridCalls(calls).at(-1), "semana pedida ao backend").toEqual({
      date: "2026-09-07",
      to: SUNDAY,
    });
  });
});
