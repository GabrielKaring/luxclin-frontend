import { expect, test, type Locator, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { PROFESSIONAL_IN_REVIEW, REVIEW_REASONS, REVIEW_TODAY } from "./stub/fixtures";

const NOW = new Date(`${REVIEW_TODAY}T12:00:00Z`);

type AgendaCall = { date: string | null; to: string | null; professionalId: string | null };

function trackAgendaCalls(page: Page): AgendaCall[] {
  const calls: AgendaCall[] = [];

  page.on("request", (request) => {
    const url = new URL(request.url());
    if (request.method() !== "GET" || url.pathname !== "/api/proxy/api/v1/appointments") return;
    calls.push({
      date: url.searchParams.get("date"),
      to: url.searchParams.get("to"),
      professionalId: url.searchParams.get("professional_id"),
    });
  });

  return calls;
}

const GRID_WINDOW_DAYS = 7;

const spanInDays = (call: AgendaCall) =>
  call.to === null
    ? 0
    : (Date.parse(`${call.to}T00:00:00Z`) - Date.parse(`${call.date}T00:00:00Z`)) / 86_400_000;

const scanCalls = (calls: AgendaCall[]) => calls.filter((call) => spanInDays(call) > GRID_WINDOW_DAYS);
const dayCalls = (calls: AgendaCall[]) => calls.filter((call) => spanInDays(call) <= GRID_WINDOW_DAYS);

const banner = (page: Page) => page.locator("div[class*='bg-warning-bg']");

const goToDate = (page: Page) => page.getByRole("button", { name: "Ir para a data" });

const dateLabel = (page: Page) =>
  page
    .getByRole("heading", { name: "Agenda", exact: true, level: 1 })
    .locator("xpath=following-sibling::p[1]");

const atTime = (page: Page, time: string) =>
  page.getByRole("button", { name: new RegExp(`^${time}`) });

const markerIn = (appointment: Locator) => appointment.locator("[class*='bg-warning-bg']");

const drawer = (page: Page, patient: string) =>
  page.getByRole("dialog").filter({ has: page.getByRole("heading", { name: patient, exact: true }) });

test.describe("aviso de agendamentos em revisão na agenda", () => {
  test.beforeEach(async ({ page, context }) => {
    await seedAuth(context, { role: "admin", fault: "appointments-in-review" });
    await page.clock.setFixedTime(NOW);
  });

  test("o aviso conta as devoluções das próximas semanas e leva à primeira data", async ({
    page,
  }) => {
    const calls = trackAgendaCalls(page);
    await page.goto("/appointments");

    await expect(banner(page)).toBeVisible();
    await expect
      .soft(banner(page))
      .toContainText("Agendamentos precisam de revisão");

    // Duas devoluções em aberto na janela: as em situação terminal, a de 01/09 e
    // a de 20/10 ficam de fora, e nenhuma delas é 09/09.
    await expect
      .soft(banner(page))
      .toContainText("2 agendamentos estão em revisão. O primeiro é em 09/09.");

    // A varredura cobre as próximas quatro semanas a partir de hoje; o dia
    // exibido é pedido separadamente.
    expect.soft(scanCalls(calls)).toEqual([
      { date: "2026-09-07", to: "2026-10-05", professionalId: null },
    ]);
    expect.soft(dayCalls(calls).at(-1)).toEqual({
      date: "2026-09-07",
      to: "2026-09-13",
      professionalId: null,
    });

    await goToDate(page).click();

    // A agenda passa a mostrar 09/09 e pede aquele dia ao backend.
    await expect(dateLabel(page)).toHaveText("Semana de 07 a 13 de setembro · 4 agendamentos");
    await expect(atTime(page, "09:00")).toBeVisible();
    expect.soft(dayCalls(calls).at(-1)).toEqual({
      date: "2026-09-07",
      to: "2026-09-13",
      professionalId: null,
    });

    // O agendamento da data se distingue do vizinho que não foi devolvido.
    const returned = atTime(page, "09:00");
    const untouched = atTime(page, "10:00");
    await expect.soft(returned).toHaveAccessibleName(/Ana Revisada/);
    await expect.soft(returned).toHaveAccessibleName(/Em revisão/);
    await expect.soft(markerIn(returned)).toBeVisible();
    await expect.soft(untouched).toHaveAccessibleName(/Elisa Aguardando/);
    await expect.soft(markerIn(untouched)).toHaveCount(0);
  });

  test("com um profissional selecionado, a conta e a data descrevem só ele", async ({ page }) => {
    const calls = trackAgendaCalls(page);
    await page.goto("/appointments");

    await expect(banner(page)).toContainText("2 agendamentos");

    await page.getByRole("combobox").first().click();
    await page.getByRole("option", { name: PROFESSIONAL_IN_REVIEW.name }).click();

    // Só a devolução de 21/09 é dele: texto no singular, com a data dela.
    await expect(banner(page)).toContainText("1 agendamento está em revisão, em 21/09.");
    await expect.soft(banner(page)).not.toContainText("09/09");

    expect.soft(scanCalls(calls).at(-1)).toEqual({
      date: "2026-09-07",
      to: "2026-10-05",
      professionalId: PROFESSIONAL_IN_REVIEW.id,
    });

    await goToDate(page).click();

    await expect(dateLabel(page)).toContainText("Semana de 21 a 27 de setembro");
    const returned = atTime(page, "14:00");
    await expect(returned).toBeVisible();
    await expect.soft(returned).toHaveAccessibleName(/Bento Revisado/);
    await expect.soft(markerIn(returned)).toBeVisible();
    expect.soft(dayCalls(calls).at(-1)).toEqual({
      date: "2026-09-21",
      to: "2026-09-27",
      professionalId: PROFESSIONAL_IN_REVIEW.id,
    });
  });

  test("devolução em situação terminal sai da conta e da grade, mas continua no detalhe", async ({
    page,
  }) => {
    await page.goto("/appointments");

    // A cancelada é de 08/09, anterior à primeira em aberto: se contasse, seria
    // ela a data do aviso.
    await expect(banner(page)).toContainText("2 agendamentos estão em revisão. O primeiro é em 09/09.");

    await expect(dateLabel(page)).toContainText("Semana de 07 a 13 de setembro");

    const cancelled = atTime(page, "08:00");
    await expect(cancelled).toBeVisible();
    await expect.soft(cancelled).toHaveAccessibleName(/Carla Cancelada/);
    await expect.soft(cancelled).not.toHaveAccessibleName(/Em revisão/);
    await expect.soft(markerIn(cancelled)).toHaveCount(0);

    await cancelled.click();
    const cancelledDetails = drawer(page, "Carla Cancelada");
    await expect(cancelledDetails).toBeVisible();
    await expect.soft(cancelledDetails.getByText("Cancelado")).toBeVisible();
    await expect.soft(cancelledDetails.getByText("Motivo da revisão")).toBeVisible();
    await expect
      .soft(cancelledDetails.getByText(REVIEW_REASONS.cancelled, { exact: true }))
      .toBeVisible();

    await page.keyboard.press("Escape");
    await expect(cancelledDetails).toBeHidden();

    await expect(dateLabel(page)).toContainText("Semana de 07 a 13 de setembro");

    const completed = atTime(page, "11:00");
    await expect(completed).toBeVisible();
    await expect.soft(completed).toHaveAccessibleName(/Davi Atendido/);
    await expect.soft(completed).not.toHaveAccessibleName(/Em revisão/);
    await expect.soft(markerIn(completed)).toHaveCount(0);

    await completed.click();
    const completedDetails = drawer(page, "Davi Atendido");
    await expect(completedDetails).toBeVisible();
    await expect.soft(completedDetails.getByText("Concluído", { exact: true })).toBeVisible();
    await expect.soft(completedDetails.getByText("Motivo da revisão")).toBeVisible();
    await expect
      .soft(completedDetails.getByText(REVIEW_REASONS.completed, { exact: true }))
      .toBeVisible();

    // Passar pelos dois dias não mexeu na conta do aviso.
    await page.keyboard.press("Escape");
    await expect(banner(page).first()).toContainText(
      "2 agendamentos estão em revisão. O primeiro é em 09/09.",
    );
  });
});

test.describe("agenda sem nenhuma devolução em revisão", () => {
  test("não mostra aviso nem espaço reservado, e a legenda segue explicando a marca", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.clock.setFixedTime(new Date("2026-08-03T12:00:00Z"));

    const calls = trackAgendaCalls(page);
    await page.goto("/appointments");

    // A agenda do dia carregou: a ausência do aviso não é tela vazia.
    await expect(page.getByRole("button", { name: /^09:00/ })).toHaveAccessibleName(
      /Paciente E2E/,
    );

    // A varredura aconteceu e voltou sem nada — não é consulta que faltou.
    expect.soft(scanCalls(calls)).toEqual([
      { date: "2026-08-03", to: "2026-08-31", professionalId: null },
    ]);

    await expect.soft(banner(page)).toHaveCount(0);
    await expect.soft(goToDate(page)).toHaveCount(0);
    await expect.soft(page.getByText("Agendamentos precisam de revisão")).toHaveCount(0);
    await expect.soft(page.getByText(/em revisão\.$/)).toHaveCount(0);

    // "Em revisão" continua na legenda: é rótulo fixo, não sinal de pendência.
    const legend = page.getByRole("group", { name: "Legenda dos status da agenda" });
    await expect.soft(legend.getByText("Em revisão")).toBeVisible();
  });
});
