import { expect, test, type Locator, type Page } from "@playwright/test";
import { seedAuth, switchAuth } from "./fixtures/auth";
import { apiError } from "./fixtures/proxy-mock";
import {
  COMMISSIONS,
  COMMISSION_PAGE_SIZE,
  OWN_COMMISSIONS,
  type StubCommission,
  commissionsBody,
} from "./stub/fixtures";
import { moneyRows, totalRow } from "./fixtures/table";

// O extrato lista as comissões do mês corrente em páginas fixas do servidor.
// Os valores chegam do backend como string decimal: a tela precisa exibi-los em
// BRL ou, quando ilegíveis, recusar a linha inteira — um "R$ 0,00" inventado
// seria indistinguível de uma comissão legítima de zero.

const EXTRACT_URL = "/financial";
const COMMISSIONS_PATH = "/api/proxy/api/v1/commissions";

const rowOf = (page: Page, procedure: string): Locator =>
  page.getByRole("row").filter({ hasText: procedure });

const professionalColumn = (page: Page): Locator =>
  page.getByRole("columnheader", { name: "Profissional", exact: true });

const exportButton = (page: Page): Locator =>
  page.getByRole("main").getByRole("button", { name: /Exportar CSV|Exportando/ });

const closeButton = (page: Page): Locator =>
  page.getByRole("main").getByRole("button", { name: "Fechar período", exact: true });

const previousButton = (page: Page): Locator =>
  page.getByRole("button", { name: "Página anterior", exact: true });

const nextButton = (page: Page): Locator =>
  page.getByRole("button", { name: "Próxima página", exact: true });

const pagination = (page: Page): Locator =>
  page.getByRole("navigation", { name: "Paginação", exact: true });

const retryButton = (page: Page): Locator =>
  page.getByRole("button", { name: "Tentar novamente", exact: true });

const loadFailedHeading = (page: Page): Locator =>
  page.getByRole("heading", { name: "Não foi possível carregar", exact: true });

/** Query string de cada busca do extrato feita pelo browser, na ordem. */
function trackRequests(page: Page): URLSearchParams[] {
  const calls: URLSearchParams[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname === COMMISSIONS_PATH) calls.push(url.searchParams);
  });
  return calls;
}

const isCommissionsRequest = (url: URL): boolean => url.pathname === COMMISSIONS_PATH;

const NOW = new Date("2026-08-11T10:00:00.000-03:00");

const FIRST_PAGE_CHARGED = "R$ 5.050,50";
const FIRST_PAGE_CREDITED = "R$ 545,00";
const SECOND_PAGE_CHARGED = "R$ 300,00";
const SECOND_PAGE_CREDITED = "R$ 30,00";
const OWN_PAGE_CHARGED = "R$ 2.150,00";
const OWN_PAGE_CREDITED = "R$ 295,00";

/**
 * Avança os temporizadores da página o bastante para qualquer nova tentativa
 * agendada disparar — em vez de esperar tempo real — e fecha um round trip com a
 * página para que as requisições já emitidas tenham chegado ao teste.
 * Exige `page.clock.install()` antes da navegação.
 */
async function flushPendingRetries(page: Page): Promise<void> {
  await page.clock.runFor(30_000);
  await page.evaluate(() => undefined);
}

test("cada comissão traz data, procedimento, valor cobrado, comissão pactuada e valor creditado", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  await page.clock.setFixedTime(NOW);
  await page.goto(EXTRACT_URL);

  await expect(page.getByRole("heading", { name: "Comissões" })).toBeVisible();
  await expect(moneyRows(page)).toHaveCount(COMMISSION_PAGE_SIZE);

  // Percentual pactuado, monetários vindos como string ("150.00" → R$ 150,00).
  await expect
    .soft(rowOf(page, "Limpeza de pele profunda").getByRole("cell"))
    .toHaveText([
      "03/08/2026",
      "Limpeza de pele profunda",
      "Profissional E2E",
      "R$ 150,00",
      "30%",
      "R$ 45,00",
    ]);
  // Comissão pactuada em valor fixo aparece em BRL, não como percentual.
  await expect
    .soft(rowOf(page, "Aplicação de toxina botulínica").getByRole("cell"))
    .toHaveText([
      "05/08/2026",
      "Aplicação de toxina botulínica",
      "Dra. Helena Prado",
      "R$ 1.200,50",
      "R$ 80,00",
      "R$ 80,00",
    ]);
  await expect
    .soft(rowOf(page, "Peeling de diamante").getByRole("cell"))
    .toHaveText([
      "07/08/2026",
      "Peeling de diamante",
      "Profissional E2E",
      "R$ 2.000,00",
      "12,5%",
      "R$ 250,00",
    ]);
  await expect.soft(page.getByText("NaN")).toHaveCount(0);
});

test("a coluna Profissional aparece para a gestão e não para o profissional", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "owner" });
  await page.clock.setFixedTime(NOW);
  await page.goto(EXTRACT_URL);

  await expect(moneyRows(page)).toHaveCount(COMMISSION_PAGE_SIZE);
  await expect.soft(professionalColumn(page)).toBeVisible();
  await expect
    .soft(rowOf(page, "Aplicação de toxina botulínica").getByRole("cell").nth(2))
    .toHaveText("Dra. Helena Prado");

  await switchAuth(context, { role: "professional" });
  await page.goto(EXTRACT_URL);

  await expect(moneyRows(page)).toHaveCount(OWN_COMMISSIONS.length);
  await expect
    .soft(page.getByRole("heading", { name: "Comissões", exact: true, level: 1 }))
    .toBeVisible();
  await expect.soft(exportButton(page)).toHaveCount(0);
  await expect.soft(closeButton(page)).toHaveCount(0);
  await expect.soft(professionalColumn(page)).toHaveCount(0);
  await expect.soft(rowOf(page, "Limpeza de pele profunda").getByRole("cell")).toHaveText([
    "03/08/2026",
    "Limpeza de pele profunda",
    "R$ 150,00",
    "30%",
    "R$ 45,00",
  ]);
  await expect.soft(totalRow(page).getByRole("rowheader")).toHaveText("Total");
  await expect
    .soft(totalRow(page).getByRole("cell"))
    .toHaveText([OWN_PAGE_CHARGED, "", OWN_PAGE_CREDITED]);
  // Extrato de página única: nada de navegação, só a contagem do que está à vista.
  await expect.soft(pagination(page)).toHaveCount(0);
  await expect
    .soft(page.getByText(`Mostrando 1 a ${OWN_COMMISSIONS.length} de ${OWN_COMMISSIONS.length} comissões`))
    .toBeVisible();
});

test("a navegação de páginas anuncia a posição e pede a página sem tamanho próprio", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  await page.clock.setFixedTime(NOW);
  const calls = trackRequests(page);
  await page.goto(EXTRACT_URL);

  await expect(moneyRows(page)).toHaveCount(COMMISSION_PAGE_SIZE);
  await expect(
    page.getByText(`Mostrando 1 a ${COMMISSION_PAGE_SIZE} de ${COMMISSIONS.length} comissões`),
  ).toBeVisible();
  await expect(previousButton(page)).toBeDisabled();

  await nextButton(page).click();

  await expect(
    page.getByText(
      `Mostrando ${COMMISSION_PAGE_SIZE + 1} a ${COMMISSIONS.length} de ${COMMISSIONS.length} comissões`,
    ),
  ).toBeVisible();
  await expect(moneyRows(page)).toHaveCount(COMMISSIONS.length - COMMISSION_PAGE_SIZE);
  await expect(
    page.getByRole("cell", { name: "Sessão de manutenção 21", exact: true }),
  ).toBeVisible();
  await expect(nextButton(page)).toBeDisabled();

  await previousButton(page).click();

  await expect(
    page.getByText(`Mostrando 1 a ${COMMISSION_PAGE_SIZE} de ${COMMISSIONS.length} comissões`),
  ).toBeVisible();
  await expect(moneyRows(page)).toHaveCount(COMMISSION_PAGE_SIZE);

  // O tamanho da página é do servidor: a tela pede só qual página quer.
  expect(calls.filter((params) => params.get("per_page") !== null)).toEqual([]);
  expect(calls.map((params) => params.get("page")).slice(0, 2)).toEqual(["1", "2"]);
});

test("o extrato avisa que está carregando antes da resposta da busca", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  await page.clock.setFixedTime(NOW);

  let release = (): void => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(isCommissionsRequest, async (route) => {
    await held;
    await route.continue();
  });

  await page.goto(EXTRACT_URL);

  await expect(page.getByText("Carregando as comissões")).toBeVisible();
  await expect(moneyRows(page)).toHaveCount(0);
  await expect(totalRow(page)).toHaveCount(0);

  release();

  await expect(moneyRows(page)).toHaveCount(COMMISSION_PAGE_SIZE);
  await expect(page.getByText("Carregando as comissões")).toHaveCount(0);
});

test("período sem comissões mostra o aviso de extrato vazio", async ({ page, context }) => {
  await seedAuth(context, { role: "admin", fault: "commissions-empty" });
  await page.goto(EXTRACT_URL);

  await expect(
    page.getByRole("heading", { name: "Nenhuma comissão registrada neste período" }),
  ).toBeVisible();
  await expect(moneyRows(page)).toHaveCount(0);
  await expect(totalRow(page)).toHaveCount(0);
  await expect(nextButton(page)).toHaveCount(0);
  await expect.soft(page.getByText(/Mostrando \d+ a \d+ de/)).toHaveCount(0);
  await expect(loadFailedHeading(page)).toHaveCount(0);
});

test("valor creditado ilegível leva o extrato ao erro em vez de exibir zero", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });

  let amount: string | null = "";
  await page.route(isCommissionsRequest, async (route) => {
    const period = new URL(route.request().url()).searchParams.get("period") ?? "";
    // O backend pode devolver o valor vazio ou nulo; o tipo do stub não prevê.
    const broken = { ...COMMISSIONS[0], amount } as StubCommission;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(commissionsBody([broken], period, 1)),
    });
  });

  for (const unreadable of ["", " ", null]) {
    amount = unreadable;
    await page.goto(EXTRACT_URL);

    await expect.soft(loadFailedHeading(page), `valor creditado ${JSON.stringify(unreadable)}`)
      .toBeVisible();
    await expect.soft(retryButton(page)).toBeVisible();
    // Zero seria indistinguível de uma comissão legítima de R$ 0,00: nenhuma
    // peça do extrato que carregue valor pode chegar à tela.
    await expect.soft(page.getByText("Total de comissões", { exact: true })).toHaveCount(0);
    await expect
      .soft(page.getByRole("columnheader", { name: "Valor creditado", exact: true }))
      .toHaveCount(0);
    await expect.soft(moneyRows(page)).toHaveCount(0);
  }
});

test("período ilegível no resumo leva o extrato ao erro em vez de rotular o mês errado", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  await page.clock.setFixedTime(NOW);

  let period: unknown = undefined;
  await page.route(isCommissionsRequest, async (route) => {
    const body = commissionsBody([COMMISSIONS[0]], "2026-08", 1) as {
      data: unknown[];
      meta: Record<string, unknown>;
    };
    // O período pode faltar ou vir fora do formato; o tipo do stub não prevê.
    if (period === undefined) delete body.meta.period;
    else body.meta.period = period;

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(body),
    });
  });

  // Ausente quebraria o render; "2026-13" viraria janeiro de 2027 e "agosto/2026"
  // um "Invalid Date" — todos rotulariam um mês que não foi o consultado.
  for (const unreadable of [undefined, "2026-13", "2026-00", "2026-8", "agosto/2026", ""]) {
    period = unreadable;
    await page.goto(EXTRACT_URL);

    const label = `período ${JSON.stringify(unreadable)}`;
    await expect.soft(loadFailedHeading(page), label).toBeVisible();
    await expect.soft(page.getByText("Invalid Date"), label).toHaveCount(0);
    await expect.soft(page.getByText("NaN"), label).toHaveCount(0);
    await expect.soft(moneyRows(page), label).toHaveCount(0);
    // A tela continua de pé: o seletor de período segue no mês consultado.
    await expect.soft(page.getByRole("combobox", { name: "Mês" }), label).toHaveText("agosto");
  }
});

test("cada falha tem sua mensagem e só a falha do servidor é tentada de novo", async ({
  page,
  context,
}) => {
  const calls = trackRequests(page);
  // Relógio da página sob controle do teste: as novas tentativas só acontecem
  // quando o teste as adianta, nunca por tempo real decorrido.
  await page.clock.install({ time: NOW });

  await seedAuth(context, { role: "admin", fault: "commissions-forbidden" });
  await page.goto(EXTRACT_URL);

  await expect(
    page.getByRole("heading", { name: "Você não tem acesso ao módulo financeiro" }),
  ).toBeVisible();
  await expect.soft(page.getByText("Não foi possível carregar o extrato de comissões.")).toHaveCount(0);
  await expect.soft(retryButton(page)).toHaveCount(0);
  await expect
    .soft(page.getByRole("heading", { name: "Comissões", exact: true, level: 1 }))
    .toBeVisible();
  await expect.soft(exportButton(page)).toHaveCount(0);
  await expect.soft(closeButton(page)).toHaveCount(0);
  await expect.soft(page.getByRole("columnheader", { name: "Data", exact: true })).toHaveCount(0);
  // Permissão negada não muda sozinha: insistir na chamada só faria barulho.
  await flushPendingRetries(page);
  expect.soft(calls, "falha de permissão").toHaveLength(1);

  calls.length = 0;
  await switchAuth(context, { role: "admin", fault: "commissions-unreadable" });
  await page.goto(EXTRACT_URL);

  await expect(loadFailedHeading(page)).toBeVisible();
  // Nenhuma peça do extrato sobrevive à leitura recusada — zero ali seria lido
  // como comissão de R$ 0,00.
  await expect.soft(page.getByText("Total de comissões", { exact: true })).toHaveCount(0);
  await expect.soft(page.getByRole("columnheader", { name: "Data", exact: true })).toHaveCount(0);
  // Payload ilegível também não se conserta sozinho.
  await flushPendingRetries(page);
  expect.soft(calls, "payload ilegível").toHaveLength(1);

  calls.length = 0;
  await switchAuth(context, { role: "admin", fault: "commissions-unavailable" });
  await page.goto(EXTRACT_URL);

  await expect(loadFailedHeading(page)).toBeVisible();
  await expect(page.getByText("Não foi possível carregar o extrato de comissões.")).toBeVisible();
  // A falha do servidor pode ser transitória: uma segunda tentativa acontece.
  // Ela também é a prova de que adiantar o relógio dispara o que estava agendado
  // — sem isso, as duas asserções acima passariam sem esperar nada.
  await flushPendingRetries(page);
  expect.soft(calls, "falha do servidor").toHaveLength(2);
});

test("excesso de requisições no extrato não gasta uma segunda chamada", async ({
  page,
  context,
}) => {
  const calls = trackRequests(page);
  await page.clock.install({ time: NOW });
  await seedAuth(context, { role: "admin" });

  await page.route(isCommissionsRequest, async (route) => {
    await route.fulfill({
      status: 429,
      contentType: "application/json",
      headers: { "Retry-After": "45" },
      body: JSON.stringify(apiError("TOO_MANY_REQUESTS", "Muitas requisições.")),
    });
  });

  await page.goto(EXTRACT_URL);

  await expect(loadFailedHeading(page)).toBeVisible();
  await expect
    .soft(
      page.getByText(
        "Muitas requisições em pouco tempo. Aguarde 45 segundos antes de tentar de novo.",
      ),
    )
    .toBeVisible();
  await expect
    .soft(page.getByText("Não foi possível carregar o extrato de comissões."))
    .toHaveCount(0);
  await expect.soft(moneyRows(page)).toHaveCount(0);

  await flushPendingRetries(page);
  expect(calls).toHaveLength(1);
});

test("tentar novamente refaz a busca do mesmo período depois de falha do servidor", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  await page.clock.setFixedTime(new Date("2026-04-17T15:00:00.000-03:00"));
  const calls = trackRequests(page);

  let remainingFailures = 2;
  await page.route(isCommissionsRequest, async (route) => {
    if (remainingFailures > 0) {
      remainingFailures -= 1;
      return route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify(apiError("SERVER_ERROR", "Erro interno.")),
      });
    }
    return route.continue();
  });

  await page.goto(EXTRACT_URL);
  await expect(retryButton(page)).toBeVisible();

  await retryButton(page).click();

  await expect(moneyRows(page)).toHaveCount(COMMISSION_PAGE_SIZE);
  // O período consultado é o mês corrente e sobrevive à nova tentativa.
  expect(calls.map((params) => params.get("period"))).toEqual(["2026-04", "2026-04", "2026-04"]);
  expect(calls.at(-1)?.get("page")).toBe("1");
});

test("o rodapé soma as linhas visíveis e acompanha a troca de página", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  await page.clock.setFixedTime(NOW);
  await page.goto(EXTRACT_URL);

  await expect(moneyRows(page)).toHaveCount(COMMISSION_PAGE_SIZE);
  await expect(totalRow(page).getByRole("rowheader")).toHaveText("Total desta página");
  await expect(totalRow(page).getByRole("cell")).toHaveText([
    FIRST_PAGE_CHARGED,
    "",
    FIRST_PAGE_CREDITED,
  ]);

  await nextButton(page).click();

  await expect(moneyRows(page)).toHaveCount(COMMISSIONS.length - COMMISSION_PAGE_SIZE);
  await expect.soft(totalRow(page).getByRole("rowheader")).toHaveText("Total desta página");
  await expect.soft(totalRow(page).getByRole("cell")).toHaveText([
    SECOND_PAGE_CHARGED,
    "",
    SECOND_PAGE_CREDITED,
  ]);
});
