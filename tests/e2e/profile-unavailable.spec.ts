import { expect, test, type BrowserContext, type Locator, type Page } from "@playwright/test";
import { clearAuth, seedAuth } from "./fixtures/auth";
import { COMMISSION_PAGE_SIZE, IDS } from "./stub/fixtures";

// Falhar a leitura do perfil (`GET /me` fora do ar) não é o mesmo que não ter
// permissão: sem o perfil, a tela não sabe o que a pessoa pode. Acusar falta de
// acesso manda o usuário procurar um administrador por causa de uma
// instabilidade que uma recarga resolve — e, no portal, chegava a expulsar o
// cliente para a área de staff.

const APPOINTMENTS_URL = "/appointments";
const PROFILE_URL = `/patients/${IDS.client}`;
const RECORDS_URL = `/patients/${IDS.client}/records`;
const FINANCIAL_URL = "/financial";

const READ_FAILURE_TITLE = "Não foi possível carregar seu acesso";
const READ_FAILURE_MESSAGE =
  "Falhou a leitura do seu perfil, então não sabemos o que liberar. Recarregue a página em alguns instantes.";
const ACCESS_DENIED_TITLE = "Sem permissão de acesso";
const CLINIC_WITHOUT_COMMISSION = "Esta clínica não trabalha com comissão";

const readFailure = (page: Page): Locator =>
  page.getByRole("heading", { name: READ_FAILURE_TITLE, exact: true });

const accessDenied = (page: Page): Locator =>
  page.getByRole("heading", { name: ACCESS_DENIED_TITLE, exact: true });

/** Requisições do browser cujo caminho começa com o prefixo, na ordem. */
function trackRequests(page: Page, prefix: string): () => string[] {
  const calls: string[] = [];
  page.on("request", (request) => {
    const { pathname } = new URL(request.url());
    if (pathname.startsWith(prefix)) calls.push(pathname);
  });
  return () => calls;
}

/** Sessão que o backend não reconhece: papel desconhecido no token. */
async function seedUnknownSession(context: BrowserContext): Promise<void> {
  await context.addCookies([
    { name: "access_token", value: "e2e.desconhecido", domain: "localhost", path: "/" },
  ]);
}

test.describe("perfil que não pôde ser lido — telas de staff", () => {
  test("a agenda avisa da falha e não acusa falta de permissão", async ({ page, context }) => {
    await seedAuth(context, { role: "owner", fault: "me-unavailable" });
    const calls = trackRequests(page, "/api/proxy/api/v1/appointments");
    await page.goto(APPOINTMENTS_URL);

    await expect(readFailure(page)).toBeVisible();
    await expect.soft(page.getByText(READ_FAILURE_MESSAGE)).toBeVisible();
    await expect.soft(accessDenied(page)).toHaveCount(0);
    await expect.soft(page.getByRole("heading", { name: "Agenda" })).toBeVisible();

    // Papel desconhecido não pode virar agenda operável.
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
    await expect.soft(accessDenied(page)).toHaveCount(0);

    await expect.soft(page.getByRole("tab", { name: "Dados Cadastrais" })).toHaveCount(0);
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
    await expect.soft(accessDenied(page)).toHaveCount(0);
    await expect
      .soft(page.getByText("Seu perfil não tem acesso ao prontuário dos pacientes.", { exact: false }))
      .toHaveCount(0);
    await expect.soft(page.getByRole("heading", { name: "Prontuário do paciente" })).toBeVisible();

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
    await expect.soft(accessDenied(page)).toHaveCount(0);

    // Sem o perfil, o modelo da clínica é desconhecido: nem extrato, nem a
    // afirmação de que ela não trabalha com comissão.
    await expect.soft(page.getByText(CLINIC_WITHOUT_COMMISSION)).toHaveCount(0);
    await expect.soft(page.getByRole("combobox", { name: "Mês" })).toHaveCount(0);
    await expect.soft(page.getByRole("columnheader", { name: "Data", exact: true })).toHaveCount(0);
    await expect.soft(page.getByRole("row").filter({ hasText: "R$" })).toHaveCount(0);
    await page.waitForLoadState("networkidle");
    expect.soft(calls(), "buscas de comissões").toEqual([]);

    // "Recarregue em alguns instantes" só é orientação honesta se a recarga com
    // o perfil de volta realmente liberar a tela.
    await clearAuth(context);
    await seedAuth(context, { role: "admin" });
    await page.reload();

    await expect(page.getByRole("row").filter({ hasText: "R$" })).toHaveCount(
      COMMISSION_PAGE_SIZE,
    );
    await expect.soft(readFailure(page)).toHaveCount(0);
  });
});

test.describe("sessão não identificada — o diagnóstico continua sendo de acesso", () => {
  test("o prontuário nega o acesso e não fala em falha de leitura", async ({ page, context }) => {
    await seedUnknownSession(context);
    await page.goto(RECORDS_URL);

    await expect(accessDenied(page)).toBeVisible();
    await expect.soft(readFailure(page)).toHaveCount(0);
    await expect.soft(page.getByText(READ_FAILURE_MESSAGE)).toHaveCount(0);
  });

  test("agenda, ficha do cliente e comissões não confundem sessão inválida com falha de leitura", async ({
    page,
    context,
  }) => {
    await seedUnknownSession(context);

    for (const url of [APPOINTMENTS_URL, PROFILE_URL, FINANCIAL_URL]) {
      await page.goto(url);
      await page.waitForLoadState("networkidle");
      await expect.soft(readFailure(page), `aviso de falha em ${url}`).toHaveCount(0);
      await expect.soft(page.getByText(READ_FAILURE_MESSAGE), `mensagem em ${url}`).toHaveCount(0);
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
    // Expulsar o cliente para a área de staff por uma instabilidade o deixaria
    // numa tela que não é dele, sem caminho de volta.
    await expect(page).toHaveURL(/\/portal$/);
    await expect.soft(page.getByText("PORTAL DO CLIENTE")).toBeVisible();
    await expect.soft(page.getByRole("heading", { name: "Bem-vindo" })).toHaveCount(0);
    await expect.soft(page.getByRole("complementary")).toHaveCount(0);

    // A página de dados do cliente segue o mesmo caminho: avisa, não redireciona.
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

    await expect(page.getByRole("heading", { name: "Bem-vindo" })).toBeVisible();
    await expect.soft(page.getByText("Cliente E2E")).toBeVisible();
    await expect.soft(readFailure(page)).toHaveCount(0);
    await expect(page).toHaveURL(/\/portal$/);
  });

  test("usuário de staff continua sendo levado ao dashboard", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/portal");

    await expect(page).toHaveURL(/\/dashboard$/);
    await expect.soft(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
    await expect.soft(readFailure(page)).toHaveCount(0);
  });
});
