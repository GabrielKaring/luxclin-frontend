import { expect, test, type Locator, type Page } from "@playwright/test";
import { seedAuth, switchAuth } from "./fixtures/auth";
import { apiError } from "./fixtures/proxy-mock";
import {
  COMMISSION_PAGE_SIZE,
  COMMISSION_PROFESSIONALS,
  PRIOR_PROCEDURE_REVENUE,
  PROCEDURE_REVENUE,
  PROCEDURE_REVENUE_SAME_NAME,
  PROCEDURE_REVENUE_TAIL,
  PROFESSIONAL_WITHOUT_COMMISSIONS,
  revenueByProcedureFor,
} from "./stub/fixtures";

// O faturamento por procedimento é a distribuição da receita do período: o
// backend manda a lista inteira, já ordenada da maior para a menor, e sem linha
// de agrupamento — quem corta nos cinco maiores e soma a cauda em "Outros" é a
// tela. Duas coisas dependem disso e não são óbvias: a categoria do eixo é o id
// do procedimento, porque nome de procedimento não é único (o excluído do
// catálogo segue no histórico ao lado do recriado), e período sem atendimento
// concluído chega como lista vazia, não como lista zerada. Como toda leitura
// própria do painel, ela também tem de falhar sozinha.

const FINANCIAL_URL = "/financial";
const BY_PROCEDURE_PATH = "/api/proxy/api/v1/financial/revenue-by-procedure";
const PROFESSIONALS_PATH = "/api/proxy/api/v1/professionals";

const NOW = new Date("2026-08-18T10:00:00.000-03:00");

const FIRST = COMMISSION_PROFESSIONALS[0];

const CHART_TITLE = "Faturamento por procedimento";
const CHART_SUBTITLE = "Distribuição do faturamento de agosto de 2026.";
const CHART_FAILED = "Não foi possível carregar o faturamento por procedimento";
const EMPTY_TITLE = "Nenhum procedimento faturado neste período";
const DAILY_TITLE = "Faturamento por dia";
const OTHERS = "Outros";
const CLINIC_GROSS = "R$ 4.200,00";

const money = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

/** Valor como a tela escreve, com espaço comum no lugar do espaço fino. */
const brl = (value: number): string => money.format(value).replace(/\u00a0/g, " ");

const sectionWith = (page: Page, title: string): Locator =>
  page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: title, exact: true }) });

const chart = (page: Page): Locator => sectionWith(page, CHART_TITLE);

const dailyChart = (page: Page): Locator => sectionWith(page, DAILY_TITLE);

const chartTitle = (page: Page): Locator =>
  page.getByRole("heading", { name: CHART_TITLE, exact: true });

const bars = (page: Page): Locator => chart(page).locator(".recharts-bar-rectangle");

const axisTicks = (page: Page): Locator =>
  chart(page).locator(".recharts-yAxis-tick-labels .recharts-cartesian-axis-tick-value");

const tooltip = (page: Page): Locator => chart(page).locator(".recharts-tooltip-wrapper");

const chartFailed = (page: Page): Locator =>
  page.getByRole("heading", { name: CHART_FAILED, exact: true });

const emptyTitle = (page: Page): Locator =>
  page.getByRole("heading", { name: EMPTY_TITLE, exact: true });

const retryButton = (page: Page): Locator =>
  page.getByRole("button", { name: "Tentar novamente", exact: true });

const statCard = (page: Page, label: string): Locator =>
  page.getByText(label, { exact: true }).locator("..");

const commissionRows = (page: Page): Locator => page.getByRole("row").filter({ hasText: "R$" });

const monthSelect = (page: Page): Locator => page.getByRole("combobox", { name: "Mês" });

const professionalFilter = (page: Page): Locator =>
  page.getByRole("combobox", { name: "Filtrar por profissional" });

const isByProcedure = (url: URL): boolean => url.pathname === BY_PROCEDURE_PATH;

/** Query string de cada busca do gráfico feita pelo browser, na ordem. */
function trackRequests(page: Page): URLSearchParams[] {
  const calls: URLSearchParams[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (isByProcedure(url)) calls.push(url.searchParams);
  });
  return calls;
}

/** Adianta os temporizadores da página para qualquer nova tentativa disparar. */
async function flushPendingRetries(page: Page): Promise<void> {
  await page.clock.runFor(30_000);
  await page.evaluate(() => undefined);
}

type Rect = { y: number; width: number };

/** Retângulos desenhados, na ordem em que a tela os montou. */
async function drawnBars(page: Page): Promise<Rect[]> {
  await expect(bars(page).first()).toBeAttached();

  return chart(page)
    .locator(".recharts-bar-rectangle .recharts-rectangle")
    .evaluateAll((nodes) =>
      nodes.map((node) => ({
        y: Number(node.getAttribute("y")),
        width: Number(node.getAttribute("width")),
      })),
    );
}

/**
 * Rótulos do eixo, na ordem desenhada e sem espaço: nome longo é quebrado em
 * várias linhas dentro do eixo, e a quebra não faz parte do rótulo.
 */
async function axisLabels(page: Page): Promise<string[]> {
  await expect(axisTicks(page).first()).toBeAttached();

  return (await axisTicks(page).allTextContents()).map((label) => label.replace(/\s+/g, ""));
}

const squeeze = (name: string): string => name.replace(/\s+/g, "");

const labelOf = (row: { name: string; is_deleted?: unknown }): string =>
  row.is_deleted === true ? `${row.name} (excluído)` : row.name;

async function hoverBar(page: Page, index: number): Promise<void> {
  const bar = bars(page).nth(index);
  await bar.scrollIntoViewIfNeeded();
  const box = await bar.boundingBox();
  if (!box) throw new Error(`barra ${index} sem área desenhada`);

  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width / 2, y - 1);
  await page.mouse.move(box.x + box.width / 2, y);
}

const MOCKED_CLOCK_HYDRATION_MISMATCH = [
  /Hydration failed because the server rendered text didn't match the client/,
  /Minified React error #418/,
];

function collectConsoleProblems(page: Page): string[] {
  const problems: string[] = [];
  const isProblem = (text: string) =>
    !MOCKED_CLOCK_HYDRATION_MISMATCH.some((noise) => noise.test(text));

  page.on("console", (message) => {
    if (message.type() === "error" && isProblem(message.text())) problems.push(message.text());
  });
  page.on("pageerror", (error) => {
    if (isProblem(error.message)) problems.push(error.message);
  });

  return problems;
}

async function openPanel(
  page: Page,
  context: Parameters<typeof seedAuth>[0],
  options: Parameters<typeof seedAuth>[1] = {},
): Promise<void> {
  await seedAuth(context, { role: "admin", ...options });
  await page.clock.setFixedTime(NOW);
  await page.goto(FINANCIAL_URL);
}

/** Lista de profissionais servida ao browser, para o filtro do painel. */
async function serveProfessionals(page: Page, people: readonly unknown[]): Promise<void> {
  await page.route(
    (url) => url.pathname === PROFESSIONALS_PATH,
    (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: people }),
      }),
  );
}

/** Serve a coleção que o teste escolher, no lugar da do stub. */
async function serveRows(page: Page, rows: () => readonly unknown[]): Promise<void> {
  await page.route(isByProcedure, (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ data: rows() }),
    }),
  );
}

async function selectMonth(page: Page, month: string): Promise<void> {
  await monthSelect(page).click();
  await page.getByRole("option", { name: month, exact: true }).click();
}

test("acima do corte a tela mostra os cinco maiores e agrupa a cauda, na ordem que o backend mandou", async ({
  page,
  context,
}) => {
  await openPanel(page, context);

  await expect(chartTitle(page)).toBeVisible();
  await expect.soft(page.getByText(CHART_SUBTITLE, { exact: true })).toBeVisible();
  // A distribuição não substitui a série do mês: as duas leituras convivem.
  await expect.soft(dailyChart(page).locator(".recharts-surface")).toBeVisible();

  // Sete procedimentos no mês: cinco barras próprias mais uma de agrupamento.
  await expect(bars(page)).toHaveCount(6);
  const top = PROCEDURE_REVENUE.slice(0, 5);
  expect
    .soft(await axisLabels(page))
    .toEqual([...top.map((row) => squeeze(row.name)), OTHERS]);
  // O sexto e o sétimo procedimentos foram para dentro do agrupamento: o nome
  // deles não aparece no eixo.
  for (const row of PROCEDURE_REVENUE_TAIL) {
    await expect.soft(chart(page).getByText(row.name), row.name).toHaveCount(0);
  }

  // A ordem do backend é preservada: a barra mais longa fica no topo, e cada
  // barra seguinte é mais curta que a anterior.
  const drawn = await drawnBars(page);
  expect
    .soft(drawn.map((bar) => bar.y))
    .toEqual([...drawn.map((bar) => bar.y)].sort((left, right) => left - right));
  const ranked = drawn.slice(0, 5);
  for (let index = 1; index < ranked.length; index += 1) {
    expect.soft(ranked[index].width, `barra ${index}`).toBeLessThan(ranked[index - 1].width);
  }
  // O agrupamento fecha a leitura, e não disputa posição no ranking: a soma da
  // cauda aqui é maior que a quinta barra, e mesmo assim ele fica por último.
  expect.soft(drawn.at(-1)?.width).toBeGreaterThan(ranked[4].width);

  await hoverBar(page, 0);
  await expect(tooltip(page)).toContainText(PROCEDURE_REVENUE[0].name);
  await expect.soft(tooltip(page)).toContainText(brl(PROCEDURE_REVENUE[0].revenue));

  // "Outros" vale a soma da cauda, não o maior dela nem a primeira linha
  // descartada: é a única forma de o gráfico continuar somando o faturamento.
  const tail = PROCEDURE_REVENUE_TAIL.reduce((sum, row) => sum + row.revenue, 0);
  await hoverBar(page, 5);
  await expect(tooltip(page)).toContainText(OTHERS);
  await expect.soft(tooltip(page)).toContainText(brl(tail));
  // E a distribuição fecha com o faturamento do período.
  const shown = PROCEDURE_REVENUE.slice(0, 5).reduce((sum, row) => sum + row.revenue, 0) + tail;
  await expect.soft(statCard(page, "Faturamento bruto")).toContainText(brl(shown));
  await expect.soft(statCard(page, "Faturamento bruto")).toContainText(CLINIC_GROSS);

  // Outro mês, com menos procedimentos que o corte: agrupar aqui inventaria uma
  // categoria que não existe.
  await selectMonth(page, "julho");
  await expect(bars(page)).toHaveCount(PRIOR_PROCEDURE_REVENUE.length);
  expect
    .soft(await axisLabels(page))
    .toEqual(PRIOR_PROCEDURE_REVENUE.map((row) => squeeze(row.name)));
  await expect.soft(chart(page).getByText(OTHERS, { exact: true })).toHaveCount(0);
  await expect
    .soft(page.getByText("Distribuição do faturamento de julho de 2026.", { exact: true }))
    .toBeVisible();
});

test("o corte é nos cinco: com cinco procedimentos nenhuma barra é agrupada, com seis a sexta vira a cauda", async ({
  page,
  context,
}) => {
  const rows = PROCEDURE_REVENUE.slice(0, 6);
  let served: readonly unknown[] = rows.slice(0, 5);
  await serveRows(page, () => served);
  await openPanel(page, context);

  // Exatamente no corte: cinco procedimentos, cinco barras, cada uma com nome
  // próprio.
  await expect(bars(page)).toHaveCount(5);
  expect.soft(await axisLabels(page)).toEqual(rows.slice(0, 5).map((row) => squeeze(row.name)));
  await expect.soft(chart(page).getByText(OTHERS, { exact: true })).toHaveCount(0);

  served = rows;
  await page.reload();

  // Um procedimento acima do corte: seis barras, e a sexta é o agrupamento — o
  // último procedimento perde o nome próprio, não a receita.
  await expect(bars(page)).toHaveCount(6);
  const sixth = rows[5];
  expect
    .soft(await axisLabels(page))
    .toEqual([...rows.slice(0, 5).map((row) => squeeze(row.name)), OTHERS]);
  await expect.soft(chart(page).getByText(sixth.name)).toHaveCount(0);

  await hoverBar(page, 5);
  await expect(tooltip(page)).toContainText(OTHERS);
  await expect.soft(tooltip(page)).toContainText(brl(sixth.revenue));
});

test("dois procedimentos com o mesmo nome desenham duas barras distinguíveis, cada uma com o seu valor", async ({
  page,
  context,
}) => {
  const problems = collectConsoleProblems(page);

  await serveRows(page, () => PROCEDURE_REVENUE_SAME_NAME);
  await openPanel(page, context);

  // Três linhas, três barras: o procedimento excluído do catálogo e o recriado
  // com o mesmo nome são receitas distintas, e colapsar as duas na mesma banda
  // do eixo faria uma delas desaparecer do gráfico.
  await expect(bars(page)).toHaveCount(PROCEDURE_REVENUE_SAME_NAME.length);

  const [live, , deleted] = PROCEDURE_REVENUE_SAME_NAME;
  const labels = await axisLabels(page);
  expect.soft(labels).toEqual(PROCEDURE_REVENUE_SAME_NAME.map((row) => squeeze(labelOf(row))));
  // As duas posições do nome repetido têm de ser legíveis uma contra a outra: a
  // do procedimento excluído do catálogo leva a marca, a do que ainda existe
  // não, e nenhum rótulo do eixo se repete.
  expect
    .soft(labels.filter((label) => label.includes("(excluído)")))
    .toEqual([squeeze(labelOf(deleted))]);
  expect.soft(labels).toContain(squeeze(live.name));
  expect.soft(new Set(labels).size).toBe(labels.length);

  // Cada barra guarda o seu próprio valor: nem soma das duas, nem uma só.
  const drawn = await drawnBars(page);
  expect.soft(drawn[0].width).toBeGreaterThan(drawn[1].width);
  expect.soft(drawn[1].width).toBeGreaterThan(drawn[2].width);

  for (const [index, row] of PROCEDURE_REVENUE_SAME_NAME.entries()) {
    await hoverBar(page, index);
    await expect(tooltip(page), row.name).toContainText(labelOf(row));
    await expect.soft(tooltip(page), `${row.name} #${index}`).toContainText(brl(row.revenue));
  }

  // E o vivo não é apresentado como excluído por vizinhança com o homônimo.
  await hoverBar(page, 0);
  await expect(tooltip(page)).not.toContainText("(excluído)");

  // Nome repetido não pode servir de chave: duas linhas com a mesma chave o
  // React reclama, e o gráfico perde uma delas silenciosamente.
  expect(problems).toEqual([]);
});

test("a marca de excluído sai só quando o backend manda o campo em true", async ({
  page,
  context,
}) => {
  const problems = collectConsoleProblems(page);

  type Row = Record<string, unknown>;
  let patch: (rows: Row[]) => Row[] = (rows) => rows;
  const source = PROCEDURE_REVENUE as unknown as Row[];
  await serveRows(page, () => patch(source.map((row) => ({ ...row }))));
  await openPanel(page, context);

  const plain = [...PROCEDURE_REVENUE.slice(0, 5).map((row) => squeeze(row.name)), OTHERS];

  // Procedimento que continua no catálogo não ganha decoração nenhuma: a marca
  // é de excluído, não de desativado nem de "veio do backend".
  await expect(bars(page)).toHaveCount(6);
  expect.soft(await axisLabels(page)).toEqual(plain);

  // Campo ausente degrada para "não excluído", em vez de recusar a leitura: ao
  // contrário do id e do nome, a marca só decora o rótulo, e faltar ela não
  // pode custar o gráfico inteiro.
  patch = (rows) =>
    rows.map((row) => {
      delete row.is_deleted;
      return row;
    });
  await page.reload();

  await expect(bars(page)).toHaveCount(6);
  expect.soft(await axisLabels(page)).toEqual(plain);
  await expect.soft(chartFailed(page)).toHaveCount(0);
  await expect.soft(retryButton(page)).toHaveCount(0);
  await expect.soft(emptyTitle(page)).toHaveCount(0);
  await expect.soft(statCard(page, "Faturamento bruto")).toContainText(CLINIC_GROSS);

  // Valor que não é booleano também degrada para "não excluído": marcar a barra
  // por qualquer coisa que pareça verdadeira inventaria exclusão que não houve.
  for (const value of ["true", "false", 1, 0, null]) {
    const label = JSON.stringify(value);
    patch = (rows) => rows.map((row, index) => (index === 0 ? { ...row, is_deleted: value } : row));
    await page.reload();

    await expect(bars(page), label).toHaveCount(6);
    expect.soft(await axisLabels(page), label).toEqual(plain);
    await expect.soft(chartFailed(page), label).toHaveCount(0);
  }

  expect(problems).toEqual([]);
});

test("o agrupamento da cauda não herda a marca das linhas excluídas que ele soma", async ({
  page,
  context,
}) => {
  // Cauda inteira excluída do catálogo, e um dos cinco maiores também: a marca
  // pertence ao procedimento, e "Outros" não é um procedimento — é a soma da
  // cauda, que pode juntar excluído e vivo na mesma barra.
  const rows = PROCEDURE_REVENUE.map((row, index) =>
    index >= 5 || index === 2 ? { ...row, is_deleted: true } : row,
  );
  await serveRows(page, () => rows);
  await openPanel(page, context);

  await expect(bars(page)).toHaveCount(6);
  const labels = await axisLabels(page);
  expect
    .soft(labels)
    .toEqual([...rows.slice(0, 5).map((row) => squeeze(labelOf(row))), OTHERS]);
  expect.soft(labels.filter((label) => label.includes("(excluído)"))).toHaveLength(1);
  expect.soft(labels.at(-1)).toBe(OTHERS);

  await hoverBar(page, 2);
  await expect(tooltip(page)).toContainText(labelOf(rows[2]));

  const tail = PROCEDURE_REVENUE_TAIL.reduce((sum, row) => sum + row.revenue, 0);
  await hoverBar(page, 5);
  await expect(tooltip(page)).toContainText(OTHERS);
  await expect.soft(tooltip(page)).not.toContainText("(excluído)");
  // O agrupamento continua valendo a soma da cauda: a marca não muda o valor.
  await expect.soft(tooltip(page)).toContainText(brl(tail));
});

test("período sem atendimento concluído explica a ausência em vez de desenhar gráfico vazio", async ({
  page,
  context,
}) => {
  await openPanel(page, context, { fault: "revenue-by-procedure-empty" });

  await expect(emptyTitle(page)).toBeVisible();
  await expect
    .soft(page.getByText("Nenhum atendimento foi concluído em agosto de 2026.", { exact: true }))
    .toBeVisible();
  // Lista vazia é ausência de movimento, não falha de leitura.
  await expect.soft(bars(page)).toHaveCount(0);
  await expect.soft(chartFailed(page)).toHaveCount(0);
  await expect.soft(chart(page).getByRole("button", { name: "Tentar novamente" })).toHaveCount(0);
  // A seção continua dizendo de que mês ela fala.
  await expect.soft(chartTitle(page)).toBeVisible();
  await expect.soft(page.getByText(CHART_SUBTITLE, { exact: true })).toBeVisible();
  // O resto do painel não depende deste gráfico — nem o gráfico vizinho.
  await expect.soft(dailyChart(page).locator(".recharts-surface")).toBeVisible();
  await expect(statCard(page, "Faturamento bruto")).toContainText(CLINIC_GROSS);
  await expect(commissionRows(page)).toHaveCount(COMMISSION_PAGE_SIZE);
});

test("o gráfico acompanha o filtro por profissional, e o vazio filtrado fala dele", async ({
  page,
  context,
}) => {
  const calls = trackRequests(page);
  await serveProfessionals(page, [FIRST, PROFESSIONAL_WITHOUT_COMMISSIONS]);
  await openPanel(page, context);

  await expect(bars(page)).toHaveCount(6);
  expect.soft(calls.at(-1)?.get("period")).toBe("2026-08");
  expect.soft(calls.at(-1)?.get("professional_id")).toBeNull();

  await professionalFilter(page).click();
  await page.getByRole("option", { name: FIRST.name, exact: true }).click();

  // A distribuição passa a ser a do profissional: menos procedimentos, e sem
  // cauda para agrupar.
  const own = revenueByProcedureFor("2026-08", FIRST.id);
  await expect(bars(page)).toHaveCount(own.length);
  expect.soft(await axisLabels(page)).toEqual(own.map((row) => squeeze(row.name)));
  await expect.soft(chart(page).getByText(OTHERS, { exact: true })).toHaveCount(0);
  expect.soft(calls.at(-1)?.get("professional_id")).toBe(FIRST.id);

  await hoverBar(page, 0);
  await expect(tooltip(page)).toContainText(brl(own[0].revenue));

  await professionalFilter(page).click();
  await page
    .getByRole("option", { name: PROFESSIONAL_WITHOUT_COMMISSIONS.name, exact: true })
    .click();

  // Profissional que não atendeu no mês: o vazio precisa dizer que a ausência é
  // dele, e não da clínica inteira.
  await expect(emptyTitle(page)).toBeVisible();
  await expect
    .soft(
      page.getByText("Este profissional não concluiu atendimento em agosto de 2026.", {
        exact: true,
      }),
    )
    .toBeVisible();
  await expect
    .soft(page.getByText("Nenhum atendimento foi concluído em agosto de 2026."))
    .toHaveCount(0);
  await expect.soft(bars(page)).toHaveCount(0);
  expect.soft(calls.at(-1)?.get("professional_id")).toBe(PROFESSIONAL_WITHOUT_COMMISSIONS.id);
});

test("falha na carga avisa só nesta seção, e tentar novamente refaz a busca do mesmo período", async ({
  page,
  context,
}) => {
  const calls = trackRequests(page);
  let remainingFailures = 2;
  await page.route(isByProcedure, (route) => {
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

  await openPanel(page, context);

  await expect(chartFailed(page)).toBeVisible();
  await expect
    .soft(chart(page).getByText("O restante do painel continua disponível."))
    .toBeVisible();
  // O erro é do bloco: o aviso e a ação moram dentro da própria seção, e são a
  // única oferta de nova tentativa na tela.
  await expect.soft(chart(page).getByRole("button", { name: "Tentar novamente" })).toBeVisible();
  await expect.soft(retryButton(page)).toHaveCount(1);
  await expect.soft(bars(page)).toHaveCount(0);

  // O gráfico vizinho lê outra rota, e não cai com esta.
  await expect.soft(dailyChart(page).locator(".recharts-surface")).toBeVisible();
  await expect
    .soft(dailyChart(page).getByRole("button", { name: "Tentar novamente" }))
    .toHaveCount(0);
  await expect
    .soft(page.getByRole("heading", { name: "Não foi possível carregar o faturamento por dia" }))
    .toHaveCount(0);

  // E o resto do painel fica de pé: o resumo, o fechamento e o extrato.
  const kpis: [string, string][] = [
    ["Faturamento bruto", CLINIC_GROSS],
    ["Comissões do período", "R$ 575,00"],
    ["Resultado líquido", "R$ 3.625,00"],
  ];
  for (const [label, value] of kpis) {
    await expect.soft(statCard(page, label), label).toContainText(value);
  }
  await expect
    .soft(page.getByRole("main").getByRole("button", { name: "Fechar período", exact: true }))
    .toBeVisible();
  await expect(commissionRows(page)).toHaveCount(COMMISSION_PAGE_SIZE);

  await chart(page).getByRole("button", { name: "Tentar novamente" }).click();

  await expect(bars(page)).toHaveCount(6);
  await expect.soft(chartFailed(page)).toHaveCount(0);
  // A nova tentativa é do período que está na tela, não do mês corrente por
  // acaso: o período consultado sobrevive à falha.
  expect(calls.map((params) => params.get("period"))).toEqual(["2026-08", "2026-08", "2026-08"]);
});

test("excesso de requisições anuncia a espera em minutos e não gasta uma segunda chamada", async ({
  page,
  context,
}) => {
  const calls = trackRequests(page);
  await page.clock.install({ time: NOW });
  await page.route(isByProcedure, (route) =>
    route.fulfill({
      status: 429,
      contentType: "application/json",
      headers: { "Retry-After": "3600" },
      body: JSON.stringify(apiError("TOO_MANY_REQUESTS", "Muitas requisições.")),
    }),
  );

  await seedAuth(context, { role: "admin" });
  await page.goto(FINANCIAL_URL);

  await expect(chartFailed(page)).toBeVisible();
  await expect
    .soft(
      chart(page).getByText(
        "Muitas requisições em pouco tempo. Aguarde 60 minutos antes de tentar de novo.",
      ),
    )
    .toBeVisible();
  await expect.soft(page.getByText("3600 segundos")).toHaveCount(0);
  await expect.soft(chart(page).getByText("O restante do painel continua disponível.")).toHaveCount(0);
  await expect.soft(chart(page).getByRole("button", { name: "Tentar novamente" })).toBeVisible();
  await expect.soft(bars(page)).toHaveCount(0);

  await flushPendingRetries(page);
  expect(calls).toHaveLength(1);
});

test("a queda do gráfico vizinho não leva a distribuição com ela", async ({ page, context }) => {
  await openPanel(page, context, { fault: "revenue-daily-unavailable" });

  // Os dois gráficos convivem na mesma faixa e leem rotas diferentes: o que
  // caiu avisa e oferece nova tentativa, o outro desenha normalmente.
  await expect(
    dailyChart(page).getByRole("heading", {
      name: "Não foi possível carregar o faturamento por dia",
    }),
  ).toBeVisible();
  await expect
    .soft(dailyChart(page).getByRole("button", { name: "Tentar novamente" }))
    .toBeVisible();

  await expect(bars(page)).toHaveCount(6);
  await expect.soft(chartFailed(page)).toHaveCount(0);
  await expect.soft(chart(page).getByRole("button", { name: "Tentar novamente" })).toHaveCount(0);
  await expect.soft(emptyTitle(page)).toHaveCount(0);
  await expect.soft(retryButton(page)).toHaveCount(1);
});

test("sem permissão de relatório a seção não chega à tela, e não insiste", async ({
  page,
  context,
}) => {
  const calls = trackRequests(page);
  await page.clock.install({ time: NOW });
  await seedAuth(context, { role: "admin", fault: "revenue-by-procedure-forbidden" });

  await page.goto(FINANCIAL_URL);

  await expect(commissionRows(page)).toHaveCount(COMMISSION_PAGE_SIZE);
  // Permissão negada não vira aviso próprio nem botão que nunca vai passar.
  await expect(chartTitle(page)).toHaveCount(0);
  await expect.soft(page.getByText(CHART_SUBTITLE)).toHaveCount(0);
  await expect.soft(chartFailed(page)).toHaveCount(0);
  await expect.soft(retryButton(page)).toHaveCount(0);
  await expect.soft(emptyTitle(page)).toHaveCount(0);
  await expect.soft(statCard(page, "Faturamento bruto")).toContainText(CLINIC_GROSS);

  await expect.poll(() => calls.length).toBe(1);

  await flushPendingRetries(page);
  expect.soft(calls).toHaveLength(1);
});

test("coleção ilegível recusa o gráfico sem oferecer nova tentativa", async ({ page, context }) => {
  let broken: Record<string, unknown> = {};
  let dropped: string | null = null;
  await serveRows(page, () => {
    const [first, ...rest] = PROCEDURE_REVENUE as unknown as Record<string, unknown>[];
    const head = { ...first, ...broken };
    if (dropped) delete head[dropped];
    return [head, ...rest];
  });

  await seedAuth(context, { role: "admin" });
  await page.clock.setFixedTime(NOW);

  // O backend pode mandar a linha sem procedimento a que ela pertence, sem nome
  // para rotular a barra, ou com um faturamento que não é número: em nenhum dos
  // três a tela tem como desenhar a distribuição.
  const unreadable: { label: string; patch?: Record<string, unknown>; drop?: string }[] = [
    { label: "sem identificador", patch: { procedure_id: "" } },
    { label: "identificador só com espaço", patch: { procedure_id: "   " } },
    { label: "identificador ausente", drop: "procedure_id" },
    { label: "sem nome", patch: { name: "" } },
    { label: "nome ausente", drop: "name" },
    { label: "faturamento vazio", patch: { revenue: "" } },
    { label: "faturamento nulo", patch: { revenue: null } },
    { label: "faturamento por extenso", patch: { revenue: "mil e duzentos" } },
  ];

  for (const { label, patch, drop } of unreadable) {
    broken = patch ?? {};
    dropped = drop ?? null;
    await page.goto(FINANCIAL_URL);

    await expect.soft(chartFailed(page), label).toBeVisible();
    // Dado que não deu para ler não volta a dar por insistência.
    await expect.soft(retryButton(page), label).toHaveCount(0);
    // O aviso diz em que leitura o dado falhou: o faturamento por dia é outra
    // rota, e o extrato é outro bloco.
    await expect
      .soft(chart(page).getByText(/no faturamento por procedimento\./), label)
      .toBeVisible();
    await expect.soft(page.getByText(/no faturamento por dia\./), label).toHaveCount(0);
    await expect.soft(page.getByText(/no extrato de comissões/), label).toHaveCount(0);
    // Descartar a linha ilegível e desenhar o resto encolheria a distribuição
    // sem avisar.
    await expect.soft(bars(page), label).toHaveCount(0);
    await expect.soft(emptyTitle(page), label).toHaveCount(0);
    await expect.soft(statCard(page, "Faturamento bruto"), label).toContainText(CLINIC_GROSS);
  }
});

test("a distribuição é da gestão, e sobrevive à clínica sem comissão", async ({ page, context }) => {
  const calls = trackRequests(page);
  await openPanel(page, context, { fault: "clinic-without-commission" });

  // Desligar a comissão não desliga o dinheiro que entrou.
  await expect(chartTitle(page)).toBeVisible();
  await expect(bars(page)).toHaveCount(6);
  await expect.soft(dailyChart(page).locator(".recharts-surface")).toBeVisible();
  await expect.soft(statCard(page, "Faturamento bruto")).toContainText(CLINIC_GROSS);
  await expect.soft(page.getByText("Comissões do período", { exact: true })).toHaveCount(0);

  await switchAuth(context, { role: "professional", fault: "clinic-without-commission" });
  await page.goto(FINANCIAL_URL);

  await expect(monthSelect(page)).toBeVisible();
  // A distribuição da clínica é consolidado, e consolidado é da gestão.
  await expect(chartTitle(page)).toHaveCount(0);
  await expect.soft(bars(page)).toHaveCount(0);
  await expect.soft(page.getByText(CHART_SUBTITLE)).toHaveCount(0);
  expect.soft(calls.filter((params) => params.get("period") === "2026-08")).toHaveLength(1);
});
