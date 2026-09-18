import { expect, test, type Locator, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { APPOINTMENTS } from "./stub/fixtures";

const STUB_DAY_NOON = new Date("2026-08-03T12:00:00Z");
const PANEL_DAY_AFTERNOON = new Date("2026-08-31T18:00:00Z");

const AGENDA_PATH = "/api/proxy/api/v1/appointments";
const SUMMARY_PATH = "/api/proxy/api/v1/financial/summary";

const GRID_WINDOW_DAYS = 7;

function reviewScan(params: URLSearchParams): boolean {
  const date = params.get("date");
  const to = params.get("to");

  if (!date || !to) return false;

  return (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${date}T00:00:00Z`)) / 86_400_000 > GRID_WINDOW_DAYS;
}

function trackReads(page: Page): () => Record<string, number> {
  const counts: Record<string, number> = { [AGENDA_PATH]: 0, [SUMMARY_PATH]: 0 };

  page.on("request", (request) => {
    if (request.method() !== "GET") return;
    const { pathname, searchParams } = new URL(request.url());
    if (pathname === AGENDA_PATH && reviewScan(searchParams)) return;
    if (pathname in counts) counts[pathname] += 1;
  });

  return () => ({ ...counts });
}

const GROSS = "R$ 4.200,00";

const agendaBlock = (page: Page) => page.getByRole("button", { name: /09:00.*Paciente E2E/ });

const statCard = (page: Page, label: string): Locator =>
  page.getByText(label, { exact: true }).locator("..");

async function openAgenda(page: Page, block: Locator) {
  await page.getByRole("link", { name: "Agenda", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Agenda" })).toBeVisible();
  await expect(block).toBeVisible();
}

async function openFinancial(page: Page) {
  await page.getByRole("link", { name: "Comissões" }).click();
  await expect(page.getByRole("heading", { name: "Resumo da clínica", exact: true })).toBeVisible();
  await expect(statCard(page, "Faturamento bruto")).toContainText(GROSS);
}

test("voltar para a agenda e para o financeiro sem recarregar reaproveita a leitura recente", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  await page.clock.setFixedTime(STUB_DAY_NOON);
  const reads = trackReads(page);

  await page.goto("/appointments");
  await expect(agendaBlock(page)).toBeVisible();
  await expect.poll(() => reads()[AGENDA_PATH]).toBe(1);

  await openFinancial(page);
  await expect.poll(() => reads()[SUMMARY_PATH]).toBe(1);

  await openAgenda(page, agendaBlock(page));
  await openFinancial(page);
  await openAgenda(page, agendaBlock(page));

  expect.soft(reads()[AGENDA_PATH]).toBe(1);
  expect(reads()[SUMMARY_PATH]).toBe(1);
});

const panelUpcoming = (page: Page) =>
  page.locator("section").filter({
    has: page.getByRole("heading", { name: "Próximas 4 horas" }),
  });

const agendaDayBlock = (page: Page) =>
  page.getByRole("button", { name: /16:00.*Paciente E2E/ });

async function stubPanelDayAgenda(page: Page): Promise<void> {
  await page.route(
    (url) =>
      url.pathname === "/api/proxy/api/v1/appointments" && !reviewScan(url.searchParams),
    async (route) => {
      if (route.request().method() !== "GET") return route.fallback();

      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: [
            {
              ...APPOINTMENTS[0],
              starts_at: "2026-08-31T16:00:00-04:00",
              ends_at: "2026-08-31T17:00:00-04:00",
            },
          ],
        }),
      });
    },
  );
}

function trackAgendaQueries(page: Page): () => string[] {
  const queries: string[] = [];

  page.on("request", (request) => {
    if (request.method() !== "GET") return;
    const { pathname, searchParams } = new URL(request.url());
    if (pathname !== AGENDA_PATH || reviewScan(searchParams)) return;
    queries.push(searchParams.toString());
  });

  return () => [...queries];
}

test("sair do painel para a agenda e para o financeiro reaproveita as leituras do painel", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  await page.clock.install({ time: PANEL_DAY_AFTERNOON });
  await stubPanelDayAgenda(page);
  const reads = trackReads(page);
  const agendaQueries = trackAgendaQueries(page);

  await page.goto("/dashboard");
  await expect(panelUpcoming(page)).toContainText("Paciente E2E");
  await expect(statCard(page, "Faturamento mensal")).toContainText(GROSS);
  await expect.poll(() => agendaQueries()).toEqual(["date=2026-08-31"]);
  await expect.poll(() => reads()[SUMMARY_PATH]).toBe(1);

  await page.clock.fastForward(30_000);

  await openAgenda(page, agendaDayBlock(page));
  await openFinancial(page);
  await openAgenda(page, agendaDayBlock(page));

  expect.soft(agendaQueries()).toEqual(["date=2026-08-31", "date=2026-08-31&to=2026-09-05"]);
  expect(reads()[SUMMARY_PATH]).toBe(1);
});
