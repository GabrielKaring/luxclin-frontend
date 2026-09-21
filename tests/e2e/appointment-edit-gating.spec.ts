import { expect, test, type BrowserContext, type Locator, type Page } from "@playwright/test";
import { seedAuth, switchAuth } from "./fixtures/auth";
import { IDS, accessTokenFor, type Role } from "./stub/fixtures";

const BEFORE_START = "2026-08-03T12:00:00Z";
const STARTS_AT = "2026-08-03T14:00:00Z";
const ENDS_AT = "2026-08-03T15:00:00Z";

const APPOINTMENT = {
  id: IDS.appointment,
  status: "confirmed",
  starts_at: STARTS_AT,
  ends_at: ENDS_AT,
  notes: null,
  client_id: IDS.client,
  professional_id: IDS.professional,
  procedure_id: IDS.procedure,
  room_id: IDS.room,
  equipment_id: null,
  client: { id: IDS.client, name: "Paciente E2E" },
  professional: { id: IDS.professional, name: "Dra. E2E" },
  procedure: { id: IDS.procedure, name: "Limpeza de Pele", duration_minutes: 60 },
  room: { id: IDS.room, name: "Sala 1" },
  created_at: "2026-08-01T12:00:00",
};

async function stubAgenda(page: Page, appointments: unknown[]): Promise<void> {
  await page.route(
    (url) => url.pathname === "/api/proxy/api/v1/appointments",
    async (route) => {
      if (route.request().method() !== "GET") return route.fallback();
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: appointments }),
      });
    },
  );
}

const agendaBlock = (page: Page): Locator =>
  page.getByRole("button", { name: /10:00.*Paciente E2E/ });

const detailsDrawer = (page: Page): Locator =>
  page.getByRole("dialog").filter({ has: page.getByRole("heading", { name: "Paciente E2E" }) });

const editButton = (page: Page): Locator =>
  page.getByRole("button", { name: "Editar", exact: true });

type Scenario = {
  /** Instante fixo do relógio do navegador (ISO em UTC). */
  now?: string;
  /** Sobrescreve campos do agendamento de referência. */
  appointment?: Record<string, unknown>;
};

/** Abre o drawer de detalhes do agendamento na agenda do dia. */
async function openDetails(page: Page, scenario: Scenario = {}): Promise<void> {
  await page.clock.setFixedTime(new Date(scenario.now ?? BEFORE_START));
  await stubAgenda(page, [{ ...APPOINTMENT, ...(scenario.appointment ?? {}) }]);
  await page.goto("/appointments");
  await dayView(page).click();
  await agendaBlock(page).click();
  await expect(detailsDrawer(page)).toBeVisible();
}

/** Sessão com um papel do stub (o token codifica o papel para o GET /me). */
async function openDetailsAs(
  page: Page,
  context: BrowserContext,
  role: Role,
  scenario: Scenario = {},
): Promise<void> {
  await seedAuth(context, { role });
  await openDetails(page, scenario);
}

/** Abre a agenda do dia sem interagir com nenhum agendamento. */
async function openAgenda(page: Page, scenario: Scenario = {}): Promise<void> {
  await page.clock.setFixedTime(new Date(scenario.now ?? BEFORE_START));
  await stubAgenda(page, [{ ...APPOINTMENT, ...(scenario.appointment ?? {}) }]);
  await page.goto("/appointments");
  await dayView(page).click();
  await expect(agendaBlock(page)).toBeVisible();
}

async function openAgendaAs(
  page: Page,
  context: BrowserContext,
  role: Role,
  scenario: Scenario = {},
): Promise<void> {
  await seedAuth(context, { role });
  await openAgenda(page, scenario);
}

const dayView = (page: Page): Locator =>
  page.getByRole("button", { name: "Dia", exact: true });

const newAppointmentButton = (page: Page): Locator =>
  page.getByRole("button", { name: "Novo agendamento" });

const freeSlots = (page: Page): Locator =>
  page.getByRole("button", { name: "Criar agendamento neste horário" });

/** Célula livre da linha de uma hora específica (coluna única do stub). */
const freeSlotAt = (page: Page, hour: string): Locator =>
  page.getByText(hour, { exact: true }).locator("xpath=following-sibling::button[1]");

const createDrawer = (page: Page): Locator =>
  page.getByRole("dialog").filter({ has: page.getByRole("heading", { name: "Novo agendamento" }) });

/** Sessão que o backend não identifica: nem cookie de renovação para salvá-la. */
async function seedUnidentifiedSession(context: BrowserContext): Promise<void> {
  await context.addCookies([
    { name: "access_token", value: "e2e.desconhecido", domain: "localhost", path: "/" },
  ]);
}

/**
 * Chega à agenda por link com o perfil recusado por permissão no meio do caminho.
 * Trocar de segmento não re-renderiza o layout, então quem decide aqui é a página.
 */
async function openAgendaWithForbiddenProfile(
  page: Page,
  context: BrowserContext,
): Promise<void> {
  await seedAuth(context, { role: "admin" });
  await page.clock.setFixedTime(new Date(BEFORE_START));
  await stubAgenda(page, [APPOINTMENT]);
  await page.goto("/dashboard");

  const agendaLink = page
    .getByRole("complementary")
    .getByRole("link", { name: "Agenda", exact: true });
  await expect(agendaLink).toBeVisible();

  await context.addCookies([
    {
      name: "access_token",
      value: accessTokenFor("admin", "me-forbidden"),
      domain: "localhost",
      path: "/",
    },
  ]);
  await agendaLink.click();
}

// ---------------------------------------------------------------------------
// Quem pode editar
// ---------------------------------------------------------------------------

test.describe("papel do usuário", () => {
  for (const role of ["admin", "owner", "receptionist"] as const) {
    test(`${role} vê o botão Editar num agendamento futuro e aberto`, async ({ page, context }) => {
      await openDetailsAs(page, context, role);

      await expect(editButton(page)).toBeVisible();
    });
  }

  test("cliente sequer acessa a agenda da clínica", async ({ page, context }) => {
    await seedAuth(context, { role: "client" });

    await page.goto("/appointments");

    await expect(page).toHaveURL(/\/portal/);
  });
});

// ---------------------------------------------------------------------------
// Perfil sem papel conhecido: a agenda não abre, nem para ler nem para escrever
// ---------------------------------------------------------------------------

test.describe("perfil recusado por permissão no meio da navegação", () => {
  test("a agenda não abre a grade nem oferece escrita quando as permissões não puderam ser lidas", async ({
    page,
    context,
  }) => {
    await openAgendaWithForbiddenProfile(page, context);

    await expect(
      page.getByRole("heading", { name: "Não conseguimos confirmar seu acesso", exact: true }),
    ).toBeVisible();
    // Nada da agenda da clínica: mostrar paciente, procedimento e horário com as
    // permissões ilegíveis é expor dado sem autorização verificada.
    await expect.soft(agendaBlock(page)).toHaveCount(0);
    await expect.soft(page.getByText("Limpeza de Pele")).toHaveCount(0);
    await expect.soft(detailsDrawer(page)).toHaveCount(0);
    // E nenhuma porta de escrita, que só renderia um 403 em toast.
    await expect.soft(newAppointmentButton(page)).toHaveCount(0);
    await expect.soft(freeSlots(page)).toHaveCount(0);
    await expect.soft(editButton(page)).toHaveCount(0);
    await expect.soft(createDrawer(page)).toHaveCount(0);
  });
});

test.describe("sessão que o backend não identifica", () => {
  test("não chega a abrir a agenda: termina no login", async ({ page, context }) => {
    await seedUnidentifiedSession(context);
    await page.clock.setFixedTime(new Date(BEFORE_START));
    await stubAgenda(page, [APPOINTMENT]);

    await page.goto("/appointments");

    // Sessão sem dono não rende agenda em modo leitura: sem refresh token não há o
    // que renovar, e o desfecho é refazer o login.
    await expect(page).toHaveURL(/\/login$/);
    await expect.soft(agendaBlock(page)).toHaveCount(0);
    await expect.soft(newAppointmentButton(page)).toHaveCount(0);
  });
});

// ---------------------------------------------------------------------------
// Status do agendamento
// ---------------------------------------------------------------------------

test.describe("status do agendamento", () => {
  test.beforeEach(async ({ context }) => {
    await seedAuth(context, { role: "admin" });
  });

  for (const [label, status] of [
    ["cancelado", "cancelled"],
    ["concluído", "completed"],
    ["em atendimento", "in_progress"],
    ["falta do paciente", "no_show"],
  ] as const) {
    test(`agendamento ${label} não oferece o botão Editar`, async ({ page }) => {
      await openDetails(page, { appointment: { status } });

      await expect(editButton(page)).toBeHidden();
    });
  }

  test("agendamento pendente oferece o botão Editar", async ({ page }) => {
    await openDetails(page, { appointment: { status: "pending" } });

    await expect(editButton(page)).toBeVisible();
  });

  test("agendamento confirmado oferece o botão Editar", async ({ page }) => {
    await openDetails(page, { appointment: { status: "confirmed" } });

    await expect(editButton(page)).toBeVisible();
  });

  test("o botão Editar de um agendamento aberto abre a edição", async ({ page }) => {
    await openDetails(page);

    await editButton(page).click();

    await expect(
      page.getByRole("dialog").getByRole("heading", { name: "Editar agendamento" }),
    ).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Horário de início
// ---------------------------------------------------------------------------

test.describe("agendamento que já começou", () => {
  test.beforeEach(async ({ context }) => {
    await seedAuth(context, { role: "admin" });
  });

  test("um minuto antes do início ainda oferece o botão Editar", async ({ page }) => {
    await openDetails(page, { now: "2026-08-03T13:59:00Z" });

    await expect(editButton(page)).toBeVisible();
  });

  test("um minuto depois do início não oferece mais o botão Editar", async ({ page }) => {
    await openDetails(page, { now: "2026-08-03T14:01:00Z" });

    await expect(editButton(page)).toBeHidden();
  });

  test("agendamento em curso (iniciado e não encerrado) não oferece Editar", async ({ page }) => {
    await openDetails(page, { now: "2026-08-03T14:30:00Z" });

    await expect(editButton(page)).toBeHidden();
  });

  test("agendamento em curso ainda oferece Iniciar atendimento", async ({ page }) => {
    await openDetails(page, { now: "2026-08-03T14:30:00Z" });

    await expect(
      detailsDrawer(page).getByRole("button", { name: "Iniciar atendimento" }),
    ).toBeVisible();
  });

  test("agendamento em curso ainda oferece Cancelar", async ({ page }) => {
    await openDetails(page, { now: "2026-08-03T14:30:00Z" });

    await expect(
      detailsDrawer(page).getByRole("button", { name: "Cancelar agendamento", exact: true }),
    ).toBeVisible();
  });

  test("agendamento já encerrado não oferece o botão Editar", async ({ page }) => {
    await openDetails(page, { now: "2026-08-03T16:00:00Z" });

    await expect(editButton(page)).toBeHidden();
  });

  test("agendamento sem hora de término já iniciado não oferece Editar", async ({ page }) => {
    await openDetails(page, { now: "2026-08-03T14:30:00Z", appointment: { ends_at: null } });

    await expect(editButton(page)).toBeHidden();
  });

  test("agendamento futuro sem hora de término oferece o botão Editar", async ({ page }) => {
    await openDetails(page, { appointment: { ends_at: null } });

    await expect(editButton(page)).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Criação de agendamento — gateada pelo mesmo papel
// ---------------------------------------------------------------------------

test.describe("criação de agendamento", () => {
  for (const role of ["admin", "owner", "receptionist"] as const) {
    test(`${role} vê o botão Novo agendamento no cabeçalho da agenda`, async ({
      page,
      context,
    }) => {
      await openAgendaAs(page, context, role);

      await expect(newAppointmentButton(page)).toBeVisible();
    });

    test(`${role} encontra as células livres da grade como botão de criação`, async ({
      page,
      context,
    }) => {
      await openAgendaAs(page, context, role);

      // 08h–18h (11 linhas) menos a linha das 10:00, ocupada pelo agendamento.
      await expect(freeSlots(page)).toHaveCount(10);
    });
  }

});

// ---------------------------------------------------------------------------
// Criação a partir da grade continua funcionando para quem pode criar
// ---------------------------------------------------------------------------

test.describe("criação a partir da célula livre (recepção)", () => {
  test.beforeEach(async ({ page, context }) => {
    await openAgendaAs(page, context, "receptionist");
  });

  test("clicar numa célula livre abre o drawer de criação", async ({ page }) => {
    await freeSlotAt(page, "11:00").click();

    await expect(createDrawer(page)).toBeVisible();
  });

  test("o drawer de criação vem com o horário da linha clicada", async ({ page }) => {
    await freeSlotAt(page, "11:00").click();

    await expect(page.getByLabel("Horário *")).toHaveValue("11:00");
  });

  test("o drawer de criação vem com a data do dia exibido", async ({ page }) => {
    await freeSlotAt(page, "11:00").click();

    await expect(page.getByLabel("Data *")).toHaveValue("2026-08-03");
  });

  test("o drawer de criação vem com o profissional da coluna clicada", async ({ page }) => {
    await freeSlotAt(page, "11:00").click();
    // O select de profissional só exibe o rótulo depois que a lista do
    // procedimento carrega — escolher o procedimento revela o prefill.
    await createDrawer(page)
      .getByRole("combobox")
      .filter({ hasText: /^Selecione o procedimento$/ })
      .click();
    await page.getByRole("option", { name: "Limpeza de Pele (60min)" }).click();

    await expect(
      createDrawer(page).getByRole("combobox").filter({ hasText: /^Dra\. E2E$/ }),
    ).toBeVisible();
  });

  test("o botão do cabeçalho abre o drawer de criação sem horário pré-preenchido", async ({
    page,
  }) => {
    await newAppointmentButton(page).click();

    await expect(page.getByLabel("Horário *")).toHaveValue("");
  });
});

// ---------------------------------------------------------------------------
// Leitura da agenda negada pela API (403)
// ---------------------------------------------------------------------------

const AGENDA_PATH = "/api/proxy/api/v1/appointments";

const accessDeniedTitle = (page: Page): Locator =>
  page.getByRole("heading", { name: "Sem permissão de acesso" });

/**
 * Carrega a agenda contra o stub (sem override de rota), para que o gating por
 * papel da API seja de fato exercido.
 */
async function loadAgendaFromApi(page: Page, context: BrowserContext, role: Role): Promise<void> {
  await seedAuth(context, { role });
  await page.clock.setFixedTime(new Date(BEFORE_START));
  await page.goto("/appointments");
}

/** Conta as requisições de listagem da agenda disparadas pelo navegador. */
test.describe("agenda negada pela API", () => {
  test("exibe o aviso de falta de permissão", async ({ page, context }) => {
    await loadAgendaFromApi(page, context, "professional");

    await expect(accessDeniedTitle(page)).toBeVisible();
  });

  test("explica que o perfil não tem acesso à agenda", async ({ page, context }) => {
    await loadAgendaFromApi(page, context, "professional");

    await expect(
      page.getByText(
        "Seu perfil não tem acesso à agenda da clínica. Fale com um administrador se precisar dele.",
      ),
    ).toBeVisible();
  });

  test("mantém o título da página para dar contexto", async ({ page, context }) => {
    await loadAgendaFromApi(page, context, "professional");

    await expect(page.getByRole("heading", { name: "Agenda" })).toBeVisible();
  });

  test("não renderiza a grade de horários", async ({ page, context }) => {
    await loadAgendaFromApi(page, context, "professional");
    await expect(accessDeniedTitle(page)).toBeVisible();

    await expect(page.getByText("08:00", { exact: true })).toHaveCount(0);
  });

  test("não renderiza a legenda de status", async ({ page, context }) => {
    await loadAgendaFromApi(page, context, "professional");
    await expect(accessDeniedTitle(page)).toBeVisible();

    await expect(
      page.getByRole("group", { name: "Legenda dos status da agenda" }),
    ).toHaveCount(0);
  });

  test("não renderiza a barra de navegação por dia", async ({ page, context }) => {
    await loadAgendaFromApi(page, context, "professional");
    await expect(accessDeniedTitle(page)).toBeVisible();

    await expect(page.getByRole("button", { name: "Hoje" })).toHaveCount(0);
  });

  test("não oferece nenhuma porta de escrita da agenda", async ({ page, context }) => {
    await loadAgendaFromApi(page, context, "professional");
    await expect(accessDeniedTitle(page)).toBeVisible();

    await expect.soft(newAppointmentButton(page)).toHaveCount(0);
    await expect.soft(freeSlots(page)).toHaveCount(0);
    await expect.soft(createDrawer(page)).toHaveCount(0);
    await expect.soft(editButton(page)).toHaveCount(0);
    await expect.soft(detailsDrawer(page)).toHaveCount(0);
  });

  test("não dispara os lookups restritos ao papel de agendamento", async ({ page, context }) => {
    const requested: string[] = [];
    page.on("request", (request) => {
      const url = new URL(request.url());
      if (url.pathname.startsWith("/api/proxy/api/v1/")) requested.push(url.pathname + url.search);
    });

    await loadAgendaFromApi(page, context, "professional");
    await expect(accessDeniedTitle(page)).toBeVisible();

    const professionalsLookup = (paths: string[]) =>
      paths.filter((p) => p.startsWith("/api/proxy/api/v1/professionals"));
    const windowInDays = (path: string) => {
      const params = new URLSearchParams(path.slice(path.indexOf("?")));
      const date = params.get("date");
      const to = params.get("to");

      if (!date || !to) return 0;

      return (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${date}T00:00:00Z`)) / 86_400_000;
    };
    const inReviewLookup = (paths: string[]) =>
      paths.filter((p) => p.startsWith(`${AGENDA_PATH}?`) && windowInDays(p) > 7);
    const agendaOfTheDay = (paths: string[]) =>
      paths.filter((p) => p.startsWith(`${AGENDA_PATH}?`) && windowInDays(p) <= 7);

    expect.soft(agendaOfTheDay(requested)).toHaveLength(1);
    expect.soft(professionalsLookup(requested)).toHaveLength(0);
    expect.soft(inReviewLookup(requested)).toHaveLength(0);

    await switchAuth(context, { role: "receptionist" });
    requested.length = 0;
    await page.goto("/appointments");
    await expect(page.getByText("08:00", { exact: true })).toBeVisible();

    expect.soft(professionalsLookup(requested)).toHaveLength(1);
    expect.soft(inReviewLookup(requested)).toHaveLength(1);
  });

  test("não afirma que o dia está sem agendamentos", async ({ page, context }) => {
    await loadAgendaFromApi(page, context, "professional");
    await expect(accessDeniedTitle(page)).toBeVisible();

    // Falta de acesso não pode ser lida como "não há nada agendado hoje".
    await expect(page.getByText("Sem agendamentos")).toHaveCount(0);
  });

  test("não repete a requisição negada", async ({ page, context }) => {
    await loadAgendaFromApi(page, context, "professional");
    await expect(accessDeniedTitle(page)).toBeVisible();

    const retried = await page
      .waitForRequest(
        (r) => r.method() === "GET" && new URL(r.url()).pathname === AGENDA_PATH,
        { timeout: 3000 },
      )
      .then(() => true)
      .catch(() => false);

    expect(retried).toBe(false);
  });

  test("papel autorizado carrega a agenda pela mesma rota", async ({ page, context }) => {
    await loadAgendaFromApi(page, context, "receptionist");

    await expect(page.getByText("08:00", { exact: true })).toBeVisible();
  });

  test("papel autorizado não vê o aviso de falta de permissão", async ({ page, context }) => {
    await loadAgendaFromApi(page, context, "receptionist");
    await expect(page.getByText("08:00", { exact: true })).toBeVisible();

    await expect(accessDeniedTitle(page)).toHaveCount(0);
  });
});

test.describe("agenda que falha por outro motivo", () => {
  async function loadAgendaWithServerError(page: Page, context: BrowserContext): Promise<void> {
    await seedAuth(context, { role: "admin" });
    await page.route(
      (url) => url.pathname === AGENDA_PATH,
      async (route) => {
        if (route.request().method() !== "GET") return route.fallback();
        await route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify({ error: true, code: "SERVER_ERROR", message: "Erro interno." }),
        });
      },
    );
    await page.clock.setFixedTime(new Date(BEFORE_START));
    await page.goto("/appointments");
  }

  test("uma falha de servidor não vira aviso de falta de permissão", async ({ page, context }) => {
    await loadAgendaWithServerError(page, context);
    await expect(page.getByRole("button", { name: "Hoje" })).toBeVisible();

    await expect(accessDeniedTitle(page)).toHaveCount(0);
  });

  test("uma falha de servidor mantém a barra de navegação da agenda", async ({ page, context }) => {
    await loadAgendaWithServerError(page, context);

    await expect(page.getByRole("button", { name: "Hoje" })).toBeVisible();
  });
});
