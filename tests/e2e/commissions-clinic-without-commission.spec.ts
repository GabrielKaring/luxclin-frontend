import { expect, test, type Locator, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { COMMISSION_PAGE_SIZE } from "./stub/fixtures";

// A clínica que não trabalha com comissão não tem extrato para período nenhum:
// o item de menu desaparece e a tela explica a ausência com texto próprio,
// diferente do vazio de um mês sem atendimento. Quando o perfil não informa a
// flag — o payload da API hoje —, tudo segue como antes.

const EXTRACT_URL = "/financial";
const COMMISSIONS_PATH = "/api/proxy/api/v1/commissions";

const HEADER_SUBTITLE = "Extrato das comissões geradas pelos atendimentos do período.";
const CLINIC_WITHOUT_COMMISSION = "Esta clínica não trabalha com comissão";
const PERIOD_WITHOUT_COMMISSION = "Nenhuma comissão registrada neste período";

const sidebar = (page: Page): Locator => page.getByRole("complementary");

const commissionsNavLink = (page: Page): Locator =>
  sidebar(page).getByRole("link", { name: "Comissões", exact: true });

const commissionRows = (page: Page): Locator =>
  page.getByRole("row").filter({ hasText: "R$" });

/** Buscas de comissões disparadas pelo browser, na ordem. */
function trackRequests(page: Page): string[] {
  const calls: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === COMMISSIONS_PATH) calls.push(request.url());
  });
  return calls;
}

test("clínica sem comissão não oferece o atalho de Comissões no menu", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin", fault: "clinic-without-commission" });
  await page.goto("/dashboard");

  await expect(sidebar(page).getByRole("link", { name: "Dashboard", exact: true })).toBeVisible();
  await expect.soft(commissionsNavLink(page)).toHaveCount(0);
  await expect.soft(sidebar(page).getByText("Comissões")).toHaveCount(0);
  await expect.soft(sidebar(page).getByRole("link", { name: "Profissionais", exact: true }))
    .toBeVisible();
});

test("com a comissão desligada, o profissional não fica com o grupo GESTÃO vazio", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "professional", fault: "clinic-without-commission" });
  await page.goto("/dashboard");

  await expect(sidebar(page).getByRole("link", { name: "Agenda", exact: true })).toBeVisible();
  await expect.soft(commissionsNavLink(page)).toHaveCount(0);
  // Comissões era o único item de GESTÃO do profissional: sem ele, nem o rótulo.
  await expect.soft(sidebar(page).getByText("GESTÃO", { exact: true })).toHaveCount(0);
  await expect.soft(sidebar(page).getByText("OPERAÇÃO", { exact: true })).toBeVisible();
});

test("a tela avisa que a clínica não trabalha com comissão, e não que o mês está vazio", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin", fault: "clinic-without-commission" });
  const calls = trackRequests(page);
  await page.goto(EXTRACT_URL);

  await expect(page.getByRole("heading", { name: CLINIC_WITHOUT_COMMISSION })).toBeVisible();
  await expect
    .soft(
      page.getByText(
        "Os atendimentos não geram comissão, por isso não há extrato para nenhum período.",
      ),
    )
    .toBeVisible();

  // A ausência é da clínica, não do mês: o aviso de período vazio ficaria errado.
  await expect.soft(page.getByText(PERIOD_WITHOUT_COMMISSION)).toHaveCount(0);
  await expect.soft(page.getByText(HEADER_SUBTITLE)).toHaveCount(0);

  // Sem extrato: nada de seletor de mês, tabela, resumo ou paginação.
  await expect.soft(page.getByRole("combobox", { name: "Mês" })).toHaveCount(0);
  await expect.soft(page.getByRole("button", { name: "Próximo mês" })).toHaveCount(0);
  await expect.soft(page.getByRole("columnheader", { name: "Data", exact: true })).toHaveCount(0);
  await expect.soft(page.getByText("Total de comissões")).toHaveCount(0);
  await expect.soft(commissionRows(page)).toHaveCount(0);

  // Sair só funciona com a página já interativa; uma busca disparada na montagem
  // do extrato teria aparecido antes disso.
  await sidebar(page).getByRole("button", { name: "Sair", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  expect.soft(calls, "buscas de comissões").toEqual([]);
});

test("perfil sem a flag de comissão mantém o menu e o extrato do período", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  await page.goto("/dashboard");

  await expect(commissionsNavLink(page)).toBeVisible();

  await commissionsNavLink(page).click();

  await expect(page).toHaveURL(/\/financial$/);
  await expect(page.getByText(HEADER_SUBTITLE)).toBeVisible();
  await expect(commissionRows(page)).toHaveCount(COMMISSION_PAGE_SIZE);
  await expect.soft(page.getByRole("combobox", { name: "Mês" })).toBeVisible();
  await expect.soft(page.getByText(CLINIC_WITHOUT_COMMISSION)).toHaveCount(0);
});

test("recepcionista que digita o endereço do financeiro recebe o acesso negado do backend", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "receptionist" });
  const calls = trackRequests(page);
  await page.goto(EXTRACT_URL);

  // Sem bloqueio antes da tela: a rota abre e a negativa vem do backend.
  await expect(page).toHaveURL(/\/financial$/);
  await expect(page.getByRole("heading", { name: "Comissões" })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Você não tem acesso ao módulo financeiro" }),
  ).toBeVisible();
  await expect
    .soft(page.getByText("Fale com um administrador da clínica se precisar deste acesso."))
    .toBeVisible();
  expect.soft(calls.length, "buscas de comissões").toBeGreaterThan(0);

  await expect.soft(commissionRows(page)).toHaveCount(0);
  await expect.soft(page.getByRole("columnheader", { name: "Data", exact: true })).toHaveCount(0);
  await expect.soft(page.getByText(CLINIC_WITHOUT_COMMISSION)).toHaveCount(0);
  await expect.soft(page.getByText(PERIOD_WITHOUT_COMMISSION)).toHaveCount(0);
  // O caminho pelo menu continua fechado para o papel.
  await expect.soft(commissionsNavLink(page)).toHaveCount(0);
});
