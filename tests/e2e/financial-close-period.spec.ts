import { expect, test, type Locator, type Page } from "@playwright/test";
import { clearAuth, seedAuth } from "./fixtures/auth";
import { apiError } from "./fixtures/proxy-mock";
import {
  COMMISSIONS,
  COMMISSIONS_PAID_AT,
  COMMISSION_PAGE_SIZE,
  commissionsBody,
} from "./stub/fixtures";

// Fechar o período é a única ação destrutiva da tela financeira: as comissões
// passam a pagas e o valor deixa de mudar. Por isso ela é sempre precedida de
// confirmação, é oferecida só quando existe o que fechar, e o que ela fecha é
// o que estava em aberto — não o período inteiro de novo.

const FINANCIAL_URL = "/financial";
const COMMISSIONS_PATH = "/api/proxy/api/v1/commissions";
const SUMMARY_PATH = "/api/proxy/api/v1/financial/summary";
const CLOSE_PATH = "/api/proxy/api/v1/commissions/close";

const NOW = new Date("2026-08-11T10:00:00.000-03:00");
const PERIOD = "2026-08";
const PERIOD_LABEL = "agosto de 2026";

// Agosto no stub: 23 comissões em aberto, R$ 575,00, dois profissionais.
const PERIOD_TOTAL = "R$ 575,00";

const closeButton = (page: Page): Locator =>
  page.getByRole("main").getByRole("button", { name: "Fechar período", exact: true });

const dialog = (page: Page): Locator => page.getByRole("dialog");

const confirmButton = (page: Page): Locator =>
  dialog(page).getByRole("button", { name: "Fechar período", exact: true });

const pendingButton = (page: Page): Locator =>
  dialog(page).getByRole("button", { name: "Fechando...", exact: true });

const toasts = (page: Page): Locator => page.locator("[data-sonner-toast]");

const commissionRows = (page: Page): Locator => page.getByRole("row").filter({ hasText: "R$" });

const statCard = (page: Page, label: string): Locator =>
  page.getByText(label, { exact: true }).locator("..");

const isClosePath = (url: URL): boolean => url.pathname === CLOSE_PATH;

/** Requisições do browser por caminho, na ordem em que saíram. */
function trackRequests(page: Page): { path: string; body: string | null }[] {
  const calls: { path: string; body: string | null }[] = [];
  page.on("request", (request) => {
    const { pathname } = new URL(request.url());
    if ([COMMISSIONS_PATH, SUMMARY_PATH, CLOSE_PATH].includes(pathname)) {
      calls.push({ path: pathname, body: request.postData() });
    }
  });
  return calls;
}

const countOf = (calls: { path: string }[], path: string): number =>
  calls.filter((call) => call.path === path).length;

/** Marca só em memória: sobrevive a re-render, não a um recarregamento. */
async function markPage(page: Page): Promise<void> {
  await page.evaluate(() => {
    (window as unknown as Record<string, boolean>).__e2eAlive = true;
  });
}

const stillSamePage = (page: Page): Promise<boolean> =>
  page.evaluate(() => "__e2eAlive" in window);

async function openFinancialAs(
  page: Page,
  context: Parameters<typeof seedAuth>[0],
  options: Parameters<typeof seedAuth>[1] = {},
): Promise<void> {
  await seedAuth(context, { role: "admin", ...options });
  await page.clock.setFixedTime(NOW);
  await page.goto(FINANCIAL_URL);
}

test("a confirmação mostra período e valor, avisa que não há desfazer, e voltar não fecha nada", async ({
  page,
  context,
}) => {
  const calls = trackRequests(page);
  await openFinancialAs(page, context);

  await expect(closeButton(page)).toBeVisible();
  await closeButton(page).click();

  // Quem confirma precisa reconhecer o que está fechando sem sair do diálogo.
  await expect(dialog(page)).toBeVisible();
  await expect.soft(dialog(page)).toContainText(PERIOD_LABEL);
  await expect.soft(dialog(page)).toContainText(PERIOD_TOTAL);
  await expect.soft(dialog(page)).toContainText(/não pode ser desfeit|irrevers/i);
  await expect.soft(confirmButton(page)).toBeEnabled();

  await dialog(page).getByRole("button", { name: "Voltar", exact: true }).click();

  await expect(dialog(page)).toHaveCount(0);
  // Desistir é o caminho seguro: nada foi enviado e o período segue em aberto.
  expect.soft(countOf(calls, CLOSE_PATH), "fechamentos enviados ao desistir").toBe(0);
  await expect.soft(toasts(page)).toHaveCount(0);
  await expect.soft(statCard(page, "Estado do período")).toContainText("Em aberto");
  await expect.soft(closeButton(page)).toBeVisible();
});

test("fechar o período envia o período escolhido e atualiza a tela sem recarregar", async ({
  page,
  context,
}) => {
  const calls = trackRequests(page);
  await openFinancialAs(page, context);

  await expect(commissionRows(page)).toHaveCount(COMMISSION_PAGE_SIZE);
  await markPage(page);

  const extractBefore = countOf(calls, COMMISSIONS_PATH);
  const summaryBefore = countOf(calls, SUMMARY_PATH);

  await closeButton(page).click();
  await confirmButton(page).click();

  // O resultado é dito em tela: valor, quantidade e profissionais fechados.
  await expect(toasts(page).first()).toContainText(PERIOD_TOTAL);
  await expect.soft(toasts(page).first()).toContainText(/23 comissões/);
  await expect.soft(toasts(page).first()).toContainText(/2 profissionais/);
  await expect.soft(toasts(page).first()).not.toContainText(/NaN|undefined/);
  await expect(dialog(page)).toHaveCount(0);

  const sent = calls.find((call) => call.path === CLOSE_PATH);
  expect.soft(sent?.body, "corpo do fechamento").toBe(JSON.stringify({ period: PERIOD }));

  // Os números do período foram relidos: manter os antigos em tela seria
  // indistinguível de um fechamento que não aconteceu.
  await expect
    .poll(() => countOf(calls, COMMISSIONS_PATH), { message: "novas buscas do extrato" })
    .toBeGreaterThan(extractBefore);
  await expect
    .poll(() => countOf(calls, SUMMARY_PATH), { message: "novas buscas do consolidado" })
    .toBeGreaterThan(summaryBefore);
  expect.soft(await stillSamePage(page), "a tela foi recarregada").toBe(true);
  await expect.soft(commissionRows(page)).toHaveCount(COMMISSION_PAGE_SIZE);
});

test("depois do fechamento o período aparece pago com a data e a ação some da tela", async ({
  page,
  context,
}) => {
  // O extrato responde conforme o fechamento já ter acontecido ou não: só assim
  // o "depois" da ação é o estado real do período, e não a mesma tela de antes.
  let closed = false;
  await page.route(
    (url) => url.pathname === COMMISSIONS_PATH,
    (route) => {
      const period = new URL(route.request().url()).searchParams.get("period") ?? PERIOD;
      const items = COMMISSIONS.map((commission) => ({
        ...commission,
        status: closed ? ("paid" as const) : ("open" as const),
      }));
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(
          commissionsBody(
            items,
            period,
            1,
            closed ? { period_status: "paid", paid_at: COMMISSIONS_PAID_AT } : {},
          ),
        ),
      });
    },
  );
  await page.route(isClosePath, async (route) => {
    closed = true;
    await route.continue();
  });

  await openFinancialAs(page, context);

  await expect(statCard(page, "Estado do período")).toContainText("Em aberto");
  await markPage(page);

  await closeButton(page).click();
  await confirmButton(page).click();

  await expect(toasts(page).first()).toContainText(PERIOD_TOTAL);

  // Quem acabou de fechar precisa ver o período fechado sem recarregar: um
  // "Em aberto" remanescente convidaria a fechar de novo o que já foi pago.
  await expect(statCard(page, "Estado do período")).toContainText(
    /Pago em 31\/08\/2026,? 18:15/,
  );
  await expect.soft(statCard(page, "Estado do período")).not.toContainText("Em aberto");
  await expect(closeButton(page)).toHaveCount(0);
  await expect
    .soft(page.getByText(/Período fechado — comissões pagas não podem ser alteradas/i))
    .toBeVisible();
  await expect.soft(page.getByRole("button", { name: "Fechar período" })).toHaveCount(0);
  expect.soft(await stillSamePage(page), "a tela foi recarregada").toBe(true);
  // O extrato continua legível depois do fechamento — as comissões viraram pagas,
  // não sumiram.
  await expect.soft(commissionRows(page)).toHaveCount(COMMISSION_PAGE_SIZE);
  await expect.soft(statCard(page, "Total de comissões")).toContainText(PERIOD_TOTAL);
});

test("período já fechado informa o fechamento e não oferece a ação", async ({ page, context }) => {
  await openFinancialAs(page, context, { fault: "commissions-paid" });

  await expect(page.getByText(/comissões pagas não podem ser alteradas/i)).toBeVisible();
  await expect(closeButton(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Fechar período" })).toHaveCount(0);
  // Quando fechou faz parte do estado: "pago" sem data não se confere.
  await expect
    .soft(statCard(page, "Estado do período"))
    .toContainText(/Pago em 31\/08\/2026,? 18:15/);
  await expect.soft(statCard(page, "Estado do período")).not.toContainText("Em aberto");
});

test("período sem comissão em aberto explica o motivo em vez de oferecer a ação", async ({
  page,
  context,
}) => {
  const calls = trackRequests(page);
  await openFinancialAs(page, context, { fault: "commissions-empty" });

  await expect(page.getByText(new RegExp(`Não há comissão em aberto em ${PERIOD_LABEL}`))).toBeVisible();
  await expect(page.getByRole("button", { name: "Fechar período" })).toHaveCount(0);
  await expect.soft(commissionRows(page)).toHaveCount(0);
  // Nada é enviado: um botão que só existiria para falhar não é oferecido.
  expect.soft(countOf(calls, CLOSE_PATH), "fechamentos enviados").toBe(0);
});

test("a recusa do backend vira o texto da tela conforme o código, nunca o genérico", async ({
  page,
  context,
}) => {
  // As duas primeiras recusas vêm do backend de verdade: 422 com detalhes de
  // período e 500 sem detalhe algum.
  await openFinancialAs(page, context, { fault: "close-rejected" });

  await closeButton(page).click();
  await confirmButton(page).click();

  await expect(page.getByText("Não há comissão em aberto neste período.")).toBeVisible();
  // A mensagem crua do backend não fala a língua da tela.
  await expect.soft(page.getByText("Os dados fornecidos são inválidos.")).toHaveCount(0);

  await clearAuth(context);
  await openFinancialAs(page, context, { fault: "close-unavailable" });

  await closeButton(page).click();
  await confirmButton(page).click();

  await expect(page.getByText("Não foi possível fechar o período. Tente novamente.")).toBeVisible();
  await expect.soft(page.getByText("Falha ao fechar o período.")).toHaveCount(0);

  const codes: { status: number; code: string; message: string; expected: RegExp }[] = [
    {
      status: 403,
      code: "FORBIDDEN",
      message: "Acesso negado.",
      expected: /Você não tem permissão para fechar o período\./,
    },
    {
      status: 502,
      code: "BAD_GATEWAY",
      message: "upstream indisponível",
      expected: /Não foi possível fechar o período\. Tente novamente\./,
    },
  ];

  for (const scenario of codes) {
    await page.route(isClosePath, (route) =>
      route.fulfill({
        status: scenario.status,
        contentType: "application/json",
        body: JSON.stringify(apiError(scenario.code, scenario.message)),
      }),
    );

    if ((await dialog(page).count()) === 0) await closeButton(page).click();
    await confirmButton(page).click();

    await expect(page.getByText(scenario.expected).first(), scenario.code).toBeVisible();
    await expect.soft(page.getByText(scenario.message), scenario.code).toHaveCount(0);
  }

  // Nenhuma recusa pode ser lida como sucesso: o período continua em aberto.
  await expect.soft(page.getByText(/^Período fechado/)).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(statCard(page, "Estado do período")).toContainText("Em aberto");
});

test("clínica que deixou de usar comissão com a tela aberta é recusada por esse motivo, não por falta de comissão em aberto", async ({
  page,
  context,
}) => {
  // Corrida real: a tela abriu com a remuneração por comissão ligada — por isso a
  // ação existe — e alguém desligou a chave antes do clique. O backend recusa com
  // o mesmo código de validação do período sem comissão em aberto, e só o detalhe
  // do período distingue os dois. Exibir o motivo errado manda o gestor procurar
  // comissão em aberto num período que nem aceita comissão.
  await openFinancialAs(page, context, { fault: "close-without-commission" });

  await expect(closeButton(page)).toBeVisible();
  await closeButton(page).click();
  await confirmButton(page).click();

  await expect(page.getByText("Esta clínica não trabalha com comissão.")).toBeVisible();
  await expect.soft(page.getByText("Não há comissão em aberto neste período.")).toHaveCount(0);
  // Nem a mensagem crua do backend nem o genérico: os dois perdem o motivo.
  await expect.soft(page.getByText("Os dados fornecidos são inválidos.")).toHaveCount(0);
  await expect.soft(page.getByText(/Não foi possível fechar o período/)).toHaveCount(0);

  // A recusa não é sucesso: nada foi fechado e o período segue como estava.
  await expect.soft(page.getByText(/^Período fechado/)).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(statCard(page, "Estado do período")).toContainText("Em aberto");
});

test("enquanto o fechamento está em voo a ação carrega e não dispara de novo", async ({
  page,
  context,
}) => {
  const calls = trackRequests(page);
  let release = (): void => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(isClosePath, async (route) => {
    await held;
    await route.continue();
  });

  await openFinancialAs(page, context);

  await closeButton(page).click();
  await confirmButton(page).click();

  await expect(pendingButton(page)).toBeVisible();
  await expect.soft(pendingButton(page)).toBeDisabled();
  await expect.soft(confirmButton(page)).toHaveCount(0);
  await expect
    .soft(dialog(page).getByRole("button", { name: "Voltar", exact: true }))
    .toBeDisabled();

  // Insistir no clique não pode gerar um segundo fechamento: a operação é
  // irreversível e o segundo envio fecharia o período de novo.
  await pendingButton(page).click({ force: true });
  await pendingButton(page).click({ force: true });
  await page.keyboard.press("Escape");
  await expect.soft(pendingButton(page)).toBeVisible();
  expect.soft(countOf(calls, CLOSE_PATH), "fechamentos em voo").toBe(1);

  release();

  await expect(toasts(page).first()).toContainText(PERIOD_TOTAL);
  await expect(dialog(page)).toHaveCount(0);
  expect.soft(countOf(calls, CLOSE_PATH), "fechamentos ao final").toBe(1);
  await expect.soft(toasts(page)).toHaveCount(1);
});

test("a ação de fechar é da gestão: profissional e recepção não a alcançam", async ({
  page,
  context,
}) => {
  await openFinancialAs(page, context, { role: "professional" });

  // O profissional lê o próprio extrato, mas o fechamento não é dele.
  await expect(commissionRows(page)).not.toHaveCount(0);
  await expect(page.getByRole("button", { name: "Fechar período" })).toHaveCount(0);
  await expect.soft(page.getByText(/comissões pagas não podem ser alteradas/i)).toHaveCount(0);
  await expect.soft(page.getByText(/nada a fechar/i)).toHaveCount(0);

  await clearAuth(context);
  await openFinancialAs(page, context, { role: "receptionist" });

  await expect(
    page.getByRole("heading", { name: "Você não tem acesso ao módulo financeiro" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Fechar período" })).toHaveCount(0);
});

test("período parcialmente fechado fecha só o que resta em aberto e informa o total de agora", async ({
  page,
  context,
}) => {
  // Um fechamento anterior já pagou duas comissões; uma nova entrou depois.
  const mixed = [
    { ...COMMISSIONS[0], status: "open" as const },
    { ...COMMISSIONS[1], status: "paid" as const },
    { ...COMMISSIONS[2], status: "paid" as const },
  ];
  const openTotal = "R$ 45,00";
  const wholePeriod = "R$ 375,00";

  await page.route(
    (url) => url.pathname === COMMISSIONS_PATH,
    (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(commissionsBody(mixed, PERIOD, 1)),
      }),
  );
  await page.route(isClosePath, (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        data: { total_commissions: 1, total_amount: "45.00", professionals_count: 1 },
      }),
    }),
  );

  await openFinancialAs(page, context);

  await expect(commissionRows(page)).toHaveCount(mixed.length);
  await closeButton(page).click();
  await expect.soft(dialog(page)).toContainText(wholePeriod);
  await confirmButton(page).click();

  const toast = toasts(page).first();
  // O que foi fechado agora é só a comissão em aberto — anunciar o total do
  // período seria cobrar de novo o que já estava pago.
  await expect(toast).toContainText(openTotal);
  await expect.soft(toast).not.toContainText(wholePeriod);
  await expect.soft(toast).toContainText(/\b1 comissão\b/);
  await expect.soft(toast).toContainText(/\b1 profissional\b/);
});

test("resposta com número ilegível confirma o fechamento em vez de acusar erro", async ({
  page,
  context,
}) => {
  const calls = trackRequests(page);
  await page.route(isClosePath, (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      // Fechou, mas o backend não descreveu o que fechou.
      body: JSON.stringify({
        data: { total_commissions: 2, total_amount: "", professionals_count: null },
      }),
    }),
  );

  await openFinancialAs(page, context);
  const extractBefore = countOf(calls, COMMISSIONS_PATH);

  await closeButton(page).click();
  await confirmButton(page).click();

  // O fechamento já aconteceu e não se desfaz: não pode virar mensagem de erro.
  await expect(toasts(page).first()).toContainText("Período fechado");
  await expect.soft(toasts(page).first()).not.toContainText(/NaN|null|undefined|R\$ 0,00/);
  await expect.soft(page.getByText(/Não foi possível fechar o período/)).toHaveCount(0);
  await expect(dialog(page)).toHaveCount(0);
  await expect
    .poll(() => countOf(calls, COMMISSIONS_PATH), { message: "novas buscas do extrato" })
    .toBeGreaterThan(extractBefore);
});
