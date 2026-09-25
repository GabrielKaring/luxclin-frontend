import { expect, test, type Locator, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { IDS } from "./stub/fixtures";

const NOW = "2026-08-31T18:00:00Z";

type StubAppointment = ReturnType<typeof appointment>;

function appointment(id: string, startsAt: string, status: string, patient: string) {
  const ends = new Date(new Date(startsAt).getTime() + 60 * 60 * 1000).toISOString();

  return {
    id,
    status,
    starts_at: startsAt,
    ends_at: ends,
    notes: null,
    review_reason: null,
    client_id: IDS.client,
    professional_id: IDS.professional,
    procedure_id: IDS.procedure,
    room_id: IDS.room,
    equipment_id: null,
    client: { id: IDS.client, name: patient },
    professional: { id: IDS.professional, name: "Dra. E2E" },
    procedure: { id: IDS.procedure, name: "Limpeza de Pele", duration_minutes: 60 },
    room: { id: IDS.room, name: "Sala 1" },
    created_at: "2026-08-31T08:00:00Z",
  };
}

async function stubAgenda(page: Page, items: StubAppointment[]): Promise<void> {
  await page.route(
    (url) => url.pathname === "/api/proxy/api/v1/appointments",
    async (route) => {
      if (route.request().method() !== "GET") return route.fallback();

      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: items }),
      });
    },
  );
}

const GRID_WINDOW_DAYS = 7;

function reviewScan(params: URLSearchParams): boolean {
  const date = params.get("date");
  const to = params.get("to");

  if (!date || !to) return false;

  return (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${date}T00:00:00Z`)) / 86_400_000 > GRID_WINDOW_DAYS;
}

const cardTimes = (section: Locator) => section.getByText(/^\d{2}:\d{2}$/);

const upcomingSection = (page: Page) =>
  page.locator("section").filter({
    has: page.getByRole("heading", { name: "Próximas 4 horas" }),
  });

test.describe("próximas 4 horas no painel da clínica", () => {
  test("a lista traz só os agendamentos em aberto da janela, em ordem e no fuso da clínica", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.clock.setFixedTime(new Date(NOW));
    await stubAgenda(page, [
      appointment("a1", "2026-08-31T17:30:00Z", "confirmed", "Ana Já Começou"),
      appointment("a2", "2026-08-31T18:00:00Z", "confirmed", "Bruno Agora"),
      appointment("a3", "2026-08-31T19:30:00Z", "pending", "Carla Dentro"),
      appointment("a4", "2026-08-31T22:00:00Z", "confirmed", "Diego No Limite"),
      appointment("a5", "2026-08-31T22:15:00Z", "confirmed", "Elisa Depois"),
      appointment("a6", "2026-08-31T20:00:00Z", "cancelled", "Fábio Cancelado"),
      appointment("a7", "2026-08-31T20:05:00Z", "no_show", "Gina Faltou"),
      appointment("a8", "2026-08-31T20:10:00Z", "in_progress", "Hugo Em Andamento"),
      appointment("a9", "2026-08-31T20:15:00Z", "completed", "Iara Concluída"),
    ]);

    await page.goto("/dashboard");

    const section = upcomingSection(page);
    await expect(cardTimes(section)).toHaveText(["14:00", "15:30", "18:00"]);

    await expect.soft(section).toContainText("Bruno Agora");
    await expect.soft(section).toContainText("Carla Dentro");
    await expect.soft(section).toContainText("Diego No Limite");
    await expect.soft(section).not.toContainText("Ana Já Começou");
    await expect.soft(section).not.toContainText("Elisa Depois");
    await expect.soft(section).not.toContainText("Fábio Cancelado");
    await expect.soft(section).not.toContainText("Gina Faltou");
    await expect.soft(section).not.toContainText("Hugo Em Andamento");
    await expect.soft(section).not.toContainText("Iara Concluída");
    await expect.soft(section).not.toContainText("15:00");
    await expect.soft(section).toContainText("Agendado");
    await expect.soft(section).toContainText("Confirmado");
    await expect.soft(section).toContainText("60min");
    await expect.soft(section).toContainText("Limpeza de Pele");
    await expect.soft(section).toContainText("Dra. E2E");
    await expect
      .soft(section.getByText("Nenhum atendimento nas próximas horas"))
      .toHaveCount(0);
  });

  test("a janela desliza com o relógio, sem recarregar a agenda", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await page.clock.install({ time: new Date(NOW) });

    let reads = 0;
    await page.route(
      (url) => url.pathname === "/api/proxy/api/v1/appointments" && !reviewScan(url.searchParams),
      async (route) => {
        if (route.request().method() !== "GET") return route.fallback();
        reads += 1;

        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            data: [
              appointment("d1", "2026-08-31T18:02:00Z", "confirmed", "Lia Quase Agora"),
              appointment("d2", "2026-08-31T21:30:00Z", "confirmed", "Marta No Meio"),
              appointment("d3", "2026-08-31T22:02:00Z", "confirmed", "Nina Logo Depois"),
            ],
          }),
        });
      },
    );

    await page.goto("/dashboard");

    const section = upcomingSection(page);
    await expect(cardTimes(section)).toHaveText(["14:02", "17:30"]);
    await expect.soft(section).not.toContainText("Nina Logo Depois");
    await expect(page.getByRole("heading", { name: "Faturamento por dia" })).toBeVisible();
    await expect.poll(() => reads).toBe(1);

    await page.clock.fastForward("05:00");

    await expect(cardTimes(section)).toHaveText(["17:30", "18:02"]);
    await expect.soft(section).not.toContainText("Lia Quase Agora");
    await expect.soft(section).toContainText("Nina Logo Depois");
    expect(reads).toBe(1);
  });

  test("agenda com atendimento fora da janela cai no aviso de nada marcado, sem esconder os indicadores", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.clock.setFixedTime(new Date(NOW));
    await stubAgenda(page, [
      appointment("b1", "2026-09-01T00:00:00Z", "confirmed", "Joana Muito Depois"),
    ]);

    await page.goto("/dashboard");

    const section = upcomingSection(page);
    await expect(section.getByText("Nenhum atendimento nas próximas horas")).toBeVisible();
    await expect
      .soft(section.getByText("Nada marcado para as próximas 4 horas na agenda de hoje."))
      .toBeVisible();
    await expect.soft(section).not.toContainText("Joana Muito Depois");
    await expect.soft(cardTimes(section)).toHaveCount(0);
    await expect
      .soft(page.getByText("Agendamentos hoje", { exact: true }).locator(".."))
      .toContainText("6");
  });

  test("falha ao carregar a agenda mostra o botão de nova tentativa e a lista aparece na segunda tentativa", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.clock.setFixedTime(new Date(NOW));

    let attempts = 0;
    await page.route(
      (url) => url.pathname === "/api/proxy/api/v1/appointments" && !reviewScan(url.searchParams),
      async (route) => {
        if (route.request().method() !== "GET") return route.fallback();
        attempts += 1;

        if (attempts <= 2) {
          return route.fulfill({
            status: 500,
            contentType: "application/json",
            body: JSON.stringify({ error: true, code: "SERVER_ERROR", message: "Falhou." }),
          });
        }

        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            data: [appointment("c1", "2026-08-31T19:00:00Z", "confirmed", "Kelly Recuperada")],
          }),
        });
      },
    );

    await page.goto("/dashboard");

    const section = upcomingSection(page);
    await expect(
      section.getByText("Não foi possível carregar os atendimentos do dia"),
    ).toBeVisible();
    await expect.soft(section).not.toContainText("Nenhum atendimento nas próximas horas");

    await section.getByRole("button", { name: "Tentar novamente" }).click();

    await expect(section).toContainText("Kelly Recuperada");
    await expect.soft(cardTimes(section)).toHaveText(["15:00"]);
    await expect
      .soft(section.getByText("Não foi possível carregar os atendimentos do dia"))
      .toHaveCount(0);
  });

  test("agenda negada some com a seção inteira e preserva os indicadores do painel", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.clock.setFixedTime(new Date(NOW));
    await page.route(
      (url) => url.pathname === "/api/proxy/api/v1/appointments",
      async (route) => {
        if (route.request().method() !== "GET") return route.fallback();

        await route.fulfill({
          status: 403,
          contentType: "application/json",
          body: JSON.stringify({ error: true, code: "FORBIDDEN", message: "Acesso negado." }),
        });
      },
    );

    await page.goto("/dashboard");

    await expect(
      page.getByText("Agendamentos hoje", { exact: true }).locator(".."),
    ).toContainText("6");
    await expect(page.getByRole("heading", { name: "Próximas 4 horas" })).toHaveCount(0);
    await expect
      .soft(page.getByText("Não foi possível carregar os atendimentos do dia"))
      .toHaveCount(0);
    await expect
      .soft(page.getByText("Nenhum atendimento nas próximas horas"))
      .toHaveCount(0);
    await expect.soft(page.getByRole("button", { name: "Tentar novamente" })).toHaveCount(0);
  });

  test("excesso de requisições na agenda do painel anuncia quanto esperar", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.clock.setFixedTime(new Date(NOW));
    await page.route(
      (url) => url.pathname === "/api/proxy/api/v1/appointments",
      async (route) => {
        if (route.request().method() !== "GET") return route.fallback();

        await route.fulfill({
          status: 429,
          contentType: "application/json",
          headers: { "Retry-After": "45" },
          body: JSON.stringify({
            error: true,
            code: "TOO_MANY_REQUESTS",
            message: "Muitas requisições.",
          }),
        });
      },
    );

    await page.goto("/dashboard");

    const section = upcomingSection(page);
    await expect(
      section.getByText("Não foi possível carregar os atendimentos do dia"),
    ).toBeVisible();
    await expect
      .soft(
        section.getByText(
          "Muitas requisições em pouco tempo. Aguarde 45 segundos antes de tentar de novo.",
        ),
      )
      .toBeVisible();
    await expect.soft(section.getByRole("button", { name: "Tentar novamente" })).toBeVisible();
    await expect.soft(section).not.toContainText("Nenhum atendimento nas próximas horas");
  });
});
