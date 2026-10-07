import { expect, test, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { APPOINTMENTS, IDS, PROFESSIONAL_IN_REVIEW, PROFESSIONALS, REVIEW_TODAY, USERS, atClinic } from "./stub/fixtures";

const NOW = new Date(`${REVIEW_TODAY}T12:00:00Z`);

type DayCall = { date: string | null; professionalId: string | null };

function trackDayCalls(page: Page): DayCall[] {
  const calls: DayCall[] = [];

  page.on("request", (request) => {
    const url = new URL(request.url());
    if (request.method() !== "GET" || url.pathname !== "/api/proxy/api/v1/appointments") return;
    if (url.searchParams.has("to")) return;
    calls.push({
      date: url.searchParams.get("date"),
      professionalId: url.searchParams.get("professional_id"),
    });
  });

  return calls;
}

const atTime = (page: Page, time: string) =>
  page.getByRole("button", { name: new RegExp(`^${time}`) });

const OTHER_EQUIPMENT_ID = "66666666-6666-4666-8666-666666666666";

const columnHeader = (page: Page, name: string) =>
  page
    .locator("xpath=//div[not(ancestor::button)]")
    .filter({ hasText: new RegExp(`^${name.replace(/\./g, "\\.")}$`), visible: true });

test("selecionar um profissional e voltar para todos troca o conjunto exibido na agenda", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin", fault: "appointments-in-review" });
  await page.clock.setFixedTime(NOW);

  const calls = trackDayCalls(page);
  await page.goto("/appointments");
  await page.getByRole("button", { name: "Dia", exact: true }).click();

  const professionalFilter = page.getByRole("combobox", { name: "Filtrar por profissional" });
  await expect.soft(professionalFilter).toHaveText("Profissionais");

  await page.getByRole("button", { name: "Ir para a data" }).click();
  await expect(atTime(page, "09:00")).toHaveAccessibleName(/Ana Revisada/);
  await expect(atTime(page, "10:00")).toHaveAccessibleName(/Elisa Aguardando/);
  expect.soft(calls.at(-1)).toEqual({ date: "2026-09-09", professionalId: null });

  await page.getByRole("combobox", { name: "Filtrar por profissional" }).click();
  await page.getByRole("option", { name: PROFESSIONAL_IN_REVIEW.name }).click();

  await expect(columnHeader(page, PROFESSIONAL_IN_REVIEW.name)).toBeVisible();
  await expect.soft(columnHeader(page, "Dra. E2E")).toHaveCount(0);
  await expect.soft(atTime(page, "09:00")).toHaveCount(0);
  await expect.soft(atTime(page, "10:00")).toHaveCount(0);
  await expect
    .poll(() => calls.at(-1))
    .toEqual({ date: "2026-09-09", professionalId: PROFESSIONAL_IN_REVIEW.id });

  await page.getByRole("combobox", { name: "Filtrar por profissional" }).click();
  await page.getByRole("option", { name: "Todos os profissionais" }).click();

  await expect(atTime(page, "09:00")).toHaveAccessibleName(/Ana Revisada/);
  await expect.soft(professionalFilter).toHaveText("Profissionais");
  await expect.soft(atTime(page, "10:00")).toHaveAccessibleName(/Elisa Aguardando/);
  await expect.soft(columnHeader(page, "Dra. E2E")).toBeVisible();
  expect.soft(calls.filter((call) => call.date !== "2026-09-09")).toEqual([
    { date: REVIEW_TODAY, professionalId: null },
  ]);
});

test("o dono da clínica é uma opção do filtro de profissional e recorta a agenda para a coluna dele", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  await page.clock.setFixedTime(NOW);

  const calls = trackDayCalls(page);
  await page.goto("/appointments");
  await page.getByRole("button", { name: "Dia", exact: true }).click();
  await expect.soft(columnHeader(page, USERS.owner.name)).toBeVisible();

  await page.getByRole("combobox", { name: "Filtrar por profissional" }).click();
  await page.getByRole("option", { name: USERS.owner.name, exact: true }).click();

  await expect(columnHeader(page, USERS.owner.name)).toBeVisible();
  await expect.soft(columnHeader(page, PROFESSIONALS[0].name)).toHaveCount(0);
  await expect
    .poll(() => calls.at(-1))
    .toEqual({ date: REVIEW_TODAY, professionalId: USERS.owner.id });
});

test("filtrar por sala e por equipamento recorta a semana no cliente sem mudar a consulta, e o equipamento vale em qualquer posição da lista", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  await page.clock.setFixedTime(new Date("2026-09-07T12:00:00Z"));

  const inRoom = {
    ...APPOINTMENTS[0],
    id: "filter-room",
    starts_at: atClinic("2026-09-08", "09:00"),
    ends_at: atClinic("2026-09-08", "10:00"),
    equipment_ids: [IDS.equipment],
    client: { id: IDS.client, name: "Paciente Laser" },
  };
  const elsewhere = {
    ...APPOINTMENTS[0],
    id: "filter-elsewhere",
    starts_at: atClinic("2026-09-09", "09:00"),
    ends_at: atClinic("2026-09-09", "10:00"),
    room_id: "44444444-4444-4444-8444-444444444445",
    room: { id: "44444444-4444-4444-8444-444444444445", name: "Sala 2" },
    equipment_ids: [],
    client: { id: IDS.client, name: "Paciente Outra Sala" },
  };
  const withSeveral = {
    ...elsewhere,
    id: "filter-several",
    starts_at: atClinic("2026-09-10", "09:00"),
    ends_at: atClinic("2026-09-10", "10:00"),
    equipment_ids: [OTHER_EQUIPMENT_ID, IDS.equipment],
    client: { id: IDS.client, name: "Paciente Dois Equipamentos" },
  };
  const queries: string[] = [];
  await page.route(
    (url) => url.pathname === "/api/proxy/api/v1/appointments",
    async (route) => {
      if (route.request().method() !== "GET") return route.fallback();
      queries.push(new URL(route.request().url()).search);
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: [inRoom, elsewhere, withSeveral] }),
      });
    },
  );
  await page.goto("/appointments");

  const laser = page.getByRole("button", { name: /Paciente Laser/ });
  const other = page.getByRole("button", { name: /Paciente Outra Sala/ });
  const several = page.getByRole("button", { name: /Paciente Dois Equipamentos/ });
  await expect(laser).toBeVisible();
  await expect(other).toBeVisible();
  await expect(several).toBeVisible();
  const before = [...queries];

  await page.getByRole("combobox", { name: "Filtrar por sala" }).click();
  await page.getByRole("option", { name: "Sala 1", exact: true }).click();

  await expect(other).toHaveCount(0);
  await expect.soft(laser).toBeVisible();
  await expect.soft(page.getByText(/· 1 agendamento$/)).toBeVisible();

  await page.getByRole("combobox", { name: "Filtrar por sala" }).click();
  await page.getByRole("option", { name: "Todas as salas", exact: true }).click();
  await expect(other).toBeVisible();
  await expect.soft(page.getByRole("combobox", { name: "Filtrar por sala" })).toHaveText("Salas");
  await expect.soft(page.getByRole("combobox", { name: "Filtrar por equipamento" })).toHaveText("Equipamentos");

  await page.getByRole("combobox", { name: "Filtrar por equipamento" }).click();
  await page.getByRole("option", { name: "Laser CO2", exact: true }).click();

  await expect(other).toHaveCount(0);
  await expect.soft(laser).toBeVisible();
  await expect.soft(several).toBeVisible();
  expect(queries).toEqual(before);
});

test("recepcionista filtra só por profissional e a agenda não busca salas nem equipamentos", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "receptionist" });
  await page.clock.setFixedTime(new Date("2026-09-07T12:00:00Z"));

  const lookups: string[] = [];
  page.on("request", (request) => {
    const { pathname } = new URL(request.url());
    if (pathname === "/api/proxy/api/v1/rooms" || pathname === "/api/proxy/api/v1/equipment/lookup") {
      lookups.push(pathname);
    }
  });
  await page.goto("/appointments");

  await expect(page.getByRole("combobox", { name: "Filtrar por profissional" })).toBeVisible();
  await expect.soft(page.getByRole("combobox", { name: "Filtrar por sala" })).toHaveCount(0);
  await expect.soft(page.getByRole("combobox", { name: "Filtrar por equipamento" })).toHaveCount(0);

  await page.getByRole("combobox", { name: "Filtrar por profissional" }).click();
  await expect(page.getByRole("option", { name: PROFESSIONALS[0].name, exact: true })).toBeVisible();
  expect(lookups).toEqual([]);
});

type GridCall = { date: string | null; to: string | null; professionalId: string | null };

const WEEK_SPAN_DAYS = 6;

function trackWeekCalls(page: Page): GridCall[] {
  const calls: GridCall[] = [];

  page.on("request", (request) => {
    const url = new URL(request.url());
    if (request.method() !== "GET" || url.pathname !== "/api/proxy/api/v1/appointments") return;
    const date = url.searchParams.get("date");
    const to = url.searchParams.get("to");
    if (!date || !to) return;
    const span = (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${date}T00:00:00Z`)) / 86_400_000;
    if (span !== WEEK_SPAN_DAYS) return;
    calls.push({ date, to, professionalId: url.searchParams.get("professional_id") });
  });

  return calls;
}

const appointmentOf = (page: Page, patient: string) =>
  page.getByRole("button", { name: new RegExp(`^\\d{2}:\\d{2} .*${patient}`) });

const UNKNOWN_PROFESSIONAL_ID = "99999999-9999-4999-8999-999999999999";

function trackAppointmentFilters(page: Page): (string | null)[] {
  const filters: (string | null)[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (request.method() !== "GET" || url.pathname !== "/api/proxy/api/v1/appointments") return;
    filters.push(url.searchParams.get("professional_id"));
  });
  return filters;
}

test.describe("profissional informado na URL da agenda", () => {
  test("abre a semana já filtrada pelo profissional da URL, limpar o filtro devolve a agenda inteira, e com data na URL abre a semana dessa data sem trocar para a visão do dia", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin", fault: "appointments-in-review" });
    await page.clock.setFixedTime(NOW);

    const calls = trackWeekCalls(page);
    const filters = trackAppointmentFilters(page);
    await page.goto(`/appointments?professional=${PROFESSIONAL_IN_REVIEW.id}`);

    const professionalFilter = page.getByRole("combobox", { name: "Filtrar por profissional" });
    await expect(professionalFilter).toHaveText(PROFESSIONAL_IN_REVIEW.name);
    await expect(page.getByText(/· nenhum agendamento$/)).toBeVisible();
    await expect.soft(appointmentOf(page, "Ana Revisada")).toHaveCount(0);
    expect(calls.length).toBeGreaterThan(0);
    expect.soft(filters.filter((id) => id !== PROFESSIONAL_IN_REVIEW.id)).toEqual([]);

    await professionalFilter.click();
    await page.getByRole("option", { name: "Todos os profissionais" }).click();

    await expect(appointmentOf(page, "Ana Revisada")).toBeVisible();
    await expect.soft(professionalFilter).toHaveText("Profissionais");
    expect.soft(calls.at(-1)).toEqual({ date: REVIEW_TODAY, to: "2026-09-13", professionalId: null });

    calls.length = 0;
    await page.goto(`/appointments?professional=${PROFESSIONAL_IN_REVIEW.id}&date=2026-09-23`);

    await expect(appointmentOf(page, "Bento Revisado")).toBeVisible();
    await expect
      .soft(page.getByRole("button", { name: "Semana", exact: true }))
      .toHaveAttribute("aria-pressed", "true");
    await expect.soft(professionalFilter).toHaveText(PROFESSIONAL_IN_REVIEW.name);
    expect.soft(calls).toContainEqual({
      date: "2026-09-21",
      to: "2026-09-27",
      professionalId: PROFESSIONAL_IN_REVIEW.id,
    });
    expect.soft(calls.filter((call) => call.professionalId !== PROFESSIONAL_IN_REVIEW.id)).toEqual([]);
  });

  test("profissional fora da lista ou valor que não é uuid abre a agenda sem filtro", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin", fault: "appointments-in-review" });
    await page.clock.setFixedTime(NOW);

    const calls = trackWeekCalls(page);
    const filters = trackAppointmentFilters(page);
    const professionalFilter = page.getByRole("combobox", { name: "Filtrar por profissional" });

    await page.goto(`/appointments?professional=${UNKNOWN_PROFESSIONAL_ID}`);

    await expect(appointmentOf(page, "Ana Revisada")).toBeVisible();
    await expect.soft(professionalFilter).toHaveText("Profissionais");
    expect.soft(calls.at(-1)?.professionalId).toBeNull();
    expect.soft(filters).not.toContain(UNKNOWN_PROFESSIONAL_ID);

    const beforeInvalid = calls.length;
    await page.goto("/appointments?professional=dra-e2e");

    await expect(appointmentOf(page, "Ana Revisada")).toBeVisible();
    await expect.soft(professionalFilter).toHaveText("Profissionais");
    expect.soft(calls.length).toBeGreaterThan(beforeInvalid);
    expect.soft(calls.slice(beforeInvalid).filter((call) => call.professionalId !== null)).toEqual([]);
  });
});
