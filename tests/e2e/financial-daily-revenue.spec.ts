import { expect, test, type Locator, type Page } from "@playwright/test";
import { seedAuth, switchAuth } from "./fixtures/auth";
import { apiError } from "./fixtures/proxy-mock";
import {
  COMMISSION_PAGE_SIZE,
  COMMISSION_PROFESSIONALS,
  PROFESSIONAL_WITHOUT_COMMISSIONS,
  daysInPeriod,
  revenueDailyFor,
} from "./stub/fixtures";

// O faturamento por dia é uma leitura à parte do consolidado e do extrato: o
// backend devolve o mês inteiro, com o dia parado presente valendo zero — nunca
// lacuna, nunca lista vazia. Por isso o mês inteiro zerado precisa ser
// apresentado como ausência de faturamento, e não como um gráfico rasteiro
// indistinguível de erro de leitura. E por ser leitura própria, ela tem de
// falhar sozinha: nem o resumo, nem o fechamento, nem o extrato caem com ela.

const FINANCIAL_URL = "/financial";
const REVENUE_DAILY_PATH = "/api/proxy/api/v1/financial/revenue-daily";
const PROFESSIONALS_PATH = "/api/proxy/api/v1/professionals";

const NOW = new Date("2026-08-18T10:00:00.000-03:00");

const FIRST = COMMISSION_PROFESSIONALS[0];

const CHART_TITLE = "Faturamento por dia";
const CHART_SUBTITLE = "Atendimentos concluídos ao longo de agosto de 2026.";
const CHART_FAILED = "Não foi possível carregar o faturamento por dia";
const EMPTY_TITLE = "Nenhum faturamento neste período";
const CLINIC_GROSS = "R$ 4.200,00";

const chart = (page: Page): Locator =>
  page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: CHART_TITLE, exact: true }) });

const chartTitle = (page: Page): Locator =>
  page.getByRole("heading", { name: CHART_TITLE, exact: true });

const surface = (page: Page): Locator => chart(page).locator(".recharts-surface");

const curve = (page: Page): Locator => chart(page).locator(".recharts-area-curve");

const axisTicks = (page: Page): Locator =>
  chart(page).locator(".recharts-xAxis-tick-labels .recharts-cartesian-axis-tick-value");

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

const isRevenueDaily = (url: URL): boolean => url.pathname === REVENUE_DAILY_PATH;

/** Query string de cada busca do gráfico feita pelo browser, na ordem. */
function trackRequests(page: Page): URLSearchParams[] {
  const calls: URLSearchParams[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (isRevenueDaily(url)) calls.push(url.searchParams);
  });
  return calls;
}

/** Adianta os temporizadores da página para qualquer nova tentativa disparar. */
async function flushPendingRetries(page: Page): Promise<void> {
  await page.clock.runFor(30_000);
  await page.evaluate(() => undefined);
}

type Point = { x: number; y: number };

/**
 * Pontos que a linha realmente desenhou, em coordenadas do próprio SVG. É o que
 * distingue um dia zerado — ponto colado no eixo — de um dia ausente da série,
 * que não vira ponto nenhum.
 */
async function drawnPoints(page: Page): Promise<Point[]> {
  await expect(curve(page)).toBeAttached();
  const path = await curve(page).getAttribute("d");

  return [...(path ?? "").matchAll(/([\d.]+),([\d.]+)/g)].map((match) => ({
    x: Number(match[1]),
    y: Number(match[2]),
  }));
}

/** Rótulos do eixo horizontal, na ordem desenhada. */
async function axisDays(page: Page): Promise<string[]> {
  await expect(axisTicks(page).first()).toBeAttached();

  return (await axisTicks(page).allTextContents()).map((label) => label.trim());
}

/**
 * Aponta o mouse na coluna do dia pedido — o gesto que abre o tooltip. A coluna
 * é deduzida do espaçamento da série, e não dos rótulos do eixo: o eixo omite
 * rótulos para não empilhar texto, mas todo dia tem coluna.
 */
async function hoverDay(page: Page, day: number): Promise<void> {
  const points = await drawnPoints(page);
  const spacing = points[1].x - points[0].x;
  await surface(page).scrollIntoViewIfNeeded();
  const box = await surface(page).boundingBox();
  const width = Number(await surface(page).getAttribute("width"));
  if (!box) throw new Error("gráfico sem área desenhada");

  const scale = box.width / width;
  const x = box.x + (points[0].x + (day - 1) * spacing) * scale;
  const middle = box.y + box.height / 2;

  await page.mouse.move(x, middle - 1);
  await page.mouse.move(x, middle);
}

async function openPanel(
  page: Page,
  context: Parameters<typeof seedAuth>[0],
  options: Parameters<typeof seedAuth>[1] = {},
  now: Date = NOW,
): Promise<void> {
  await seedAuth(context, { role: "admin", ...options });
  await page.clock.setFixedTime(now);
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

async function selectMonth(page: Page, month: string): Promise<void> {
  await monthSelect(page).click();
  await page.getByRole("option", { name: month, exact: true }).click();
}

test("cada dia do mês consultado é um ponto, e o dia sem atendimento vale zero", async ({
  page,
  context,
}) => {
  // Um mês já encerrado: nada aqui depende de onde a linha para hoje.
  await openPanel(page, context, {}, new Date("2026-04-09T10:00:00.000-03:00"));

  await expect(chartTitle(page)).toBeVisible();
  await selectMonth(page, "fevereiro");
  await expect(surface(page)).toBeVisible();

  // Fevereiro tem 28 dias, e todos são ponto: nem 29, nem parar no 27.
  const february = await drawnPoints(page);
  expect.soft(february).toHaveLength(28);
  expect
    .soft(february.map((point) => point.x))
    .toEqual([...february.map((point) => point.x)].sort((left, right) => left - right));
  // O eixo cobre o mês inteiro, sem inventar dia que fevereiro não tem.
  const februaryAxis = await axisDays(page);
  expect.soft(februaryAxis.at(0)).toBe("01");
  expect.soft(februaryAxis.at(-1)).toBe("28");
  expect.soft(februaryAxis).not.toContain("29");

  // Dia parado é ponto no eixo, não lacuna: ele fica na base, junto do zero, e
  // o dia que faturou sobe. Se o backend omitisse o dia, não haveria ponto.
  const base = Math.max(...february.map((point) => point.y));
  expect.soft(february[1].y, "dia 02, sem atendimento").toBe(base);
  expect.soft(february[2].y, "dia 03, com atendimento").toBeLessThan(base);

  // E o valor do dia parado é zero de verdade, dito por extenso no tooltip.
  await hoverDay(page, 2);
  await expect(tooltip(page)).toContainText("02 de fevereiro");
  await expect.soft(tooltip(page)).toContainText("R$ 0,00");

  await hoverDay(page, 3);
  await expect(tooltip(page)).toContainText("03 de fevereiro");
  await expect.soft(tooltip(page)).toContainText("R$ 150,00");

  // Mês de 31 dias: a série acompanha o tamanho do mês consultado.
  await selectMonth(page, "janeiro");
  await expect(async () => {
    expect(await drawnPoints(page)).toHaveLength(31);
  }).toPass();
  expect.soft((await axisDays(page)).at(-1)).toBe("31");

  await hoverDay(page, 31);
  await expect(tooltip(page)).toContainText("31 de janeiro");
  await expect.soft(tooltip(page)).toContainText("R$ 0,00");
});

test("mês inteiro sem faturamento explica a ausência em vez de desenhar linha rasteira", async ({
  page,
  context,
}) => {
  await openPanel(page, context, { fault: "revenue-daily-empty" });

  await expect(emptyTitle(page)).toBeVisible();
  await expect
    .soft(
      page.getByText("Nenhum atendimento gerou faturamento em agosto de 2026.", { exact: true }),
    )
    .toBeVisible();
  // Série zerada não é falha de leitura, e uma linha colada no eixo não
  // explicaria nada a quem olha.
  await expect.soft(surface(page)).toHaveCount(0);
  await expect.soft(chartFailed(page)).toHaveCount(0);
  await expect.soft(retryButton(page)).toHaveCount(0);
  // A seção continua dizendo de que mês ela fala.
  await expect.soft(chartTitle(page)).toBeVisible();
  await expect.soft(page.getByText(CHART_SUBTITLE, { exact: true })).toBeVisible();
  // O resto do painel não depende do gráfico.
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

  await expect(surface(page)).toBeVisible();
  expect.soft(calls.at(-1)?.get("period")).toBe("2026-08");
  expect.soft(calls.at(-1)?.get("professional_id")).toBeNull();

  await professionalFilter(page).click();
  await page
    .getByRole("option", { name: PROFESSIONAL_WITHOUT_COMMISSIONS.name, exact: true })
    .click();

  // Profissional que não faturou no mês: o vazio precisa dizer que a ausência é
  // dele, não da clínica inteira.
  await expect(emptyTitle(page)).toBeVisible();
  await expect
    .soft(page.getByText("Este profissional não faturou em agosto de 2026.", { exact: true }))
    .toBeVisible();
  await expect
    .soft(page.getByText("Nenhum atendimento gerou faturamento em agosto de 2026."))
    .toHaveCount(0);
  expect.soft(calls.at(-1)?.get("professional_id")).toBe(PROFESSIONAL_WITHOUT_COMMISSIONS.id);

  await professionalFilter(page).click();
  await page.getByRole("option", { name: FIRST.name, exact: true }).click();

  await expect(surface(page)).toBeVisible();
  await expect.soft(emptyTitle(page)).toHaveCount(0);
  expect.soft(calls.at(-1)?.get("professional_id")).toBe(FIRST.id);

  // A série passa a ser a do profissional: o dia que só a clínica faturou vale
  // zero para ele.
  await hoverDay(page, 7);
  await expect(tooltip(page)).toContainText("R$ 2.000,00");
  await hoverDay(page, 5);
  await expect(tooltip(page)).toContainText("05 de agosto");
  await expect.soft(tooltip(page)).toContainText("R$ 0,00");
});

test("falha na carga do gráfico avisa só ali, e tentar novamente refaz a busca do mesmo período", async ({
  page,
  context,
}) => {
  const calls = trackRequests(page);
  let remainingFailures = 2;
  await page.route(isRevenueDaily, (route) => {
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
  // O erro é do bloco: o aviso e a ação moram dentro da própria seção.
  await expect.soft(chart(page).getByRole("button", { name: "Tentar novamente" })).toBeVisible();
  await expect.soft(surface(page)).toHaveCount(0);

  // O resto do painel fica de pé: os cinco números do resumo, o estado do
  // período com o fechamento à mão, e as linhas do extrato.
  const kpis: [string, string][] = [
    ["Faturamento bruto", CLINIC_GROSS],
    ["Comissões do período", "R$ 575,00"],
    ["Comissões pagas", "R$ 0,00"],
    ["Comissões em aberto", "R$ 575,00"],
    ["Resultado líquido", "R$ 3.625,00"],
  ];
  for (const [label, value] of kpis) {
    await expect.soft(statCard(page, label), label).toContainText(value);
  }
  await expect.soft(statCard(page, "Estado do período")).toBeVisible();
  await expect
    .soft(page.getByRole("main").getByRole("button", { name: "Fechar período", exact: true }))
    .toBeVisible();
  await expect(commissionRows(page)).toHaveCount(COMMISSION_PAGE_SIZE);

  await retryButton(page).click();

  await expect(surface(page)).toBeVisible();
  await expect.soft(chartFailed(page)).toHaveCount(0);
  // A nova tentativa é do período que está na tela, e não do mês corrente por
  // acaso: o período consultado sobrevive à falha.
  expect(calls.map((params) => params.get("period"))).toEqual(["2026-08", "2026-08", "2026-08"]);
});

test("sem permissão de relatório o gráfico não chega à tela, e não insiste", async ({
  page,
  context,
}) => {
  const calls = trackRequests(page);
  await page.clock.install({ time: NOW });
  await seedAuth(context, { role: "admin", fault: "revenue-daily-forbidden" });

  await page.goto(FINANCIAL_URL);

  await expect(commissionRows(page)).toHaveCount(COMMISSION_PAGE_SIZE);
  await expect.poll(() => calls.length).toBe(1);
  // Permissão negada o painel já anuncia uma vez: repetir aqui daria dois
  // diagnósticos para a mesma causa, e um retry que nunca vai passar.
  await expect(chartTitle(page)).toHaveCount(0);
  await expect.soft(page.getByText(CHART_SUBTITLE)).toHaveCount(0);
  await expect.soft(chartFailed(page)).toHaveCount(0);
  await expect.soft(retryButton(page)).toHaveCount(0);
  await expect.soft(emptyTitle(page)).toHaveCount(0);
  await expect.soft(statCard(page, "Faturamento bruto")).toContainText(CLINIC_GROSS);

  await flushPendingRetries(page);
  expect.soft(calls).toHaveLength(1);
});

test("série ilegível recusa o gráfico sem oferecer nova tentativa", async ({ page, context }) => {
  let broken: Record<string, unknown> = {};
  await page.route(isRevenueDaily, async (route) => {
    const period = new URL(route.request().url()).searchParams.get("period") ?? "";
    const series = revenueDailyFor(period) as Record<string, unknown>[];
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ data: [{ ...series[2], ...broken }, ...series.slice(3)] }),
    });
  });

  await seedAuth(context, { role: "admin" });
  await page.clock.setFixedTime(NOW);

  // O backend pode datar o ponto fora do formato, ou mandar como faturamento
  // algo que não é número: em nenhum dos dois a tela tem como desenhar a série.
  const unreadable: Record<string, unknown>[] = [
    { date: "2026-8-3" },
    { date: "2026-08-32" },
    { date: "03/08/2026" },
    { revenue: "" },
    { revenue: null },
    { revenue: "cento e cinquenta" },
  ];

  for (const payload of unreadable) {
    broken = payload;
    await page.goto(FINANCIAL_URL);

    const label = JSON.stringify(payload);
    await expect.soft(chartFailed(page), label).toBeVisible();
    // Dado que não deu para ler não volta a dar por insistência.
    await expect.soft(retryButton(page), label).toHaveCount(0);
    // O aviso tem de dizer em que leitura o dado falhou — o extrato é outro
    // bloco, e outra rota.
    await expect.soft(chart(page).getByText(/no faturamento por dia\./), label).toBeVisible();
    await expect.soft(page.getByText(/no extrato de comissões/), label).toHaveCount(0);
    // Zero inventado seria indistinguível de um dia parado de verdade.
    await expect.soft(surface(page), label).toHaveCount(0);
    await expect.soft(emptyTitle(page), label).toHaveCount(0);
    await expect.soft(statCard(page, "Faturamento bruto"), label).toContainText(CLINIC_GROSS);
  }
});

test("no mês corrente a linha para em hoje, e o mês encerrado é desenhado inteiro", async ({
  page,
  context,
}) => {
  await openPanel(page, context);

  await expect(surface(page)).toBeVisible();

  // Hoje é dia 18: a linha vai até aqui. Desenhar o resto do mês afirmaria queda
  // a zero amanhã, num dia que ainda não aconteceu.
  const august = await drawnPoints(page);
  expect.soft(august, "pontos desenhados até hoje").toHaveLength(18);
  // O eixo, porém, mantém agosto inteiro: encurtá-lo em hoje diria que o mês
  // acabou no dia 18.
  const augustAxis = await axisDays(page);
  expect.soft(augustAxis.at(0)).toBe("01");
  expect.soft(augustAxis.at(-1)).toBe(String(daysInPeriod("2026-08")));

  await hoverDay(page, 18);
  await expect(tooltip(page)).toContainText("18 de agosto");
  await expect.soft(tooltip(page)).toContainText("R$ 480,00");

  // Dia futuro não tem valor a mostrar: um tooltip oco insinuaria faturamento
  // já apurado para depois de hoje.
  await hoverDay(page, 25);
  await expect(tooltip(page)).toHaveText("");

  // Mês encerrado não tem dia futuro: o corte de hoje não pode virar corte
  // universal e comer o fim de todo mês consultado.
  await selectMonth(page, "julho");
  await expect(async () => {
    expect(await drawnPoints(page)).toHaveLength(daysInPeriod("2026-07"));
  }).toPass();
  expect.soft((await axisDays(page)).at(-1)).toBe("31");

  await hoverDay(page, 31);
  await expect(tooltip(page)).toContainText("31 de julho");
});

test("o faturamento por dia é da gestão, e sobrevive à clínica sem comissão", async ({
  page,
  context,
}) => {
  const calls = trackRequests(page);
  await openPanel(page, context, { fault: "clinic-without-commission" });

  // Desligar a comissão não desliga o dinheiro que entrou.
  await expect(chartTitle(page)).toBeVisible();
  await expect(surface(page)).toBeVisible();
  await expect.soft(statCard(page, "Faturamento bruto")).toContainText(CLINIC_GROSS);
  await expect.soft(page.getByText("Comissões do período", { exact: true })).toHaveCount(0);

  await switchAuth(context, { role: "professional", fault: "clinic-without-commission" });
  await page.goto(FINANCIAL_URL);

  await expect(monthSelect(page)).toBeVisible();
  // O consolidado da clínica é da gestão, e o faturamento do mês é consolidado.
  await expect(chartTitle(page)).toHaveCount(0);
  await expect.soft(surface(page)).toHaveCount(0);
  expect.soft(calls.filter((params) => params.get("period") === "2026-08")).toHaveLength(1);
});

test("excesso de requisições no gráfico anuncia quanto esperar, no lugar do aviso genérico", async ({
  page,
  context,
}) => {
  await page.route(isRevenueDaily, (route) =>
    route.fulfill({
      status: 429,
      contentType: "application/json",
      headers: { "Retry-After": "45" },
      body: JSON.stringify(apiError("TOO_MANY_REQUESTS", "Muitas requisições.")),
    }),
  );

  await openPanel(page, context);

  await expect(chartFailed(page)).toBeVisible();
  await expect
    .soft(
      chart(page).getByText(
        "Muitas requisições em pouco tempo. Aguarde 45 segundos antes de tentar de novo.",
      ),
    )
    .toBeVisible();
  await expect
    .soft(chart(page).getByText("O restante do painel continua disponível."))
    .toHaveCount(0);
  await expect.soft(chart(page).getByRole("button", { name: "Tentar novamente" })).toBeVisible();
  await expect.soft(statCard(page, "Faturamento bruto")).toContainText(CLINIC_GROSS);
});
