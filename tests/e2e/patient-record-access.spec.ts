import { expect, test, type BrowserContext, type Locator, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { IDS, type Role } from "./stub/fixtures";

const PROFILE_URL = `/patients/${IDS.client}`;
const RECORDS_URL = `/patients/${IDS.client}/records`;
const TIMELINE_PATH = `/api/proxy/api/v1/clients/${IDS.client}/timeline`;
const CLIENT_PATH = `/api/proxy/api/v1/clients/${IDS.client}`;
const CLIENT_APPOINTMENTS_PATH = `/api/proxy/api/v1/clients/${IDS.client}/appointments`;

const RECORD_ROLES = ["owner", "admin", "professional"] as const;

const openRecordLink = (page: Page): Locator =>
  page.getByRole("link", { name: "Abrir prontuário" });

const backToPatientLink = (page: Page): Locator =>
  page.getByRole("link", { name: "Voltar para o paciente" });

const activePanel = (page: Page): Locator => page.getByRole("tabpanel");

const timelineErrorTitle = (page: Page): Locator =>
  page.getByRole("heading", { name: "Não foi possível carregar o histórico" });

async function stubTimelineStatus(
  page: Page,
  status: number,
): Promise<{ readonly calls: () => number }> {
  let calls = 0;

  await page.route(
    (url) => url.pathname === TIMELINE_PATH,
    async (route) => {
      if (route.request().method() !== "GET") return route.fallback();
      calls += 1;
      await route.fulfill({
        status,
        contentType: "application/json",
        body: JSON.stringify({
          error: true,
          code: status === 404 ? "NOT_FOUND" : "SERVER_ERROR",
          message: status === 404 ? "Cliente não encontrado." : "Erro interno.",
        }),
      });
    },
  );

  return { calls: () => calls };
}

async function stubTimeline(page: Page, entries: unknown[]): Promise<void> {
  await page.route(
    (url) => url.pathname === TIMELINE_PATH,
    async (route) => {
      if (route.request().method() !== "GET") return route.fallback();
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: entries,
          meta: { current_page: 1, last_page: 1, per_page: 20, total: entries.length },
        }),
      });
    },
  );
}

async function openProfile(page: Page, context: BrowserContext, role: Role): Promise<void> {
  await seedAuth(context, { role });
  await page.goto(PROFILE_URL);
  await expect(page.getByRole("heading", { name: "Paciente E2E" })).toBeVisible();
}

test.describe("perfil do paciente — caminho para o prontuário", () => {
  for (const role of RECORD_ROLES) {
    test(`${role} vê a ação de abrir o prontuário do paciente`, async ({ page, context }) => {
      await openProfile(page, context, role);

      await expect(openRecordLink(page)).toBeVisible();
      await expect(openRecordLink(page)).toHaveAttribute("href", RECORDS_URL);
    });
  }

  test("a ação abre o prontuário daquele paciente e a volta devolve ao perfil", async ({
    page,
    context,
  }) => {
    await openProfile(page, context, "admin");

    await openRecordLink(page).click();

    await expect(page).toHaveURL(new RegExp(`${RECORDS_URL}$`));
    await expect(page.getByRole("heading", { level: 1, name: "Paciente E2E" })).toBeVisible();
    await expect(page.getByRole("tab", { name: /Histórico\s*3/ })).toBeVisible();

    await backToPatientLink(page).click();

    await expect(page).toHaveURL(new RegExp(`${PROFILE_URL}$`));
    await expect(page.getByRole("heading", { name: "Paciente E2E" })).toBeVisible();
  });

  test("recepcionista não alcança o prontuário pelo perfil, que segue completo no resto", async ({
    page,
    context,
  }) => {
    await openProfile(page, context, "receptionist");

    await expect(openRecordLink(page)).toHaveCount(0);
    await expect.soft(page.getByRole("tab", { name: /Histórico\s*3/ })).toHaveCount(0);
    await expect.soft(page.getByText("Microagulhamento", { exact: true })).toHaveCount(0);

    await expect.soft(activePanel(page).getByText("paciente@luxclin.app.br")).toBeVisible();
    await expect.soft(activePanel(page).getByText("000.000.000-00")).toBeVisible();

    await expect.soft(page.getByRole("tab", { name: "Dados cadastrais" })).toBeVisible();
    await page.getByRole("tab", { name: /Agendamentos/ }).click();

    const appointments = activePanel(page).getByRole("listitem");
    await expect(appointments).toHaveCount(3);
    await expect.soft(appointments.last()).toContainText("Limpeza de Pele");
    await expect.soft(appointments.last()).toContainText("Concluído");
    await expect.soft(activePanel(page).getByRole("list")).toHaveCount(1);
  });
});

test.describe("perfil do paciente — card de identificação", () => {
  test("campo não informado ganha um texto próprio e o e-mail ausente é omitido", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.route(
      (url) => url.pathname === CLIENT_PATH,
      async (route) => {
        if (route.request().method() !== "GET") return route.fallback();
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            data: {
              id: IDS.client,
              full_name: "Paciente Sem Dados",
              cpf: null,
              phone: null,
              email: null,
              birth_date: null,
              age: null,
              gender: null,
              notes: null,
              guardian_name: null,
              guardian_cpf: null,
              is_active: true,
              created_at: "2026-08-01T12:00:00",
              updated_at: "2026-08-01T12:00:00",
            },
          }),
        });
      },
    );

    await page.goto(PROFILE_URL);
    await expect(page.getByRole("heading", { name: "Paciente Sem Dados" })).toBeVisible();

    const metadata = page.getByText("CPF não informado").locator("xpath=..");
    await expect.soft(metadata.getByText("Idade não informada")).toBeVisible();
    await expect.soft(metadata.getByText("Telefone não informado")).toBeVisible();
    await expect.soft(metadata.getByText(/^Paciente desde /)).toBeVisible();
    await expect(metadata.locator("> *")).toHaveCount(4);
  });

  test("a contagem ao lado de Agendamentos vem do total do paciente", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await page.route(
      (url) => url.pathname === CLIENT_APPOINTMENTS_PATH,
      async (route) => {
        if (route.request().method() !== "GET") return route.fallback();
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            data: [
              {
                id: IDS.appointment,
                status: "completed",
                starts_at: "2026-07-01T09:00:00",
                ends_at: "2026-07-01T10:00:00",
                price: "150.00",
                procedure: { id: IDS.procedure, name: "Limpeza de Pele" },
                professional: { id: IDS.professional, name: "Dra. E2E" },
              },
            ],
            meta: { current_page: 1, last_page: 3, per_page: 1, total: 12 },
          }),
        });
      },
    );

    await page.goto(PROFILE_URL);

    await expect(page.getByRole("tab", { name: /Agendamentos\s*12/ })).toBeVisible();
  });
});

test.describe("prontuário — acesso pela URL", () => {
  for (const role of RECORD_ROLES) {
    test(`${role} abre o prontuário pela URL e vê o histórico`, async ({ page, context }) => {
      await seedAuth(context, { role });

      await page.goto(RECORDS_URL);

      await expect(page.getByRole("tab", { name: /Histórico\s*3/ })).toBeVisible();
    });
  }

  test("recepcionista recebe o acesso negado, sem registro clínico e com saída para o perfil", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "receptionist" });
    const timeline = await stubTimelineStatus(page, 500);

    await page.goto(RECORDS_URL);

    await expect(page.getByText("Sem permissão de acesso")).toBeVisible();
    await expect.soft(page.getByText(/não tem acesso ao prontuário/i)).toBeVisible();
    await expect.soft(page.getByRole("article")).toHaveCount(0);
    await expect.soft(page.getByRole("tab", { name: /Histórico\s*3/ })).toHaveCount(0);

    const requested = await page
      .waitForRequest(
        (req) => new URL(req.url()).pathname === TIMELINE_PATH && req.method() === "GET",
        { timeout: 2000 },
      )
      .then(() => true)
      .catch(() => false);

    expect.soft(requested).toBe(false);
    expect.soft(timeline.calls()).toBe(0);

    await backToPatientLink(page).click();

    await expect(page).toHaveURL(new RegExp(`${PROFILE_URL}$`));
    await expect(page.getByRole("heading", { name: "Paciente E2E" })).toBeVisible();
  });

  test("o agendamento na URL não contorna o bloqueio da recepcionista", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "receptionist" });

    await page.goto(`${RECORDS_URL}?appointment=${IDS.appointment}`);

    await expect(page.getByText("Sem permissão de acesso")).toBeVisible();
    await expect(page.getByRole("button", { name: "Prontuário" })).toHaveCount(0);
  });

  test("sessão que o backend não identifica termina no login, sem revelar o prontuário", async ({
    page,
    context,
  }) => {
    await context.addCookies([
      { name: "access_token", value: "e2e.desconhecido", domain: "localhost", path: "/" },
    ]);

    await page.goto(RECORDS_URL);

    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("button", { name: "Entrar" })).toBeVisible();
    await expect.soft(page.getByText("Sem permissão de acesso")).toHaveCount(0);
    await expect.soft(page.getByRole("heading", { name: "Prontuário do paciente" })).toHaveCount(0);
    const jar = await context.cookies();
    expect(jar.map((cookie) => cookie.name)).not.toContain("access_token");
  });
});

test.describe("prontuário — paciente fora do alcance do profissional", () => {
  test("o paciente fora de alcance é avisado como não encontrado, sem repetir a consulta", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "professional" });
    const timeline = await stubTimelineStatus(page, 404);

    await page.goto(RECORDS_URL);

    await expect(page.getByText("Paciente não encontrado")).toBeVisible();
    await expect.soft(page.getByText(/entre os pacientes que você já atendeu/i)).toBeVisible();
    await expect.soft(timelineErrorTitle(page)).toHaveCount(0);
    await expect.soft(page.getByText("Nenhum atendimento registrado ainda")).toHaveCount(0);
    await expect.soft(page.getByRole("article")).toHaveCount(0);

    const repeated = await page
      .waitForRequest(
        (req) => new URL(req.url()).pathname === TIMELINE_PATH && req.method() === "GET",
        { timeout: 2000 },
      )
      .then(() => true)
      .catch(() => false);

    expect.soft(repeated).toBe(false);
    expect(timeline.calls()).toBe(1);
  });

  test("uma falha do servidor é tentada de novo e não vira paciente inexistente", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "professional" });
    const timeline = await stubTimelineStatus(page, 500);

    await page.goto(RECORDS_URL);

    await expect(timelineErrorTitle(page)).toBeVisible();
    await expect.soft(page.getByText("Paciente não encontrado")).toHaveCount(0);
    expect(timeline.calls()).toBe(2);
  });

  test("paciente alcançável e sem atendimentos continua no estado vazio", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "professional" });
    await stubTimeline(page, []);

    await page.goto(RECORDS_URL);

    await expect(page.getByText("Nenhum atendimento registrado ainda")).toBeVisible();
    await expect(page.getByText("Paciente não encontrado")).toHaveCount(0);
  });
});
