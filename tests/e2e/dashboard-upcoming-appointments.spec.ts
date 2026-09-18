import { expect, test, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { mockProxy } from "./fixtures/proxy-mock";

const DASHBOARD_ROUTE = "GET api/v1/dashboard/professional";

const upcomingSection = (page: Page) =>
  page.locator("section").filter({
    has: page.getByRole("heading", { name: "Próximos atendimentos" }),
  });

const dayGroup = (page: Page, label: string) =>
  upcomingSection(page).getByRole("heading", { name: label, exact: true }).locator("..");

type StubUpcoming = {
  id: string;
  starts_at: string;
  ends_at: string;
  status: string;
  client: { id: string; name: string } | null;
  procedure: { id: string; name: string } | null;
};

function payload(upcoming: StubUpcoming[]) {
  return {
    data: {
      today: {
        date: "2026-08-31",
        total: 4,
        by_status: {
          pending: 1,
          confirmed: 3,
          in_progress: 0,
          completed: 0,
          cancelled: 0,
          no_show: 0,
        },
      },
      upcoming,
      month: { period: "2026-08", procedures_completed: 42 },
    },
  };
}

test.describe("próximos atendimentos do profissional", () => {
  test("cada linha mostra hora no fuso da clínica, duração, paciente, procedimento e status, sem ser clicável", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "professional" });

    await page.goto("/dashboard");

    const section = upcomingSection(page);
    await expect(section.getByRole("heading", { name: "Hoje" })).toBeVisible();

    await expect.soft(section).toContainText("13:00");
    await expect.soft(section).not.toContainText("14:00");
    await expect.soft(section).toContainText("60min");
    await expect.soft(section).toContainText("Maria Silva");
    await expect.soft(section).toContainText("Limpeza de pele");
    await expect.soft(section).toContainText("Confirmado");
    await expect.soft(section.getByRole("button")).toHaveCount(0);
    await expect.soft(section.getByRole("link")).toHaveCount(0);
  });

  test("os grupos por dia são Hoje, Amanhã e a data dos dias seguintes, pelo calendário da clínica", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "professional" });
    await mockProxy(page, {
      [DASHBOARD_ROUTE]: {
        body: payload([
          {
            id: "11111111-1111-4111-8111-111111111111",
            starts_at: "2026-08-31T17:00:00.000000Z",
            ends_at: "2026-08-31T18:00:00.000000Z",
            status: "confirmed",
            client: { id: "c1", name: "Maria Silva" },
            procedure: { id: "p1", name: "Limpeza de pele" },
          },
          {
            id: "22222222-2222-4222-8222-222222222222",
            starts_at: "2026-09-01T02:00:00.000000Z",
            ends_at: "2026-09-01T03:00:00.000000Z",
            status: "pending",
            client: { id: "c2", name: "Rafael Noturno" },
            procedure: { id: "p2", name: "Drenagem linfática" },
          },
          {
            id: "33333333-3333-4333-8333-333333333333",
            starts_at: "2026-09-01T14:00:00.000000Z",
            ends_at: "2026-09-01T14:30:00.000000Z",
            status: "confirmed",
            client: { id: "c3", name: "Carla Amanhã" },
            procedure: { id: "p3", name: "Peeling químico" },
          },
          {
            id: "44444444-4444-4444-8444-444444444440",
            starts_at: "2026-09-02T14:00:00.000000Z",
            ends_at: "2026-09-02T15:00:00.000000Z",
            status: "pending",
            client: { id: "c4", name: "Bruno Depois" },
            procedure: { id: "p4", name: "Massagem relaxante" },
          },
        ]),
      },
    });

    await page.goto("/dashboard");

    const today = dayGroup(page, "Hoje");
    const tomorrow = dayGroup(page, "Amanhã");
    const later = dayGroup(page, "02/09/2026");

    await expect(today).toContainText("Maria Silva");
    await expect.soft(today).toContainText("Rafael Noturno");
    await expect.soft(today).toContainText("22:00");
    await expect.soft(today).not.toContainText("Carla Amanhã");
    await expect.soft(tomorrow).toContainText("Carla Amanhã");
    await expect.soft(tomorrow).toContainText("10:00");
    await expect.soft(tomorrow).toContainText("30min");
    await expect.soft(tomorrow).not.toContainText("Maria Silva");
    await expect.soft(later).toContainText("Bruno Depois");
    await expect.soft(later).toContainText("10:00");
    await expect.soft(later).not.toContainText("Carla Amanhã");
    await expect
      .soft(upcomingSection(page).getByRole("heading", { name: "01/09/2026", exact: true }))
      .toHaveCount(0);
  });

  test("lista vazia mostra o aviso de nenhum atendimento em aberto sem esconder os indicadores", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "professional" });
    await mockProxy(page, { [DASHBOARD_ROUTE]: { body: payload([]) } });

    await page.goto("/dashboard");

    const section = upcomingSection(page);
    await expect(section.getByText("Nenhum atendimento em aberto")).toBeVisible();
    await expect
      .soft(page.getByText("Atendimentos hoje", { exact: true }).locator(".."))
      .toContainText("4");
    await expect
      .soft(page.getByText("Procedimentos no mês", { exact: true }).locator(".."))
      .toContainText("42");
    await expect.soft(section.getByRole("heading", { name: "Hoje" })).toHaveCount(0);
  });

  test("atendimento sem paciente ou procedimento continua na lista marcado como removido", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "professional" });
    await mockProxy(page, {
      [DASHBOARD_ROUTE]: {
        body: payload([
          {
            id: "44444444-4444-4444-8444-444444444444",
            starts_at: "2026-08-31T17:00:00.000000Z",
            ends_at: "2026-08-31T18:00:00.000000Z",
            status: "confirmed",
            client: null,
            procedure: null,
          },
        ]),
      },
    });

    await page.goto("/dashboard");

    const today = dayGroup(page, "Hoje");
    await expect(today).toContainText("Paciente removido");
    await expect.soft(today).toContainText("Procedimento removido");
    await expect.soft(today).toContainText("13:00");
    await expect.soft(today).toContainText("Confirmado");
    await expect
      .soft(upcomingSection(page).getByText("Nenhum atendimento em aberto"))
      .toHaveCount(0);
  });
});
