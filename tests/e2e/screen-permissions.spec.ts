import { expect, test, type BrowserContext, type Locator, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { moneyRows } from "./fixtures/table";
import { CLINIC_TIMEZONE, IDS, PROFESSIONALS, REVIEW_TODAY, ROLE_PERMISSIONS, type Role } from "./stub/fixtures";

const NOW = new Date("2026-08-03T13:00:00Z");

const APPOINTMENTS_PATH = "/api/proxy/api/v1/appointments";
const PROFESSIONALS_PATH = "/api/proxy/api/v1/professionals";
const REVIEW_WINDOW_END = "2026-10-05";

const without = (role: Role, ...revoked: string[]): string[] =>
  ROLE_PERMISSIONS[role].filter((key) => !revoked.includes(key));

async function openAs(
  page: Page,
  context: BrowserContext,
  url: string,
  role: Role,
  ...revoked: string[]
): Promise<void> {
  await seedAuth(context, { role, permissions: without(role, ...revoked) });
  await page.goto(url);
}

type Planned = { status: string; start: number; end: number; patient: string };

const UPCOMING: Planned = { status: "pending", start: 60, end: 120, patient: "Paciente Futura" };
const COMPLETED: Planned = { status: "completed", start: -60, end: -30, patient: "Paciente Atendida" };
const NO_SHOW: Planned = { status: "no_show", start: -60, end: -30, patient: "Paciente Faltosa" };

const fromNow = (minutes: number): string => new Date(NOW.getTime() + minutes * 60_000).toISOString();

const hourLabel = (iso: string): string =>
  new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: CLINIC_TIMEZONE }).format(
    new Date(iso),
  );

async function serveAgenda(page: Page, plan: Planned): Promise<void> {
  const appointment = {
    id: IDS.appointment,
    status: plan.status,
    starts_at: fromNow(plan.start),
    ends_at: fromNow(plan.end),
    notes: null,
    client_id: IDS.client,
    professional_id: IDS.professional,
    procedure_id: IDS.procedure,
    room_id: IDS.room,
    equipment_id: null,
    client: { id: IDS.client, name: plan.patient },
    professional: { id: IDS.professional, name: "Dra. E2E" },
    procedure: { id: IDS.procedure, name: "Limpeza de Pele", duration_minutes: 60 },
    room: { id: IDS.room, name: "Sala 1" },
    created_at: "2026-08-01T12:00:00",
  };

  await page.route(
    (url) => url.pathname === APPOINTMENTS_PATH,
    (route) =>
      route.request().method() === "GET" ? route.fulfill({ json: { data: [appointment] } }) : route.fallback(),
  );
}

const agendaBlock = (page: Page, plan: Planned): Locator =>
  page.getByRole("button", { name: new RegExp(`^${hourLabel(fromNow(plan.start))} ${plan.patient}`) });

const detailsOf = (page: Page, plan: Planned): Locator =>
  page.getByRole("dialog").filter({ has: page.getByRole("heading", { name: plan.patient, exact: true }) });

async function openAgendaAsAdmin(page: Page, context: BrowserContext, plan: Planned, revoked: string) {
  await page.clock.setFixedTime(NOW);
  await serveAgenda(page, plan);
  await openAs(page, context, "/appointments", "admin", revoked);
  await expect(agendaBlock(page, plan)).toBeVisible();
}

async function openDetailsAsAdmin(
  page: Page,
  context: BrowserContext,
  plan: Planned,
  revoked: string,
): Promise<Locator> {
  await openAgendaAsAdmin(page, context, plan, revoked);
  await agendaBlock(page, plan).click();
  const details = detailsOf(page, plan);
  await expect(details).toBeVisible();
  return details;
}

type DrawerAction = { role: "button" | "link"; name: string };

const button = (name: string): DrawerAction => ({ role: "button", name });

const DRAWER_ACTIONS_BY_PERMISSION: {
  revoked: string;
  plan: Planned;
  gone: DrawerAction[];
  kept: DrawerAction[];
}[] = [
  {
    revoked: "appointments.edit",
    plan: UPCOMING,
    gone: [button("Editar"), button("Confirmar presença"), button("Cancelar agendamento")],
    kept: [button("Iniciar atendimento")],
  },
  {
    revoked: "appointments.check-in",
    plan: UPCOMING,
    gone: [button("Iniciar atendimento")],
    kept: [button("Editar"), button("Cancelar agendamento")],
  },
  {
    revoked: "medical-records.view",
    plan: COMPLETED,
    gone: [{ role: "link", name: "Prontuário" }],
    kept: [button("Fechar")],
  },
];

test.describe("agenda", () => {
  for (const { revoked, plan, gone, kept } of DRAWER_ACTIONS_BY_PERMISSION) {
    const names = (actions: DrawerAction[]) => actions.map((action) => action.name).join(", ");

    test(`o admin sem ${revoked} não vê ${names(gone)} no detalhe, mas segue com ${names(kept)}`, async ({
      page,
      context,
    }) => {
      const details = await openDetailsAsAdmin(page, context, plan, revoked);

      for (const action of kept) {
        await expect(details.getByRole(action.role, { name: action.name, exact: true })).toBeVisible();
      }
      for (const action of gone) {
        await expect
          .soft(details.getByRole(action.role, { name: action.name, exact: true }), action.name)
          .toHaveCount(0);
      }
    });
  }

  test("o admin sem appointments.create perde Novo agendamento, a criação pela célula livre e o reagendamento do faltoso", async ({
    page,
    context,
  }) => {
    await openAgendaAsAdmin(page, context, NO_SHOW, "appointments.create");
    await page.getByRole("button", { name: "Dia", exact: true }).click();

    await expect(agendaBlock(page, NO_SHOW)).toBeVisible();
    await expect.soft(page.getByRole("button", { name: "Novo agendamento" })).toHaveCount(0);
    await expect.soft(page.getByRole("button", { name: "Criar agendamento neste horário" })).toHaveCount(0);

    await agendaBlock(page, NO_SHOW).click();
    const details = detailsOf(page, NO_SHOW);
    await expect(details.getByRole("button", { name: "Fechar", exact: true })).toBeVisible();
    await expect.soft(details.getByRole("button", { name: "Reagendar paciente" })).toHaveCount(0);
  });

  const FILTERS_BY_PERMISSION: { revoked: string; gone: string[]; kept: string[] }[] = [
    {
      revoked: "professionals.view",
      gone: ["Filtrar por profissional"],
      kept: ["Filtrar por sala", "Filtrar por equipamento"],
    },
    {
      revoked: "resources.manage",
      gone: ["Filtrar por sala", "Filtrar por equipamento"],
      kept: ["Filtrar por profissional"],
    },
  ];

  for (const { revoked, gone, kept } of FILTERS_BY_PERMISSION) {
    test(`o admin sem ${revoked} não tem ${gone.join(" nem ")}, e mantém ${kept.join(" e ")}`, async ({
      page,
      context,
    }) => {
      await openAgendaAsAdmin(page, context, UPCOMING, revoked);

      for (const name of kept) {
        await expect(page.getByRole("combobox", { name })).toBeVisible();
      }
      for (const name of gone) {
        await expect.soft(page.getByRole("combobox", { name }), name).toHaveCount(0);
      }
    });
  }
});

const statCard = (page: Page, label: string): Locator => page.getByText(label, { exact: true }).locator("..");

test.describe("painel", () => {
  test("o owner sem dashboard.view recebe o painel do profissional, e sem appointments.view-own também, só a saudação", async ({
    page,
    context,
  }) => {
    await page.route(
      (url) => url.pathname === "/api/proxy/api/v1/dashboard/professional",
      (route) =>
        route.fulfill({
          json: {
            data: {
              today: {
                date: "2026-08-31",
                total: 3,
                by_status: { pending: 1, confirmed: 2, in_progress: 0, completed: 0, cancelled: 0, no_show: 0 },
              },
              upcoming: [],
              month: { period: "2026-08", procedures_completed: 7 },
            },
          },
        }),
    );

    await openAs(page, context, "/dashboard", "owner", "dashboard.view");

    await expect(statCard(page, "Atendimentos hoje")).toContainText("3");
    await expect.soft(page.getByText("Agendamentos hoje", { exact: true })).toHaveCount(0);

    await openAs(page, context, "/dashboard", "owner", "dashboard.view", "appointments.view-own");

    await expect(page.getByText("Bem-vindo ao Luxclin.")).toBeVisible();
    await expect.soft(page.getByText("Atendimentos hoje", { exact: true })).toHaveCount(0);
    await expect.soft(page.getByText("Agendamentos hoje", { exact: true })).toHaveCount(0);
  });

  test("o admin sem appointments.edit vê o painel da clínica sem o aviso de revisão e sem consultar os agendamentos em revisão", async ({
    page,
    context,
  }) => {
    const reviewScans: string[] = [];
    page.on("request", (request) => {
      const url = new URL(request.url());
      if (url.pathname === APPOINTMENTS_PATH && url.searchParams.get("to") === REVIEW_WINDOW_END) {
        reviewScans.push(request.url());
      }
    });
    await page.clock.setFixedTime(new Date(`${REVIEW_TODAY}T12:00:00Z`));
    await seedAuth(context, {
      role: "admin",
      fault: "appointments-in-review",
      permissions: without("admin", "appointments.edit"),
    });
    await page.goto("/dashboard");

    await expect(statCard(page, "Agendamentos hoje")).toBeVisible();
    await page.waitForLoadState("networkidle");
    await expect.soft(page.getByText(/precisa(m)? de revisão/)).toHaveCount(0);
    await expect.soft(page.getByRole("button", { name: "Ir para a agenda" })).toHaveCount(0);
    expect.soft(reviewScans, "consultas de agendamentos em revisão").toEqual([]);
  });

  test("o admin sem appointments.view-all vê o painel sem Próximas 4 horas, sem aviso de revisão, sem consultar a agenda e com a atividade recente sem atalho para ela", async ({
    page,
    context,
  }) => {
    const agendaRequests: string[] = [];
    page.on("request", (request) => {
      if (new URL(request.url()).pathname === APPOINTMENTS_PATH) agendaRequests.push(request.url());
    });
    await page.clock.setFixedTime(new Date(`${REVIEW_TODAY}T12:00:00Z`));
    await seedAuth(context, {
      role: "admin",
      fault: "appointments-in-review",
      permissions: without("admin", "appointments.view-all"),
    });
    await page.goto("/dashboard");

    const activity = page
      .locator("section")
      .filter({ has: page.getByRole("heading", { name: "Atividade recente" }) });
    await expect(activity.getByRole("listitem").first()).toBeVisible();
    await expect(statCard(page, "Agendamentos hoje")).toBeVisible();
    await page.waitForLoadState("networkidle");

    await expect.soft(page.getByRole("heading", { name: "Próximas 4 horas" })).toHaveCount(0);
    await expect.soft(page.getByText(/precisa(m)? de revisão/)).toHaveCount(0);
    await expect.soft(page.getByRole("button", { name: "Ir para a agenda" })).toHaveCount(0);
    await expect.soft(activity.getByRole("link")).toHaveCount(0);
    expect.soft(agendaRequests, "consultas à agenda").toEqual([]);
  });

  test("o admin sem appointments.create vê o painel da clínica sem o atalho Novo agendamento", async ({
    page,
    context,
  }) => {
    await openAs(page, context, "/dashboard", "admin", "appointments.create");

    await expect(statCard(page, "Agendamentos hoje")).toContainText("6");
    await expect.soft(page.getByRole("link", { name: "Novo agendamento" })).toHaveCount(0);
  });
});

test("o owner sem financial.view-reports abre o financeiro com o próprio extrato, sem consolidado, filtro, exportação nem fechamento", async ({
  page,
  context,
}) => {
  await page.clock.setFixedTime(new Date("2026-08-11T10:00:00.000-03:00"));

  await openAs(page, context, "/financial", "owner", "financial.view-reports");

  await expect(moneyRows(page).first()).toBeVisible();
  await page.waitForLoadState("networkidle");
  await expect.soft(page.getByRole("heading", { name: "Resumo da clínica" })).toHaveCount(0);
  await expect.soft(page.getByRole("combobox", { name: "Filtrar por profissional" })).toHaveCount(0);
  await expect.soft(page.getByRole("button", { name: "Exportar CSV" })).toHaveCount(0);
  await expect.soft(page.getByRole("button", { name: "Fechar período" })).toHaveCount(0);
});

test("o admin sem professionals.view vê o financeiro da clínica sem filtro, sem consultar profissionais, e o profissional da URL não recorta resumo, extrato nem exportação", async ({
  page,
  context,
}) => {
  const professionalLookups: string[] = [];
  const filtered: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname === PROFESSIONALS_PATH) professionalLookups.push(request.url());
    if (url.searchParams.get("professional_id")) filtered.push(url.pathname);
  });
  await page.clock.setFixedTime(new Date("2026-08-11T10:00:00.000-03:00"));

  await openAs(page, context, `/financial?professional=${PROFESSIONALS[0].id}`, "admin", "professionals.view");

  await expect(page.getByRole("heading", { name: "Resumo da clínica", exact: true })).toBeVisible();
  await expect(moneyRows(page).first()).toBeVisible();
  await expect.soft(page.getByRole("heading", { name: `Resumo de ${PROFESSIONALS[0].name}` })).toHaveCount(0);
  await expect.soft(page.getByRole("combobox", { name: "Filtrar por profissional" })).toHaveCount(0);

  await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Exportar CSV", exact: true }).click(),
  ]);
  await page.waitForLoadState("networkidle");

  expect.soft(filtered, "chamadas recortadas pelo profissional da URL").toEqual([]);
  expect.soft(professionalLookups, "consultas à lista de profissionais").toEqual([]);
});

test("o admin sem professionals.manage vê a equipe vazia com texto neutro e sem Novo profissional", async ({
  page,
  context,
}) => {
  await seedAuth(context, {
    role: "admin",
    fault: "professionals-empty",
    permissions: without("admin", "professionals.manage"),
  });
  await page.goto("/professionals");

  await expect(page.getByRole("heading", { name: "Nenhum profissional cadastrado", exact: true })).toBeVisible();
  await expect.soft(page.getByText("A clínica ainda não tem profissionais cadastrados.", { exact: true })).toBeVisible();
  await expect.soft(page.getByText(/Cadastre a equipe/)).toHaveCount(0);
  await expect.soft(page.getByRole("button", { name: "Novo profissional" })).toHaveCount(0);
});

test("o admin sem analytics.view recebe acesso negado em Recomendações", async ({ page, context }) => {
  await openAs(page, context, "/analytics", "admin", "analytics.view");

  await expect(page.getByText("Você não tem acesso a esta área.")).toBeVisible();
  await expect.soft(page.getByText("Escolha uma paciente ou uma faixa etária")).toHaveCount(0);
});

test("o admin sem professionals.manage vê a equipe com indicadores e financeiro, mas sem Novo profissional nem o menu de ações", async ({
  page,
  context,
}) => {
  await openAs(page, context, "/professionals", "admin", "professionals.manage");

  await expect(page.getByRole("link", { name: /^Ver agenda de / }).first()).toBeVisible();
  await expect.soft(page.getByText("Sessões no mês", { exact: true })).toBeVisible();
  await expect.soft(page.getByRole("link", { name: /^Financeiro de / }).first()).toBeVisible();
  await expect.soft(page.getByRole("button", { name: "Novo profissional" })).toHaveCount(0);
  await expect.soft(page.getByRole("button", { name: /^Ações de / })).toHaveCount(0);
});
