import { expect, test, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { atClinic, IDS } from "./stub/fixtures";

function appointment(id: string, day: string, hour: string, patient: string) {
  return {
    id,
    status: "pending",
    starts_at: atClinic(day, `${hour}:00`),
    ends_at: atClinic(day, `${hour}:59`),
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
    created_at: atClinic(day, "08:00"),
  };
}

/**
 * Recorta a lista pelo `date` pedido — o stub de backend devolve o dia inteiro
 * ignorando o parâmetro, e é justamente o parâmetro que este arquivo verifica.
 * Devolve o histórico de datas pedidas, na ordem.
 */
async function stubAgendaByDay(
  page: Page,
  byDay: Record<string, ReturnType<typeof appointment>[]>,
): Promise<string[]> {
  const requested: string[] = [];

  await page.route(
    (url) => url.pathname === "/api/proxy/api/v1/appointments",
    async (route) => {
      const request = route.request();
      if (request.method() !== "GET") return route.fallback();

      const date = new URL(request.url()).searchParams.get("date") ?? "";
      requested.push(date);
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: byDay[date] ?? [] }),
      });
    },
  );

  return requested;
}

const dateLabel = (page: Page) =>
  page
    .getByRole("heading", { name: "Agenda", exact: true, level: 1 })
    .locator("xpath=following-sibling::p[1]");

const atTime = (page: Page, time: string) =>
  page.getByRole("button", { name: new RegExp(`^${time}`) });

const previousDay = (page: Page) => page.getByRole("button", { name: "Dia anterior" });
const nextDay = (page: Page) => page.getByRole("button", { name: "Próximo dia" });
const today = (page: Page) => page.getByRole("button", { name: "Hoje", exact: true });

test.describe("dia da agenda no fuso da clínica", () => {
  test.beforeEach(async ({ context }) => {
    await seedAuth(context, { role: "admin" });
  });

  test("com o dia já virado no aparelho, a agenda abre no dia da clínica e o botão Hoje volta para ele", async ({ page }) => {
    // 00:30 de sábado 15/08 em São Paulo, quando a clínica (America/Manaus)
    // ainda está às 23:30 de sexta 14/08.
    await page.clock.setFixedTime(new Date("2026-08-15T03:30:00Z"));

    const requested = await stubAgendaByDay(page, {
      "2026-08-14": [appointment("a1", "2026-08-14", "09", "Ana Hoje")],
      "2026-08-15": [appointment("a2", "2026-08-15", "10", "Bruno Amanhã")],
    });

    await page.goto("/appointments");
    await page.getByRole("button", { name: "Dia", exact: true }).click();

    await expect(dateLabel(page)).toHaveText("Sexta-feira, 14 de agosto · 1 agendamento");
    await expect.soft(atTime(page, "09:00")).toHaveAccessibleName(/Ana Hoje/);
    await expect.soft(atTime(page, "10:00")).toHaveCount(0);
    expect.soft(requested.at(-1), "dia pedido ao backend").toBe("2026-08-14");

    // O dia seguinte existe e traz outro agendamento: o rótulo de hoje não é
    // coincidência de uma tela que nunca muda.
    await nextDay(page).click();
    await expect(dateLabel(page)).toHaveText("Sábado, 15 de agosto · 1 agendamento");
    await expect.soft(atTime(page, "10:00")).toHaveAccessibleName(/Bruno Amanhã/);
    await expect.soft(atTime(page, "09:00")).toHaveCount(0);
    expect.soft(requested.at(-1)).toBe("2026-08-15");

    // Ainda às 23:30 na clínica, "Hoje" é 14/08 — o dia volta do cache, sem nova
    // ida à API.
    await today(page).click();
    await expect(dateLabel(page)).toHaveText("Sexta-feira, 14 de agosto · 1 agendamento");
    await expect.soft(atTime(page, "09:00")).toHaveAccessibleName(/Ana Hoje/);
    await expect.soft(atTime(page, "10:00")).toHaveCount(0);
    expect.soft([...new Set(requested)].sort()).toEqual(["2026-08-10", "2026-08-14", "2026-08-15"]);
  });

  test("as setas somam e subtraem dias de calendário atravessando a virada de mês", async ({
    page,
  }) => {
    await page.clock.setFixedTime(new Date("2026-08-31T18:00:00Z")); // 14:00 na clínica

    const requested = await stubAgendaByDay(page, {});
    await page.goto("/appointments");
    await page.getByRole("button", { name: "Dia", exact: true }).click();

    await expect(dateLabel(page)).toHaveText("Segunda-feira, 31 de agosto · nenhum agendamento");

    await nextDay(page).click();
    await expect(dateLabel(page)).toHaveText("Terça-feira, 01 de setembro · nenhum agendamento");

    await nextDay(page).click();
    await expect(dateLabel(page)).toHaveText("Quarta-feira, 02 de setembro · nenhum agendamento");

    await previousDay(page).click();
    await previousDay(page).click();
    await expect(dateLabel(page)).toHaveText("Segunda-feira, 31 de agosto · nenhum agendamento");

    await previousDay(page).click();
    await expect(dateLabel(page)).toHaveText("Domingo, 30 de agosto · nenhum agendamento");

    // Cada dia visitado foi pedido ao backend com a própria data — sem repetir a
    // do dia anterior nem pedir uma data que a toolbar nunca mostrou.
    expect.soft([...new Set(requested)].sort()).toEqual([
      "2026-08-30",
      "2026-08-31",
      "2026-09-01",
      "2026-09-02",
    ]);
  });

  test("as setas atravessam dias sem meia-noite e com meia-noite repetida sem pular data", async ({
    page,
  }) => {
    // Últimos anos de horário de verão no Brasil: em 04/11/2018 a meia-noite não
    // existiu no fuso do APARELHO (America/Sao_Paulo) e em 17/02/2019 aconteceu
    // duas vezes. A aritmética das setas passa por ele, e não pode pular data.
    await page.clock.setFixedTime(new Date("2018-11-02T15:00:00Z")); // 11:00 na clínica

    const requested = await stubAgendaByDay(page, {});
    await page.goto("/appointments");
    await page.getByRole("button", { name: "Dia", exact: true }).click();

    await expect(dateLabel(page)).toHaveText("Sexta-feira, 02 de novembro · nenhum agendamento");

    await nextDay(page).click();
    await expect(dateLabel(page)).toHaveText("Sábado, 03 de novembro · nenhum agendamento");

    await nextDay(page).click();
    await expect(dateLabel(page)).toHaveText("Domingo, 04 de novembro · nenhum agendamento");

    await nextDay(page).click();
    await expect(dateLabel(page)).toHaveText("Segunda-feira, 05 de novembro · nenhum agendamento");

    await previousDay(page).click();
    await expect(dateLabel(page)).toHaveText("Domingo, 04 de novembro · nenhum agendamento");

    await previousDay(page).click();
    await expect(dateLabel(page)).toHaveText("Sábado, 03 de novembro · nenhum agendamento");

    await page.clock.setFixedTime(new Date("2019-02-16T15:00:00Z")); // 11:00 na clínica
    await today(page).click();
    await expect(dateLabel(page)).toHaveText("Sábado, 16 de fevereiro · nenhum agendamento");

    await nextDay(page).click();
    await expect(dateLabel(page)).toHaveText("Domingo, 17 de fevereiro · nenhum agendamento");

    await nextDay(page).click();
    await expect(dateLabel(page)).toHaveText("Segunda-feira, 18 de fevereiro · nenhum agendamento");

    await previousDay(page).click();
    await expect(dateLabel(page)).toHaveText("Domingo, 17 de fevereiro · nenhum agendamento");

    expect.soft([...new Set(requested)].sort()).toEqual([
      "2018-10-29",
      "2018-11-02",
      "2018-11-03",
      "2018-11-04",
      "2018-11-05",
      "2019-02-16",
      "2019-02-17",
      "2019-02-18",
    ]);
  });
});
