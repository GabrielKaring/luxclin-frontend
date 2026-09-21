import { expect, test, type BrowserContext, type Locator, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { IDS, accessTokenFor, type Role } from "./stub/fixtures";

const NOW = "2026-08-03T12:00:00Z";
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

/** Fixa a listagem da agenda do dia, independente do papel do usuário. */
async function stubAgenda(page: Page, appointment: Record<string, unknown>): Promise<void> {
  await page.route(
    (url) => url.pathname === "/api/proxy/api/v1/appointments",
    async (route) => {
      if (route.request().method() !== "GET") return route.fallback();
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: [{ ...APPOINTMENT, ...appointment }] }),
      });
    },
  );
}

const agendaBlock = (page: Page): Locator =>
  page.getByRole("button", { name: /10:00.*Paciente E2E/ });

const detailsDrawer = (page: Page): Locator =>
  page.getByRole("dialog").filter({ has: page.getByRole("heading", { name: "Paciente E2E" }) });

const recordButton = (page: Page): Locator =>
  detailsDrawer(page).getByRole("link", { name: "Prontuário" });

/** Abre o drawer de detalhes do agendamento com um status e um papel dados. */
async function openDetails(
  page: Page,
  context: BrowserContext,
  opts: { role?: Role; status?: string; seedSession?: () => Promise<void> } = {},
): Promise<void> {
  if (opts.seedSession) await opts.seedSession();
  else await seedAuth(context, { role: opts.role ?? "admin" });

  await page.clock.setFixedTime(new Date(NOW));
  await stubAgenda(page, { status: opts.status ?? "completed" });
  await page.goto("/appointments");
  await agendaBlock(page).click();
  await expect(detailsDrawer(page)).toBeVisible();
}

// ---------------------------------------------------------------------------
// Status que liberam a entrada pelo agendamento
// ---------------------------------------------------------------------------

test.describe("entrada pelo agendamento — status", () => {
  for (const [label, status] of [
    ["em atendimento", "in_progress"],
    ["concluído", "completed"],
  ] as const) {
    test(`agendamento ${label} oferece o botão Prontuário`, async ({ page, context }) => {
      await openDetails(page, context, { status });

      await expect(recordButton(page)).toBeVisible();
    });
  }

  for (const [label, status] of [
    ["pendente", "pending"],
    ["confirmado", "confirmed"],
    ["cancelado", "cancelled"],
    ["falta do paciente", "no_show"],
  ] as const) {
    test(`agendamento ${label} não oferece o botão Prontuário`, async ({ page, context }) => {
      await openDetails(page, context, { status });

      await expect(recordButton(page)).toBeHidden();
    });
  }
});

// ---------------------------------------------------------------------------
// Papéis com permissão de prontuário
// ---------------------------------------------------------------------------

test.describe("entrada pelo agendamento — papel do usuário", () => {
  for (const role of ["owner", "admin"] as const) {
    test(`${role} vê o botão Prontuário num agendamento concluído`, async ({ page, context }) => {
      await openDetails(page, context, { role });

      await expect(recordButton(page)).toBeVisible();
    });
  }

  test("o profissional alcança o prontuário pela tela, não pela agenda", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "professional" });
    await page.clock.setFixedTime(new Date(NOW));

    await page.goto("/appointments");
    await expect(page.getByRole("heading", { name: "Sem permissão de acesso" })).toBeVisible();
    await expect.soft(agendaBlock(page)).toHaveCount(0);
    await expect.soft(detailsDrawer(page)).toHaveCount(0);

    await page.goto(`/patients/${IDS.client}/records?appointment=${IDS.appointment}`);

    await expect(page.getByRole("heading", { level: 1, name: "Paciente E2E" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Prontuário" })).toBeEnabled();
  });

  test("recepcionista não vê o botão Prontuário num agendamento concluído", async ({
    page,
    context,
  }) => {
    await openDetails(page, context, { role: "receptionist" });

    await expect(recordButton(page)).toBeHidden();
  });

  test("recepcionista continua enxergando os dados do agendamento", async ({ page, context }) => {
    await openDetails(page, context, { role: "receptionist" });

    await expect(detailsDrawer(page).getByText("Limpeza de Pele")).toBeVisible();
  });

  test("cliente sequer alcança a agenda da clínica", async ({ page, context }) => {
    await seedAuth(context, { role: "client" });

    await page.goto("/appointments");

    await expect(page).toHaveURL(/\/portal/);
  });

  test("perfil recusado por permissão a caminho da agenda não abre entrada nenhuma para o prontuário", async ({
    page,
    context,
  }) => {
    // Chegar por link não re-renderiza o layout, então quem decide é a página — e
    // sem conseguir ler as permissões ela não tem como oferecer o prontuário: não
    // há grade, não há painel, não há botão.
    await seedAuth(context, { role: "admin" });
    await page.clock.setFixedTime(new Date(NOW));
    await stubAgenda(page, { status: "completed" });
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

    await expect(
      page.getByRole("heading", { name: "Não conseguimos confirmar seu acesso", exact: true }),
    ).toBeVisible();
    await expect.soft(agendaBlock(page)).toHaveCount(0);
    await expect.soft(detailsDrawer(page)).toHaveCount(0);
    await expect.soft(recordButton(page)).toHaveCount(0);
    // Nem por URL: a rota do prontuário responde o mesmo com o perfil recusado.
    await page.goto(`/patients/${IDS.client}/records?appointment=${IDS.appointment}`);
    await expect(
      page.getByRole("heading", { name: "Não conseguimos confirmar seu acesso", exact: true }),
    ).toBeVisible();
  });

  test("sessão que o backend não identifica não chega à agenda", async ({ page, context }) => {
    await context.addCookies([
      { name: "access_token", value: "e2e.desconhecido", domain: "localhost", path: "/" },
    ]);
    await page.clock.setFixedTime(new Date(NOW));
    await stubAgenda(page, { status: "completed" });

    await page.goto("/appointments");

    await expect(page).toHaveURL(/\/login$/);
    await expect.soft(agendaBlock(page)).toHaveCount(0);
  });
});

// ---------------------------------------------------------------------------
// Destino da navegação
// ---------------------------------------------------------------------------

test.describe("entrada pelo agendamento — navegação", () => {
  test("o botão leva ao prontuário do paciente identificando apenas o agendamento", async ({
    page,
    context,
  }) => {
    await openDetails(page, context, { status: "in_progress" });

    await recordButton(page).click();

    await expect(page).toHaveURL(
      `/patients/${IDS.client}/records?appointment=${IDS.appointment}`,
    );
  });

  test("o link do drawer não carrega o status do agendamento na query", async ({
    page,
    context,
  }) => {
    await openDetails(page, context, { status: "completed" });

    await expect(recordButton(page)).toHaveAttribute(
      "href",
      `/patients/${IDS.client}/records?appointment=${IDS.appointment}`,
    );
  });

  test("a tela de destino é o prontuário do paciente", async ({ page, context }) => {
    await openDetails(page, context, { status: "completed" });

    await recordButton(page).click();

    await expect(page.getByRole("heading", { level: 1, name: "Paciente E2E" })).toBeVisible();
  });

  test("a tela de destino chega com a ação de prontuário acionável", async ({ page, context }) => {
    await openDetails(page, context, { status: "completed" });

    await recordButton(page).click();

    await expect(page.getByRole("button", { name: "Prontuário" })).toBeEnabled();
  });
});

// ---------------------------------------------------------------------------
// O rodapé do drawer nos status não editáveis
// ---------------------------------------------------------------------------

test.describe("rodapé do drawer num agendamento já não editável", () => {
  test("oferece Fechar ao lado do Prontuário", async ({ page, context }) => {
    await openDetails(page, context, { status: "completed" });

    await expect(
      detailsDrawer(page).getByRole("button", { name: "Fechar", exact: true }),
    ).toBeVisible();
  });

  test("Fechar encerra o drawer", async ({ page, context }) => {
    await openDetails(page, context, { status: "completed" });

    await detailsDrawer(page).getByRole("button", { name: "Fechar", exact: true }).click();

    await expect(detailsDrawer(page)).toBeHidden();
  });

  test("não oferece Iniciar atendimento", async ({ page, context }) => {
    await openDetails(page, context, { status: "completed" });

    await expect(
      detailsDrawer(page).getByRole("button", { name: "Iniciar atendimento" }),
    ).toBeHidden();
  });

  test("não oferece Cancelar", async ({ page, context }) => {
    await openDetails(page, context, { status: "completed" });

    await expect(
      detailsDrawer(page).getByRole("button", { name: "Cancelar agendamento", exact: true }),
    ).toBeHidden();
  });

  test("não oferece Editar", async ({ page, context }) => {
    await openDetails(page, context, { status: "completed" });

    await expect(detailsDrawer(page).getByRole("button", { name: "Editar" })).toBeHidden();
  });

  test("um agendamento cancelado oferece Fechar mesmo sem o Prontuário", async ({
    page,
    context,
  }) => {
    await openDetails(page, context, { status: "cancelled" });

    await expect(
      detailsDrawer(page).getByRole("button", { name: "Fechar", exact: true }),
    ).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// O rodapé de um agendamento ainda acionável não regrediu
// ---------------------------------------------------------------------------

test.describe("rodapé do drawer num agendamento futuro e aberto", () => {
  test("continua oferecendo Editar", async ({ page, context }) => {
    await openDetails(page, context, { status: "confirmed" });

    await expect(detailsDrawer(page).getByRole("button", { name: "Editar" })).toBeVisible();
  });

  test("continua oferecendo Iniciar atendimento", async ({ page, context }) => {
    await openDetails(page, context, { status: "confirmed" });

    await expect(
      detailsDrawer(page).getByRole("button", { name: "Iniciar atendimento" }),
    ).toBeVisible();
  });

  test("continua oferecendo Cancelar", async ({ page, context }) => {
    await openDetails(page, context, { status: "confirmed" });

    await expect(
      detailsDrawer(page).getByRole("button", { name: "Cancelar agendamento", exact: true }),
    ).toBeVisible();
  });

  test("não oferece Fechar, que é do caso somente leitura", async ({ page, context }) => {
    await openDetails(page, context, { status: "confirmed" });

    await expect(
      detailsDrawer(page).getByRole("button", { name: "Fechar", exact: true }),
    ).toBeHidden();
  });
});

// ---------------------------------------------------------------------------
// Menu lateral
// ---------------------------------------------------------------------------

const sidebar = (page: Page): Locator => page.getByRole("navigation");

test.describe("menu lateral", () => {
  test.beforeEach(async ({ context }) => {
    await seedAuth(context, { role: "admin" });
  });

  test("exibe o item Procedimentos", async ({ page }) => {
    await page.goto("/dashboard");

    await expect(sidebar(page).getByRole("link", { name: "Procedimentos" })).toBeVisible();
  });

  test("não exibe mais um item chamado Prontuário", async ({ page }) => {
    await page.goto("/dashboard");

    await expect(sidebar(page).getByRole("link", { name: "Prontuário" })).toHaveCount(0);
  });

  test("o item Procedimentos aponta para o CRUD de procedimentos", async ({ page }) => {
    await page.goto("/dashboard");

    await expect(sidebar(page).getByRole("link", { name: "Procedimentos" })).toHaveAttribute(
      "href",
      "/procedures",
    );
  });

  test("clicar em Procedimentos abre a lista de procedimentos", async ({ page }) => {
    await page.goto("/dashboard");

    await sidebar(page).getByRole("link", { name: "Procedimentos" }).click();

    await expect(page).toHaveURL(/\/procedures$/);
    await expect(page.getByRole("heading", { name: "Limpeza de Pele" })).toBeVisible();
  });

  test("na tela de prontuário o menu segue sem um item Prontuário", async ({ page }) => {
    await page.goto(`/patients/${IDS.client}/records?appointment=${IDS.appointment}`);
    // A tela tem seu próprio botão "Prontuário" — o menu não pode ganhar um item
    // com esse nome por causa dele.
    await expect(page.getByRole("button", { name: "Prontuário" })).toBeVisible();

    await expect(sidebar(page).getByRole("link", { name: "Prontuário" })).toHaveCount(0);
  });
});

// ---------------------------------------------------------------------------
// A ação dentro da tela de prontuário depende só do agendamento na URL
// ---------------------------------------------------------------------------

test.describe("ação de prontuário dentro da tela", () => {
  test.beforeEach(async ({ context }) => {
    await seedAuth(context, { role: "admin" });
  });

  test("com o agendamento na URL a ação é oferecida acionável", async ({ page }) => {
    await page.goto(`/patients/${IDS.client}/records?appointment=${IDS.appointment}`);

    await expect(page.getByRole("button", { name: "Prontuário" })).toBeEnabled();
  });

  for (const [label, status] of [
    ["confirmado", "confirmed"],
    ["cancelado", "cancelled"],
    ["falta do paciente", "no_show"],
  ] as const) {
    test(`um status ${label} sobrando na query não desabilita a ação`, async ({ page }) => {
      await page.goto(
        `/patients/${IDS.client}/records?appointment=${IDS.appointment}&status=${status}`,
      );

      await expect(page.getByRole("button", { name: "Prontuário" })).toBeEnabled();
    });
  }

  test("sem agendamento na URL a tela não oferece a ação", async ({ page }) => {
    await page.goto(`/patients/${IDS.client}/records`);
    await expect(page.getByRole("heading", { level: 1, name: "Paciente E2E" })).toBeVisible();

    await expect(page.getByRole("button", { name: "Prontuário" })).toHaveCount(0);
  });
});
