import { expect, test, type BrowserContext, type Locator, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { IDS, type Role } from "./stub/fixtures";

const PROFILE_URL = `/patients/${IDS.client}`;
const RECORDS_URL = `/patients/${IDS.client}/records`;
const TIMELINE_PATH = `/api/proxy/api/v1/clients/${IDS.client}/timeline`;

const RECORD_ROLES = ["owner", "admin", "professional"] as const;

const recordTab = (page: Page): Locator => page.getByRole("tab", { name: "Histórico" });

const activePanel = (page: Page): Locator => page.getByRole("tabpanel");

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

/** Substitui a linha do tempo clínica do paciente por uma resposta fixa. */
async function stubTimeline(
  page: Page,
  entries: unknown[],
  status = 200,
): Promise<void> {
  await page.route(
    (url) => url.pathname === TIMELINE_PATH,
    async (route) => {
      if (route.request().method() !== "GET") return route.fallback();
      if (status !== 200) {
        return route.fulfill({
          status,
          contentType: "application/json",
          body: JSON.stringify({ error: true, code: "SERVER_ERROR", message: "Erro interno." }),
        });
      }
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

const timelineErrorTitle = (page: Page): Locator =>
  page.getByRole("heading", { name: "Não foi possível carregar o histórico" });

async function openProfile(page: Page, context: BrowserContext, role: Role): Promise<void> {
  await seedAuth(context, { role });
  await page.goto(PROFILE_URL);
  await expect(page.getByRole("heading", { name: "Paciente E2E" })).toBeVisible();
}

// ---------------------------------------------------------------------------
// A aba do perfil mostra o prontuário clínico
// ---------------------------------------------------------------------------

test.describe("perfil do paciente — aba Histórico", () => {
  test("a aba lista um atendimento por registro clínico do paciente", async ({
    page,
    context,
  }) => {
    await openProfile(page, context, "admin");

    await recordTab(page).click();

    await expect(activePanel(page).getByText("3 atendimento(s)")).toBeVisible();
    await expect(activePanel(page).getByRole("article")).toHaveCount(3);
  });

  test("a aba mostra um atendimento que só existe no prontuário, não na agenda do paciente", async ({
    page,
    context,
  }) => {
    await openProfile(page, context, "admin");

    await recordTab(page).click();

    // "Microagulhamento" tem registro clínico mas não está entre os
    // agendamentos do paciente: se aparecer, a aba lê mesmo o prontuário.
    await expect(
      activePanel(page).getByText("Microagulhamento", { exact: true }),
    ).toBeVisible();
  });

  test("a aba sinaliza a situação de cada registro clínico", async ({ page, context }) => {
    await openProfile(page, context, "admin");

    await recordTab(page).click();

    const entry = activePanel(page).getByRole("article").filter({ hasText: "Limpeza de Pele" });
    await expect(entry.getByText("Finalizado", { exact: true })).toBeVisible();
  });

  test("a aba consulta a linha do tempo clínica do paciente", async ({ page, context }) => {
    await openProfile(page, context, "admin");

    const request = page.waitForRequest(
      (req) => new URL(req.url()).pathname === TIMELINE_PATH && req.method() === "GET",
    );
    await recordTab(page).click();

    expect(new URL((await request).url()).pathname).toBe(TIMELINE_PATH);
  });

  test("a aba é somente leitura: não oferece ação de registrar prontuário", async ({
    page,
    context,
  }) => {
    await openProfile(page, context, "admin");

    await recordTab(page).click();
    await expect(activePanel(page).getByText("3 atendimento(s)")).toBeVisible();

    await expect(page.getByRole("button", { name: "Prontuário" })).toHaveCount(0);
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("paciente sem nenhum registro clínico vê o estado vazio na aba", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await stubTimeline(page, []);
    await page.goto(PROFILE_URL);

    await recordTab(page).click();

    await expect(page.getByText("Nenhum atendimento registrado ainda")).toBeVisible();
    await expect(activePanel(page).getByRole("article")).toHaveCount(0);
  });

  test("o estado vazio da aba não oferece botão de criação", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await stubTimeline(page, []);
    await page.goto(PROFILE_URL);

    await recordTab(page).click();
    await expect(page.getByText("Nenhum atendimento registrado ainda")).toBeVisible();

    await expect(activePanel(page).getByRole("button")).toHaveCount(0);
    await expect(activePanel(page).getByRole("link")).toHaveCount(0);
  });

  test("falha ao carregar o prontuário mostra o erro em vez de um histórico vazio", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await stubTimeline(page, [], 500);
    await page.goto(PROFILE_URL);

    await recordTab(page).click();

    await expect(timelineErrorTitle(page)).toBeVisible();
    await expect(page.getByText("Nenhum atendimento registrado ainda")).toHaveCount(0);
  });
});

// ---------------------------------------------------------------------------
// Quem enxerga a aba
// ---------------------------------------------------------------------------

test.describe("perfil do paciente — papel do usuário", () => {
  for (const role of RECORD_ROLES) {
    test(`${role} vê a aba Histórico no perfil`, async ({ page, context }) => {
      await openProfile(page, context, role);

      await expect(recordTab(page)).toBeVisible();
    });
  }

  test("recepcionista não recebe a aba Histórico", async ({ page, context }) => {
    await openProfile(page, context, "receptionist");

    await expect(recordTab(page)).toHaveCount(0);
  });

  test("recepcionista continua com as abas de cadastro e agendamentos", async ({
    page,
    context,
  }) => {
    await openProfile(page, context, "receptionist");

    await expect(page.getByRole("tab", { name: "Dados Cadastrais" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "Agendamentos" })).toBeVisible();
  });

  test("a aba de agendamentos segue funcionando para a recepcionista", async ({
    page,
    context,
  }) => {
    await openProfile(page, context, "receptionist");

    await page.getByRole("tab", { name: "Agendamentos" }).click();

    await expect(page.getByText("Limpeza de Pele")).toBeVisible();
    await expect(page.getByText("Concluído", { exact: true })).toBeVisible();
  });

  test("os dados cadastrais seguem visíveis para a recepcionista", async ({ page, context }) => {
    await openProfile(page, context, "receptionist");

    // Painel padrão do perfil: os dados cadastrais do paciente.
    await expect(activePanel(page).getByText("paciente@luxclin.app.br")).toBeVisible();
    await expect(activePanel(page).getByText("000.000.000-00")).toBeVisible();
  });

  test("sem a aba, a recepcionista não alcança a linha do tempo clínica pelo perfil", async ({
    page,
    context,
  }) => {
    await openProfile(page, context, "receptionist");

    await expect(page.getByText("3 atendimento(s)")).toHaveCount(0);
    await expect(page.getByText("Microagulhamento", { exact: true })).toHaveCount(0);
  });
});

// ---------------------------------------------------------------------------
// A rota do prontuário digitada à mão
// ---------------------------------------------------------------------------

test.describe("prontuário — acesso pela URL", () => {
  for (const role of RECORD_ROLES) {
    test(`${role} abre o prontuário pela URL e vê o histórico`, async ({ page, context }) => {
      await seedAuth(context, { role });

      await page.goto(RECORDS_URL);

      await expect(page.getByText("3 atendimento(s)")).toBeVisible();
    });
  }

  test("recepcionista recebe a tela de acesso negado", async ({ page, context }) => {
    await seedAuth(context, { role: "receptionist" });

    await page.goto(RECORDS_URL);

    await expect(page.getByText("Sem permissão de acesso")).toBeVisible();
  });

  test("a tela de acesso negado explica que o perfil não tem o prontuário", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "receptionist" });

    await page.goto(RECORDS_URL);

    await expect(page.getByText(/não tem acesso ao prontuário/i)).toBeVisible();
  });

  test("o acesso negado não vaza nenhum registro clínico do paciente", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "receptionist" });

    await page.goto(RECORDS_URL);
    await expect(page.getByText("Sem permissão de acesso")).toBeVisible();

    await expect(page.getByRole("article")).toHaveCount(0);
    await expect(page.getByText("3 atendimento(s)")).toHaveCount(0);
  });

  test("o acesso negado nem chega a consultar a linha do tempo clínica", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "receptionist" });
    const timeline = await stubTimelineStatus(page, 500);

    await page.goto(RECORDS_URL);
    await expect(page.getByText("Sem permissão de acesso")).toBeVisible();

    const requested = await page
      .waitForRequest(
        (req) => new URL(req.url()).pathname === TIMELINE_PATH && req.method() === "GET",
        { timeout: 2000 },
      )
      .then(() => true)
      .catch(() => false);

    expect(requested).toBe(false);
    expect(timeline.calls()).toBe(0);
  });

  test("o acesso negado não oferece a ação de registrar prontuário", async ({ page, context }) => {
    await seedAuth(context, { role: "receptionist" });

    await page.goto(`${RECORDS_URL}?appointment=${IDS.appointment}`);
    await expect(page.getByText("Sem permissão de acesso")).toBeVisible();

    await expect(page.getByRole("button", { name: "Prontuário" })).toHaveCount(0);
  });

  test("o agendamento na URL não contorna o bloqueio da recepcionista", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "receptionist" });

    await page.goto(`${RECORDS_URL}?appointment=${IDS.appointment}`);

    await expect(page.getByText("Sem permissão de acesso")).toBeVisible();
  });

  test("sessão que o backend não identifica termina no login, sem revelar o prontuário", async ({
    page,
    context,
  }) => {
    // Sessão sem dono não é papel sem permissão: negar o acesso deixava o usuário
    // numa tela sem saída, com uma sessão que só precisava ser refeita. Sem refresh
    // token no jar, não há o que renovar.
    await context.addCookies([
      { name: "access_token", value: "e2e.desconhecido", domain: "localhost", path: "/" },
    ]);

    await page.goto(RECORDS_URL);

    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("button", { name: "Entrar" })).toBeVisible();
    // O ponto que a negativa de acesso escondia: não reconhecida jamais vira
    // liberada — nem a linha do tempo, nem a sessão sobrando no jar.
    await expect.soft(page.getByText("Sem permissão de acesso")).toHaveCount(0);
    await expect.soft(page.getByRole("heading", { name: "Prontuário do paciente" })).toHaveCount(0);
    const jar = await context.cookies();
    expect(jar.map((cookie) => cookie.name)).not.toContain("access_token");
  });
});

// ---------------------------------------------------------------------------
// Paciente que o profissional nunca atendeu (404 do backend)
// ---------------------------------------------------------------------------

test.describe("prontuário — paciente fora do alcance do profissional", () => {
  test("a aba do perfil avisa que o paciente não foi encontrado", async ({ page, context }) => {
    await seedAuth(context, { role: "professional" });
    await stubTimelineStatus(page, 404);
    await page.goto(PROFILE_URL);

    await recordTab(page).click();

    await expect(page.getByText("Paciente não encontrado")).toBeVisible();
  });

  test("o aviso explica por que o paciente pode estar fora de alcance", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "professional" });
    await stubTimelineStatus(page, 404);
    await page.goto(PROFILE_URL);

    await recordTab(page).click();

    await expect(page.getByText(/entre os pacientes que você já atendeu/i)).toBeVisible();
  });

  test("o 404 não é apresentado como falha de carregamento", async ({ page, context }) => {
    await seedAuth(context, { role: "professional" });
    await stubTimelineStatus(page, 404);
    await page.goto(PROFILE_URL);

    await recordTab(page).click();
    await expect(page.getByText("Paciente não encontrado")).toBeVisible();

    await expect(page.getByText("Não foi possível carregar o histórico.")).toHaveCount(0);
  });

  test("o 404 não é confundido com paciente sem nenhum atendimento", async ({ page, context }) => {
    await seedAuth(context, { role: "professional" });
    await stubTimelineStatus(page, 404);
    await page.goto(PROFILE_URL);

    await recordTab(page).click();
    await expect(page.getByText("Paciente não encontrado")).toBeVisible();

    await expect(page.getByText("Nenhum atendimento registrado ainda")).toHaveCount(0);
  });

  test("nenhum registro clínico do paciente vaza junto do aviso", async ({ page, context }) => {
    await seedAuth(context, { role: "professional" });
    await stubTimelineStatus(page, 404);
    await page.goto(PROFILE_URL);

    await recordTab(page).click();
    await expect(page.getByText("Paciente não encontrado")).toBeVisible();

    await expect(page.getByRole("article")).toHaveCount(0);
    await expect(page.getByText("3 atendimento(s)")).toHaveCount(0);
  });

  test("a rota do prontuário digitada à mão também avisa", async ({ page, context }) => {
    await seedAuth(context, { role: "professional" });
    await stubTimelineStatus(page, 404);

    await page.goto(RECORDS_URL);

    await expect(page.getByText("Paciente não encontrado")).toBeVisible();
  });

  test("a interface não repete uma resposta 404", async ({ page, context }) => {
    await seedAuth(context, { role: "professional" });
    const timeline = await stubTimelineStatus(page, 404);
    await page.goto(RECORDS_URL);

    await expect(page.getByText("Paciente não encontrado")).toBeVisible();

    const repeated = await page
      .waitForRequest(
        (req) => new URL(req.url()).pathname === TIMELINE_PATH && req.method() === "GET",
        { timeout: 2000 },
      )
      .then(() => true)
      .catch(() => false);

    expect(repeated).toBe(false);
    expect(timeline.calls()).toBe(1);
  });

  test("uma falha do servidor segue sendo tentada de novo", async ({ page, context }) => {
    await seedAuth(context, { role: "professional" });
    const timeline = await stubTimelineStatus(page, 500);
    await page.goto(RECORDS_URL);

    await expect(timelineErrorTitle(page)).toBeVisible();

    expect(timeline.calls()).toBe(2);
  });

  test("uma falha do servidor não é apresentada como paciente inexistente", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "professional" });
    await stubTimelineStatus(page, 500);

    await page.goto(RECORDS_URL);
    await expect(timelineErrorTitle(page)).toBeVisible();

    await expect(page.getByText("Paciente não encontrado")).toHaveCount(0);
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
