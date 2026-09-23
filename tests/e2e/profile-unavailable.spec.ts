import { expect, test, type BrowserContext, type Locator, type Page } from "@playwright/test";
import { seedAuth, switchAuth } from "./fixtures/auth";
import { COMMISSION_PAGE_SIZE, IDS } from "./stub/fixtures";
import { moneyRows } from "./fixtures/table";

const APPOINTMENTS_URL = "/appointments";
const PROFILE_URL = `/patients/${IDS.client}`;
const RECORDS_URL = `/patients/${IDS.client}/records`;
const FINANCIAL_URL = "/financial";

const READ_FAILURE_TITLE = "Não foi possível carregar seu acesso";
const READ_FAILURE_MESSAGE =
  "Falhou a leitura do seu perfil, então não sabemos o que liberar.";
// Negar acesso tem duas origens de texto diferentes: a moldura, que não conseguiu
// ler as permissões, e a página ou feature, que negam depois de tê-las lido e usam
// o texto padrão do primitive. Asserção de ausência tem de cobrir as duas, senão
// procura um texto que ninguém produz e passa sem testar nada.
const UNCONFIRMED_ACCESS_TITLE = "Não conseguimos confirmar seu acesso";
const NO_PERMISSION_TITLE = "Sem permissão de acesso";
const CLINIC_WITHOUT_COMMISSION = "Esta clínica não trabalha com comissão";

const readFailure = (page: Page): Locator =>
  page.getByRole("heading", { name: READ_FAILURE_TITLE, exact: true });

const anyAccessDenied = (page: Page): Locator =>
  page.getByRole("heading", {
    name: new RegExp(`^(${UNCONFIRMED_ACCESS_TITLE}|${NO_PERMISSION_TITLE})$`),
  });

function trackRequests(page: Page, prefix: string): () => string[] {
  const calls: string[] = [];
  page.on("request", (request) => {
    const { pathname } = new URL(request.url());
    if (pathname.startsWith(prefix)) calls.push(pathname);
  });
  return () => calls;
}

function countDocumentLoads(page: Page, pathname: string): () => number {
  let loads = 0;
  page.on("request", (request) => {
    if (request.resourceType() !== "document") return;
    if (new URL(request.url()).pathname === pathname) loads += 1;
  });
  return () => loads;
}

/**
 * Aciona o botão do aviso e devolve o controle quando a navegação nova saiu. O
 * clique é reenviado enquanto nada sai porque recarregar depende de JavaScript
 * ligado ao botão: um clique que chegue antes da hidratação se perde no vazio, e
 * esperar em silêncio transformaria isso em falha do produto.
 */
async function reloadFromNotice(page: Page, loads: () => number): Promise<void> {
  const before = loads();
  await expect(async () => {
    await page.getByRole("button", { name: "Recarregar", exact: true }).click();
    await expect.poll(loads, { timeout: 2_000 }).toBeGreaterThan(before);
  }).toPass({ timeout: 15_000 });
}

const AGENDA_NOW = "2026-08-03T12:00:00Z";

/** Um atendimento concluído do dia — o único caminho de link para o prontuário. */
async function stubAgenda(page: Page): Promise<void> {
  await page.route(
    (url) => url.pathname === "/api/proxy/api/v1/appointments",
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
              starts_at: "2026-08-03T14:00:00Z",
              ends_at: "2026-08-03T15:00:00Z",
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
            },
          ],
        }),
      });
    },
  );
}

/**
 * Sessão que o backend não reconhece: papel desconhecido no token, e nada com que
 * renovar. O access token é reescrito por cima em vez de o jar ser esvaziado — sem
 * ele, uma requisição em vôo faria o middleware apagar a sessão recém-plantada.
 */
async function seedUnknownSession(context: BrowserContext): Promise<void> {
  await context.addCookies([
    { name: "access_token", value: "e2e.desconhecido", domain: "localhost", path: "/" },
  ]);
  await context.clearCookies({ name: "refresh_token" });
}

test.describe("perfil que não pôde ser lido — telas de staff", () => {
  test("a agenda avisa da falha e não acusa falta de permissão", async ({ page, context }) => {
    await seedAuth(context, { role: "owner", fault: "me-unavailable" });
    const calls = trackRequests(page, "/api/proxy/api/v1/appointments");
    await page.goto(APPOINTMENTS_URL);

    await expect(readFailure(page)).toBeVisible();
    await expect.soft(page.getByText(READ_FAILURE_MESSAGE)).toBeVisible();
    await expect.soft(anyAccessDenied(page)).toHaveCount(0);

    await expect.soft(page.getByRole("button", { name: "Novo agendamento" })).toHaveCount(0);
    await page.waitForLoadState("networkidle");
    expect(calls(), "buscas de agendamentos").toEqual([]);
  });

  test("a ficha do cliente avisa da falha e não expõe os dados do paciente", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "owner", fault: "me-unavailable" });
    const calls = trackRequests(page, `/api/proxy/api/v1/clients/${IDS.client}`);
    await page.goto(PROFILE_URL);

    await expect(readFailure(page)).toBeVisible();
    await expect.soft(page.getByText(READ_FAILURE_MESSAGE)).toBeVisible();
    await expect.soft(anyAccessDenied(page)).toHaveCount(0);

    await expect.soft(page.getByRole("tab", { name: "Dados cadastrais" })).toHaveCount(0);
    await expect.soft(page.getByText("Paciente E2E")).toHaveCount(0);
    await page.waitForLoadState("networkidle");
    expect(calls(), "buscas do cliente").toEqual([]);
  });

  test("o prontuário avisa da falha e não acusa falta de permissão", async ({ page, context }) => {
    await seedAuth(context, { role: "owner", fault: "me-unavailable" });
    const calls = trackRequests(page, `/api/proxy/api/v1/clients/${IDS.client}`);
    await page.goto(RECORDS_URL);

    await expect(readFailure(page)).toBeVisible();
    await expect.soft(page.getByText(READ_FAILURE_MESSAGE)).toBeVisible();
    await expect.soft(anyAccessDenied(page)).toHaveCount(0);
    await expect
      .soft(page.getByText("Seu perfil não tem acesso ao prontuário dos pacientes.", { exact: false }))
      .toHaveCount(0);

    await page.waitForLoadState("networkidle");
    expect(calls(), "buscas do prontuário").toEqual([]);
  });

  test("as comissões avisam da falha em vez de supor que a clínica trabalha com comissão", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin", fault: "me-unavailable" });
    const calls = trackRequests(page, "/api/proxy/api/v1/commissions");
    await page.goto(FINANCIAL_URL);

    await expect(readFailure(page)).toBeVisible();
    await expect.soft(page.getByText(READ_FAILURE_MESSAGE)).toBeVisible();
    await expect.soft(anyAccessDenied(page)).toHaveCount(0);

    await expect.soft(page.getByText(CLINIC_WITHOUT_COMMISSION)).toHaveCount(0);
    await expect.soft(page.getByRole("combobox", { name: "Mês" })).toHaveCount(0);
    await expect.soft(page.getByRole("columnheader", { name: "Data", exact: true })).toHaveCount(0);
    await expect.soft(moneyRows(page)).toHaveCount(0);
    await page.waitForLoadState("networkidle");
    expect.soft(calls(), "buscas de comissões").toEqual([]);

    await switchAuth(context, { role: "admin" });
    await page.reload();

    await expect(moneyRows(page)).toHaveCount(COMMISSION_PAGE_SIZE);
    await expect.soft(readFailure(page)).toHaveCount(0);
  });
});

test.describe("moldura do app com o perfil ilegível", () => {
  test("sem o perfil a tela não traz navegação, e a recarga com o perfil de volta traz o menu inteiro", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "owner", fault: "me-unavailable" });
    await page.goto(APPOINTMENTS_URL);

    await expect(readFailure(page)).toBeVisible();
    await expect.soft(page.getByRole("complementary")).toHaveCount(0);
    const header = page.getByRole("banner");
    await expect.soft(header.getByText("Luxclin", { exact: true })).toBeVisible();
    await expect.soft(header.getByRole("button", { name: "Sair" })).toBeVisible();
    await expect.soft(header.getByRole("link")).toHaveCount(0);
    for (const group of ["OPERAÇÃO", "GESTÃO", "AJUSTES"]) {
      await expect.soft(page.getByText(group, { exact: true }), group).toHaveCount(0);
    }
    for (const item of ["Dashboard", "Agenda", "Comissões", "Configurações"]) {
      await expect.soft(page.getByRole("link", { name: item, exact: true }), item).toHaveCount(0);
    }
    await expect.soft(page.getByText("Owner E2E")).toHaveCount(0);
    await expect.soft(anyAccessDenied(page)).toHaveCount(0);

    await switchAuth(context, { role: "owner" });
    await page.reload();

    await expect(page.getByRole("complementary")).toBeVisible();
    await expect.soft(readFailure(page)).toHaveCount(0);
    for (const group of ["OPERAÇÃO", "GESTÃO", "AJUSTES"]) {
      await expect
        .soft(page.getByRole("complementary").getByText(group, { exact: true }), group)
        .toBeVisible();
    }
    for (const item of ["Dashboard", "Agenda", "Comissões", "Configurações"]) {
      await expect
        .soft(page.getByRole("complementary").getByRole("link", { name: item, exact: true }), item)
        .toBeVisible();
    }
    await expect.soft(page.getByRole("complementary").getByText("Owner E2E")).toBeVisible();
  });

  test("as telas sem tratamento próprio herdam o aviso da moldura", async ({ page, context }) => {
    await seedAuth(context, { role: "owner", fault: "me-unavailable" });

    // Nenhuma destas trata o perfil ilegível: sem a guarda da moldura, elas
    // abririam com o gating de papel vazio e leriam como falta de permissão.
    for (const url of ["/dashboard", "/patients", "/procedures", "/professionals", "/rooms", "/equipment"]) {
      await page.goto(url);

      await expect.soft(readFailure(page), `aviso em ${url}`).toBeVisible();
      await expect.soft(anyAccessDenied(page), `negativa de acesso em ${url}`).toHaveCount(0);
      await expect.soft(page.getByRole("complementary"), `navegação em ${url}`).toHaveCount(0);
    }
  });

  test("o aviso traz a ação de recarregar, e ela só abre a tela quando o perfil volta", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "owner", fault: "me-unavailable" });
    const loads = countDocumentLoads(page, APPOINTMENTS_URL);
    await page.goto(APPOINTMENTS_URL);

    await expect(page.getByRole("button", { name: "Recarregar", exact: true })).toBeVisible();
    // A navegação nova é o que prova que o botão recarrega de fato; sem contá-la,
    // o aviso ainda visível poderia ser só o DOM antigo intacto.
    await reloadFromNotice(page, loads);

    await expect(readFailure(page)).toBeVisible();
    await expect.soft(anyAccessDenied(page)).toHaveCount(0);

    await switchAuth(context, { role: "owner" });
    await reloadFromNotice(page, loads);

    await expect(page.getByRole("button", { name: "Novo agendamento" })).toBeVisible();
    await expect.soft(readFailure(page)).toHaveCount(0);
    await expect.soft(page.getByRole("complementary").getByText("Owner E2E")).toBeVisible();
  });

  test("com o perfil ilegível o Sair encerra a sessão e leva ao login", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "owner", fault: "me-unavailable" });
    await page.goto("/dashboard");

    await expect(readFailure(page)).toBeVisible();
    await page.getByRole("button", { name: "Sair" }).click();

    await expect(page).toHaveURL(/\/login$/);

    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login/);
    await expect.soft(readFailure(page)).toHaveCount(0);
  });
});

test.describe("navegação por link com o perfil já caído", () => {
  // Trocar de segmento não re-executa o layout compartilhado: se só a moldura
  // tratasse o perfil ilegível, a tela de destino abriria com o gating de papel
  // vazio — de novo acusando falta de permissão por uma instabilidade.

  test("as configurações avisam da falha em vez de negar o acesso", async ({ page, context }) => {
    await seedAuth(context, { role: "owner" });
    await page.goto(APPOINTMENTS_URL);

    const settingsLink = page
      .getByRole("complementary")
      .getByRole("link", { name: "Configurações", exact: true });
    await expect(settingsLink).toBeVisible();

    await seedAuth(context, { role: "owner", fault: "me-unavailable" });
    await settingsLink.click();

    await expect(page).toHaveURL(/\/settings$/);
    await expect(readFailure(page)).toBeVisible();
    await expect.soft(page.getByText(READ_FAILURE_MESSAGE)).toBeVisible();
    await expect.soft(anyAccessDenied(page)).toHaveCount(0);
    await expect
      .soft(page.getByText("Seu perfil não tem acesso às configurações da clínica", { exact: false }))
      .toHaveCount(0);
    await expect.soft(page.getByRole("heading", { name: "Configurações" })).toBeVisible();
    await expect
      .soft(page.getByRole("heading", { name: "Dias e horários de atendimento" }))
      .toHaveCount(0);
    await expect.soft(page.getByText("Gestão de usuários")).toHaveCount(0);
  });

  test("o prontuário aberto pelo agendamento avisa da falha em vez de negar o acesso", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "owner" });
    await page.clock.setFixedTime(new Date(AGENDA_NOW));
    await stubAgenda(page);
    await page.goto(APPOINTMENTS_URL);

    await page.getByRole("button", { name: /10:00.*Paciente E2E/ }).click();
    const recordLink = page
      .getByRole("dialog")
      .getByRole("link", { name: "Prontuário", exact: true });
    await expect(recordLink).toBeVisible();

    await seedAuth(context, { role: "owner", fault: "me-unavailable" });
    await recordLink.click();

    await expect(page).toHaveURL(new RegExp(`/patients/${IDS.client}/records`));
    await expect(readFailure(page)).toBeVisible();
    await expect.soft(page.getByText(READ_FAILURE_MESSAGE)).toBeVisible();
    await expect.soft(anyAccessDenied(page)).toHaveCount(0);
    await expect
      .soft(page.getByText("Seu perfil não tem acesso ao prontuário dos pacientes.", { exact: false }))
      .toHaveCount(0);
    await expect.soft(page.getByRole("heading", { name: "Prontuário do paciente" })).toBeVisible();
  });
});

test.describe("sessão que o backend não identifica", () => {
  test("cada tela privada termina no login com a sessão encerrada, e nenhuma libera acesso", async ({
    page,
    context,
  }) => {
    for (const url of [RECORDS_URL, APPOINTMENTS_URL, PROFILE_URL, FINANCIAL_URL, "/portal"]) {
      // Reseed a cada volta: sem isso, a partir da segunda o gate nem seria
      // exercitado — o middleware barraria antes, sem sessão nenhuma no jar.
      await seedUnknownSession(context);

      await page.goto(url);

      await expect(page, url).toHaveURL(/\/login$/);
      await expect(page.getByRole("button", { name: "Entrar" }), url).toBeVisible();
      await expect.soft(anyAccessDenied(page), `negativa de acesso em ${url}`).toHaveCount(0);
      await expect.soft(readFailure(page), `aviso de falha em ${url}`).toHaveCount(0);
      await expect.soft(page.getByText(READ_FAILURE_MESSAGE), `mensagem em ${url}`).toHaveCount(0);

      await expect.soft(page.getByRole("complementary"), `navegação em ${url}`).toHaveCount(0);
      const jar = Object.fromEntries((await context.cookies()).map((c) => [c.name, c.value]));
      expect.soft(jar, `access_token em ${url}`).not.toHaveProperty("access_token");
      expect.soft(jar, `refresh_token em ${url}`).not.toHaveProperty("refresh_token");
    }
  });
});

test.describe("portal do cliente", () => {
  test("cliente com perfil ilegível permanece no portal e vê o aviso", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "client", fault: "me-unavailable" });
    await page.goto("/portal");

    await expect(readFailure(page)).toBeVisible();
    await expect.soft(page.getByText(READ_FAILURE_MESSAGE)).toBeVisible();
    await expect(page).toHaveURL(/\/portal$/);
    await expect.soft(page.getByText("PORTAL DO CLIENTE")).toBeVisible();
    await expect.soft(page.getByRole("heading", { name: "Olá!" })).toHaveCount(0);
    await expect.soft(page.getByRole("complementary")).toHaveCount(0);
    await expect.soft(anyAccessDenied(page)).toHaveCount(0);
    await expect.soft(page.getByRole("navigation")).toHaveCount(0);

    await page.goto("/portal/privacy");

    await expect(readFailure(page)).toBeVisible();
    await expect(page).toHaveURL(/\/portal\/privacy$/);
    await expect
      .soft(page.getByRole("heading", { name: "Privacidade / Meus dados" }))
      .toHaveCount(0);
  });

  test("cliente identificado abre o portal normalmente", async ({ page, context }) => {
    await seedAuth(context, { role: "client" });
    await page.goto("/portal");

    await expect(page.getByRole("heading", { name: "Olá!" })).toBeVisible();
    await expect.soft(page.getByText("Cliente E2E")).toBeVisible();
    await expect.soft(readFailure(page)).toHaveCount(0);
    await expect.soft(anyAccessDenied(page)).toHaveCount(0);
    await expect
      .soft(
        page
          .getByRole("navigation")
          .getByRole("link", { name: "Privacidade", exact: true }),
      )
      .toBeVisible();
    await expect(page).toHaveURL(/\/portal$/);
  });

  test("usuário de staff continua sendo levado ao dashboard", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/portal");

    await expect(page).toHaveURL(/\/dashboard$/);
    await expect.soft(page.getByRole("heading", { name: /, Admin$/, level: 1 })).toBeVisible();
    await expect.soft(readFailure(page)).toHaveCount(0);
    await expect.soft(anyAccessDenied(page)).toHaveCount(0);
    await expect.soft(page.getByRole("complementary")).toBeVisible();
  });
});
