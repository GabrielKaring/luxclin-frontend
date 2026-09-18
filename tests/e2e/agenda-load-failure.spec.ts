import { expect, test, type Locator, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { apiError } from "./fixtures/proxy-mock";

const STUB_DAY = "2026-08-03";
const STUB_DAY_NOON = new Date(`${STUB_DAY}T12:00:00Z`);
const NEXT_PERIOD = "2026-08-10";

const AGENDA_PATH = "/api/proxy/api/v1/appointments";

const LOAD_FAILED = "Não foi possível carregar a agenda";

const TERMINAL_MESSAGE =
  "Tentar de novo não resolve esse erro. Fale com um administrador se ele continuar.";

const failedHeading = (page: Page): Locator =>
  page.getByRole("heading", { name: LOAD_FAILED, exact: true });

const retryButton = (page: Page): Locator =>
  page.getByRole("button", { name: "Tentar novamente", exact: true });

const gridSlots = (page: Page): Locator =>
  page.getByRole("button", { name: /^Criar agendamento/ });

const existingBlock = (page: Page): Locator =>
  page.getByRole("button", { name: /09:00.*Paciente E2E/ });

const daySubtitle = (page: Page): Locator =>
  page
    .getByRole("heading", { name: "Agenda", exact: true, level: 1 })
    .locator("xpath=following-sibling::p[1]");

const nextDay = (page: Page): Locator => page.getByRole("button", { name: "Próxima semana" });

const previousDay = (page: Page): Locator => page.getByRole("button", { name: "Semana anterior" });

const GRID_WINDOW_DAYS = 7;

function isReviewScan(params: URLSearchParams): boolean {
  const date = params.get("date");
  const to = params.get("to");

  if (!date || !to) return false;

  return (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${date}T00:00:00Z`)) / 86_400_000 > GRID_WINDOW_DAYS;
}

type Failure = { status: number; code: string; retryAfter?: string };

type DayHandler = (date: string, attempt: number) => Failure | null;

async function stubAgendaDay(page: Page, handler: DayHandler): Promise<string[]> {
  const attempts = new Map<string, number>();
  const requested: string[] = [];

  await page.route(
    (url) => url.pathname === AGENDA_PATH,
    async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      if (request.method() !== "GET" || isReviewScan(url.searchParams)) return route.fallback();

      const date = url.searchParams.get("date") ?? "";
      const attempt = (attempts.get(date) ?? 0) + 1;
      attempts.set(date, attempt);
      requested.push(date);

      const failure = handler(date, attempt);
      if (!failure) return route.fallback();

      await route.fulfill({
        status: failure.status,
        contentType: "application/json",
        headers: failure.retryAfter === undefined ? undefined : { "Retry-After": failure.retryAfter },
        body: JSON.stringify(apiError(failure.code, "A leitura da agenda falhou.")),
      });
    },
  );

  return requested;
}

test("excesso de requisições na agenda anuncia a espera e esconde a grade até a nova tentativa", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  await page.clock.setFixedTime(STUB_DAY_NOON);

  let throttled = true;
  await stubAgendaDay(page, () =>
    throttled ? { status: 429, code: "TOO_MANY_REQUESTS", retryAfter: "90" } : null,
  );

  await page.goto("/appointments");

  await expect(failedHeading(page)).toBeVisible();
  await expect
    .soft(
      page.getByText(
        "Muitas requisições em pouco tempo. Aguarde 1 minuto e 30 segundos antes de tentar de novo.",
      ),
    )
    .toBeVisible();
  await expect.soft(page.getByText(TERMINAL_MESSAGE)).toHaveCount(0);
  await expect.soft(gridSlots(page)).toHaveCount(0);
  await expect.soft(existingBlock(page)).toHaveCount(0);
  await expect.soft(retryButton(page)).toBeVisible();
  await expect.soft(daySubtitle(page)).toHaveText("Semana de 03 a 08 de agosto");

  throttled = false;
  await retryButton(page).click();

  await expect(existingBlock(page)).toBeVisible();
  await expect.soft(failedHeading(page)).toHaveCount(0);
  await expect.soft(daySubtitle(page)).toHaveText("Semana de 03 a 08 de agosto · 1 agendamento");
});

test("erro ao revalidar a agenda já carregada mantém a grade na tela", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  await page.clock.install({ time: STUB_DAY_NOON });

  const requested = await stubAgendaDay(page, (date, attempt) =>
    date === STUB_DAY && attempt > 1
      ? { status: 429, code: "TOO_MANY_REQUESTS", retryAfter: "60" }
      : null,
  );

  await page.goto("/appointments");
  await expect(existingBlock(page)).toBeVisible();

  await nextDay(page).click();
  await expect.poll(() => requested.includes(NEXT_PERIOD)).toBe(true);

  await page.clock.runFor(90_000);
  await previousDay(page).click();
  await expect
    .poll(() => requested.filter((date) => date === STUB_DAY).length)
    .toBeGreaterThanOrEqual(2);

  await expect(existingBlock(page)).toBeVisible();
  await expect.soft(gridSlots(page).first()).toBeVisible();
  await expect.soft(failedHeading(page)).toHaveCount(0);
  await expect.soft(page.getByText("Muitas requisições em pouco tempo.")).toHaveCount(0);
});

test("erro que não se resolve tentando de novo explica o beco sem saída e não oferece o botão", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  await page.clock.setFixedTime(STUB_DAY_NOON);

  await stubAgendaDay(page, () => ({ status: 404, code: "NOT_FOUND" }));

  await page.goto("/appointments");

  await expect(failedHeading(page)).toBeVisible();
  await expect.soft(page.getByText(TERMINAL_MESSAGE)).toBeVisible();
  await expect.soft(retryButton(page)).toHaveCount(0);
  await expect.soft(gridSlots(page)).toHaveCount(0);
});
