import { expect, test, type Locator, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { CLINIC_TIMEZONE, IDS } from "./stub/fixtures";

const TZ = CLINIC_TIMEZONE;
// 09:00 na clínica: sobra passado e futuro dentro da faixa 08h–18h da grade.
const NOW = new Date("2026-08-03T13:00:00Z");
const TODAY = "2026-08-03";

const DEFAULT_PROCEDURE = { id: IDS.procedure, name: "Limpeza de Pele", duration_minutes: 60 };

// Paciente e procedimento que os lookups paginados não devolvem na primeira
// página: só o rótulo guardado no agendamento pode preencher os selects.
const OUTSIDE_PATIENT = { id: "11111111-1111-4111-8111-1111111111f0", name: "Paciente Fora Da Lista" };
const OUTSIDE_PROCEDURE = {
  id: "22222222-2222-4222-8222-2222222222f0",
  name: "Peeling de Cristal",
  duration_minutes: 45,
};

function fromNow(minutes: number): string {
  return new Date(NOW.getTime() + minutes * 60_000).toISOString();
}

function label(iso: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: TZ,
  }).format(new Date(iso));
}

type Planned = {
  id: string;
  status: string;
  /** Minutos a partir de NOW. */
  start: number;
  end: number;
  patient: string;
  patientId?: string;
  procedure?: { id: string; name: string; duration_minutes: number };
};

function entry(plan: Planned): Record<string, unknown> {
  const procedure = plan.procedure ?? DEFAULT_PROCEDURE;
  const clientId = plan.patientId ?? IDS.client;

  return {
    id: plan.id,
    status: plan.status,
    starts_at: fromNow(plan.start),
    ends_at: fromNow(plan.end),
    notes: null,
    client_id: clientId,
    professional_id: IDS.professional,
    procedure_id: procedure.id,
    room_id: IDS.room,
    equipment_id: null,
    client: { id: clientId, name: plan.patient },
    professional: { id: IDS.professional, name: "Dra. E2E" },
    procedure,
    room: { id: IDS.room, name: "Sala 1" },
    created_at: "2026-08-01T12:00:00",
  };
}

async function serveAgenda(page: Page, plans: Planned[]): Promise<void> {
  const data = plans.map(entry);

  await page.route(
    (url) => url.pathname === "/api/proxy/api/v1/appointments",
    async (route) => {
      if (route.request().method() !== "GET") return route.fallback();
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data }),
      });
    },
  );
}

/** Intercepta o POST da criação, guardando os corpos enviados. */
async function captureCreate(page: Page): Promise<Record<string, unknown>[]> {
  const bodies: Record<string, unknown>[] = [];

  await page.route(
    (url) => url.pathname === "/api/proxy/api/v1/appointments",
    async (route) => {
      if (route.request().method() !== "POST") return route.fallback();
      bodies.push(route.request().postDataJSON() as Record<string, unknown>);
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({ data: entry(NO_SHOW) }),
      });
    },
  );

  return bodies;
}

/**
 * Registra toda escrita dirigida a um agendamento existente. O faltoso é o
 * registro de que o paciente não compareceu: reagendar cria outro atendimento e
 * não pode reescrever nem encerrar esse histórico.
 */
async function captureWritesToExisting(page: Page): Promise<string[]> {
  const writes: string[] = [];

  await page.route(
    (url) => /^\/api\/proxy\/api\/v1\/appointments\/.+/.test(url.pathname),
    async (route) => {
      const method = route.request().method();
      if (method === "GET") return route.fallback();
      const path = new URL(route.request().url()).pathname.replace("/api/proxy/api/v1/", "");
      writes.push(`${method} ${path}`);
      await route.fallback();
    },
  );

  return writes;
}

const block = (page: Page, plan: Planned): Locator =>
  page.getByRole("button", {
    name: new RegExp(`^${label(fromNow(plan.start))} ${plan.patient}`),
  });

/** Painel de detalhes do agendamento (o título é o nome do paciente). */
const panel = (page: Page, patient: string): Locator =>
  page.getByRole("dialog").filter({ has: page.getByRole("heading", { name: patient, exact: true }) });

const drawerTitled = (page: Page, title: string): Locator =>
  page.getByRole("dialog").filter({ has: page.getByRole("heading", { name: title, exact: true }) });

const createDrawer = (page: Page): Locator => drawerTitled(page, "Novo agendamento");
const editDrawer = (page: Page): Locator => drawerTitled(page, "Editar agendamento");

/** Combobox do drawer identificado pelo texto exibido (valor ou placeholder). */
function comboboxWith(scope: Locator, text: string): Locator {
  return scope
    .getByRole("combobox")
    .filter({ hasText: new RegExp(`^${text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`) });
}

/** Célula livre da linha da hora informada (o rótulo da hora precede as células). */
function freeSlotAt(page: Page, hour: string): Locator {
  return page.getByText(hour, { exact: true }).locator("xpath=following-sibling::button[1]");
}

async function openPanel(page: Page, plan: Planned): Promise<void> {
  await block(page, plan).click();
  await expect(panel(page, plan.patient)).toBeVisible();
}

async function closeDrawer(page: Page, drawer: Locator): Promise<void> {
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
}

const NO_SHOW: Planned = {
  id: IDS.appointment,
  status: "no_show",
  start: -60,
  end: -30,
  patient: "Faltou Ontem",
};

test.beforeEach(async ({ page, context }) => {
  await seedAuth(context, { role: "receptionist" });
  await page.clock.setFixedTime(NOW);
});

test.describe("reagendamento a partir do agendamento faltoso", () => {
  test("o faltoso só oferece reagendar e fechar, e o reagendamento abre a criação com o paciente sem data", async ({
    page,
  }) => {
    await serveAgenda(page, [NO_SHOW]);
    await page.goto("/appointments");
    await openPanel(page, NO_SHOW);

    const details = panel(page, NO_SHOW.patient);
    await expect.soft(details.getByRole("button", { name: "Fechar", exact: true })).toBeVisible();
    for (const name of [
      "Editar",
      "Confirmar presença",
      "Marcar falta",
      "Iniciar atendimento",
      "Cancelar agendamento",
    ]) {
      await expect
        .soft(details.getByRole("button", { name, exact: true }), `${name} no faltoso`)
        .toBeHidden();
    }
    await expect.soft(details.getByRole("link", { name: "Prontuário" })).toBeHidden();

    await details.getByRole("button", { name: "Reagendar paciente" }).click();

    await expect(details).toBeHidden();
    const drawer = createDrawer(page);
    await expect(drawer).toBeVisible();
    await expect.soft(comboboxWith(drawer, "Paciente E2E")).toBeVisible();
    await expect.soft(comboboxWith(drawer, "Limpeza de Pele (60min)")).toBeVisible();
    await expect.soft(comboboxWith(drawer, "Dra. E2E")).toBeVisible();
    // Data e horário ficam para a recepcionista escolher.
    await expect.soft(drawer.getByLabel("Data *")).toHaveValue("");
    await expect.soft(drawer.getByLabel("Horário *")).toHaveValue("");
    await expect(
      drawer.getByText("Escolha procedimento, profissional e data para ver os horários livres."),
    ).toBeVisible();
  });

  test("nenhum outro status oferece o reagendamento, nem vencido nem por vir", async ({ page }) => {
    const cases: (Planned & { reschedule: boolean })[] = [
      {
        id: "55555555-5555-4555-8555-0000000000d1",
        status: "pending",
        start: 60,
        end: 120,
        patient: "Agendado Por Vir",
        reschedule: false,
      },
      {
        id: "55555555-5555-4555-8555-0000000000d2",
        status: "pending",
        start: -30,
        end: 30,
        patient: "Agendado Vencido",
        reschedule: false,
      },
      {
        id: "55555555-5555-4555-8555-0000000000d3",
        status: "confirmed",
        start: 120,
        end: 180,
        patient: "Confirmado Por Vir",
        reschedule: false,
      },
      {
        id: "55555555-5555-4555-8555-0000000000d4",
        status: "confirmed",
        start: -55,
        end: -25,
        patient: "Confirmado Vencido",
        reschedule: false,
      },
      {
        id: "55555555-5555-4555-8555-0000000000d5",
        status: "in_progress",
        start: -10,
        end: 50,
        patient: "Em Atendimento",
        reschedule: false,
      },
      {
        id: "55555555-5555-4555-8555-0000000000d6",
        status: "completed",
        start: -50,
        end: -20,
        patient: "Ja Atendido",
        reschedule: false,
      },
      {
        id: "55555555-5555-4555-8555-0000000000d7",
        status: "cancelled",
        start: 240,
        end: 300,
        patient: "Cancelado Antes",
        reschedule: false,
      },
      {
        id: "55555555-5555-4555-8555-0000000000d8",
        status: "no_show",
        start: 300,
        end: 360,
        patient: "Faltou Mesmo",
        reschedule: true,
      },
    ];

    await serveAgenda(page, cases);
    await page.goto("/appointments");

    for (const item of cases) {
      await openPanel(page, item);

      await expect
        .soft(
          panel(page, item.patient).getByRole("button", { name: "Reagendar paciente" }),
          `reagendar em ${item.patient} (${item.status})`,
        )
        [item.reschedule ? "toBeVisible" : "toBeHidden"]();

      await closeDrawer(page, panel(page, item.patient));
    }
  });

  test("o paciente e o procedimento fora da página de opções aparecem pelo nome e vão no corpo da criação", async ({
    page,
  }) => {
    const outsider: Planned = {
      ...NO_SHOW,
      patient: OUTSIDE_PATIENT.name,
      patientId: OUTSIDE_PATIENT.id,
      procedure: OUTSIDE_PROCEDURE,
    };
    await serveAgenda(page, [outsider]);
    const bodies = await captureCreate(page);
    const writes = await captureWritesToExisting(page);

    await page.goto("/appointments");
    await openPanel(page, outsider);
    await panel(page, outsider.patient).getByRole("button", { name: "Reagendar paciente" }).click();

    const drawer = createDrawer(page);
    await expect(comboboxWith(drawer, OUTSIDE_PATIENT.name)).toBeVisible();
    await expect.soft(comboboxWith(drawer, OUTSIDE_PROCEDURE.name)).toBeVisible();
    await expect.soft(comboboxWith(drawer, "Selecione o paciente")).toHaveCount(0);
    await expect.soft(comboboxWith(drawer, "Selecione o procedimento")).toHaveCount(0);

    await drawer.getByLabel("Data *").fill(TODAY);
    await comboboxWith(drawer, "Selecione a sala").click();
    await page.getByRole("option", { name: "Sala 1" }).click();
    await drawer.getByLabel("Horário *").click();
    await page.getByRole("option", { name: "10:00" }).click();
    await drawer.getByRole("button", { name: "Confirmar agendamento" }).click();

    await expect(page.getByText("Agendamento criado com sucesso!")).toBeVisible();
    await expect.poll(() => bodies.length).toBe(1);
    expect(bodies[0]).toMatchObject({
      client_id: OUTSIDE_PATIENT.id,
      procedure_id: OUTSIDE_PROCEDURE.id,
      professional_id: IDS.professional,
      room_id: IDS.room,
    });
    expect.soft(writes, "o agendamento faltoso precisa sair intacto").toEqual([]);
  });

  test("a criação pela grade continua vindo com data e horário, e sem o paciente do faltoso", async ({
    page,
  }) => {
    const missed: Planned = { ...NO_SHOW, start: 300, end: 360, patient: "Faltou Mais Tarde" };
    await serveAgenda(page, [missed]);
    await page.goto("/appointments");

    await freeSlotAt(page, "11:00").click();
    const drawer = createDrawer(page);
    await expect(drawer).toBeVisible();
    await expect.soft(drawer.getByLabel("Data *")).toHaveValue(TODAY);
    await expect.soft(drawer.getByLabel("Horário *")).toHaveValue("11:00");
    await expect.soft(comboboxWith(drawer, "Selecione o paciente")).toBeVisible();
    await expect.soft(comboboxWith(drawer, "Selecione o procedimento")).toBeVisible();
    await closeDrawer(page, drawer);

    await openPanel(page, missed);
    await panel(page, missed.patient).getByRole("button", { name: "Reagendar paciente" }).click();
    await expect(comboboxWith(drawer, "Paciente E2E")).toBeVisible();
    await expect.soft(drawer.getByLabel("Data *")).toHaveValue("");
    await closeDrawer(page, drawer);

    // O prefill do reagendamento não pode sobreviver à próxima criação pela grade.
    await page.getByRole("button", { name: "Dia", exact: true }).click();
    await freeSlotAt(page, "11:00").click();
    await expect(comboboxWith(drawer, "Selecione o paciente")).toBeVisible();
    await expect.soft(drawer.getByLabel("Data *")).toHaveValue(TODAY);

    // O profissional da coluna clicada só aparece depois que a lista do
    // procedimento chega — e precisa sobreviver a ela.
    await comboboxWith(drawer, "Selecione o procedimento").click();
    await page.getByRole("option", { name: "Limpeza de Pele (60min)" }).click();
    await expect(comboboxWith(drawer, "Dra. E2E")).toBeVisible();
  });
});

test.describe("edição de agendamento com paciente fora da página de opções", () => {
  test("o nome do paciente é exibido no campo travado da edição", async ({ page }) => {
    const upcoming: Planned = {
      id: IDS.appointment,
      status: "confirmed",
      start: 120,
      end: 180,
      patient: OUTSIDE_PATIENT.name,
      patientId: OUTSIDE_PATIENT.id,
      procedure: OUTSIDE_PROCEDURE,
    };
    await serveAgenda(page, [upcoming]);

    await page.goto("/appointments");
    await openPanel(page, upcoming);
    await panel(page, upcoming.patient).getByRole("button", { name: "Editar", exact: true }).click();

    const drawer = editDrawer(page);
    await expect(drawer).toBeVisible();
    const patientField = comboboxWith(drawer, OUTSIDE_PATIENT.name);
    await expect(patientField).toBeVisible();
    await expect.soft(patientField).toBeDisabled();
    await expect
      .soft(drawer.getByText("O paciente não pode ser alterado na edição."))
      .toBeVisible();
    await expect.soft(comboboxWith(drawer, OUTSIDE_PROCEDURE.name)).toBeVisible();
  });
});
