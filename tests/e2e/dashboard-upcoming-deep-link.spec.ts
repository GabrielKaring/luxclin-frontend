import { expect, test, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { IDS, appointmentWithStatus } from "./stub/fixtures";

const SUNDAY_NOW = new Date("2026-08-30T18:00:00Z");
const MONDAY_NOW = new Date("2026-08-31T18:00:00Z");

const PATIENT = "Ana Domingo";

const SUNDAY_APPOINTMENT = appointmentWithStatus(IDS.appointmentUpcoming, "confirmed", {
  starts_at: "2026-08-30T19:00:00Z",
  ends_at: "2026-08-30T20:00:00Z",
  client: { id: IDS.client, name: PATIENT },
});

type AgendaCall = { date: string; to: string };

const GRID_WINDOW_DAYS = 6;

function spanInDays(call: AgendaCall): number {
  if (!call.to) return 0;

  return (Date.parse(`${call.to}T00:00:00Z`) - Date.parse(`${call.date}T00:00:00Z`)) / 86_400_000;
}

const gridCalls = (calls: AgendaCall[]) =>
  calls.filter((call) => spanInDays(call) <= GRID_WINDOW_DAYS);

async function serveAgenda(page: Page, items: Record<string, unknown>[]): Promise<AgendaCall[]> {
  const calls: AgendaCall[] = [];

  await page.route(
    (url) => url.pathname === "/api/proxy/api/v1/appointments",
    async (route) => {
      const request = route.request();
      if (request.method() !== "GET") return route.fallback();

      const params = new URL(request.url()).searchParams;
      calls.push({ date: params.get("date") ?? "", to: params.get("to") ?? "" });

      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: items }),
      });
    },
  );

  return calls;
}

const periodLabel = (page: Page) =>
  page
    .getByRole("heading", { name: "Agenda", exact: true, level: 1 })
    .locator("xpath=following-sibling::p[1]");

const panel = (page: Page) =>
  page.getByRole("dialog").filter({ has: page.getByRole("heading", { name: PATIENT }) });

test.describe("atalho do painel para o agendamento na agenda", () => {
  test("o card das próximas horas abre a agenda no dia do agendamento com o painel dele, e fechar o painel tira o atalho da URL", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.clock.setFixedTime(SUNDAY_NOW);
    const calls = await serveAgenda(page, [SUNDAY_APPOINTMENT]);

    await page.goto("/dashboard");
    const card = page.getByRole("link", { name: new RegExp(PATIENT) });
    await expect(card).toBeVisible();
    const beforeClick = calls.length;
    await card.click();

    await expect(page).toHaveURL(
      `/appointments?date=2026-08-30&appointment=${IDS.appointmentUpcoming}`,
    );
    await expect(panel(page)).toBeVisible();
    await expect.soft(panel(page)).toContainText("15:00 – 16:00");
    await expect.soft(panel(page)).toContainText("Limpeza de Pele");

    await page.keyboard.press("Escape");

    await expect(panel(page)).toBeHidden();
    await expect(page).toHaveURL("/appointments?date=2026-08-30");
    await expect.soft(periodLabel(page)).toHaveText("Domingo, 30 de agosto · 1 agendamento");
    expect
      .soft([
        ...new Set(gridCalls(calls.slice(beforeClick)).map((call) => `${call.date}|${call.to}`)),
      ])
      .toEqual(["2026-08-30|"]);

    await page.reload();

    await expect(page.getByRole("heading", { name: "Agenda", exact: true, level: 1 })).toBeVisible();
    await expect(panel(page)).toHaveCount(0);
  });

  test("atalho para um agendamento fora da carga avisa, some da URL e deixa a agenda utilizável", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.clock.setFixedTime(SUNDAY_NOW);
    await serveAgenda(page, [SUNDAY_APPOINTMENT]);

    await page.goto(`/appointments?date=2026-08-30&appointment=${IDS.appointmentUnknown}`);

    await expect(page.locator("[data-sonner-toast]")).toContainText(
      "O agendamento do link não está entre os carregados. Ele pode ter sido remarcado ou cancelado.",
    );
    await expect(page).toHaveURL("/appointments?date=2026-08-30");
    await expect.soft(page.getByRole("dialog")).toHaveCount(0);

    await page.getByRole("button", { name: new RegExp(`15:00.*${PATIENT}`) }).click();

    await expect(panel(page)).toBeVisible();
  });

  test("data inválida na URL cai na semana de hoje sem quebrar a agenda", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.clock.setFixedTime(MONDAY_NOW);
    const calls = await serveAgenda(page, []);

    await page.goto("/appointments?date=31%2F08%2F2026");

    await expect(periodLabel(page)).toHaveText(
      "Semana de 31 de agosto a 06 de setembro · nenhum agendamento",
    );
    expect.soft(gridCalls(calls).at(-1), "semana pedida ao backend").toEqual({
      date: "2026-08-31",
      to: "2026-09-06",
    });
    await expect
      .soft(page.getByText("Não foi possível carregar a agenda"))
      .toHaveCount(0);
    await expect.soft(page.getByRole("dialog")).toHaveCount(0);
  });
});
