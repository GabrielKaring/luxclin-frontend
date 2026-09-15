import { readFile } from "node:fs/promises";
import { expect, test, type Download, type Locator, type Page, type Route } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { apiError } from "./fixtures/proxy-mock";
import {
  COMMISSION_PROFESSIONALS,
  FINANCIAL_EXPORT_COMMISSION_COLUMNS,
  FINANCIAL_EXPORT_TITLE,
  OTHER_PROFESSIONAL,
  PRIOR_PERIOD,
} from "./stub/fixtures";
import { moneyRows } from "./fixtures/table";

const FINANCIAL_URL = "/financial";
const EXPORT_PATH = "/api/proxy/api/v1/financial/export";
const PROFESSIONALS_PATH = "/api/proxy/api/v1/professionals";

const NOW = new Date("2026-08-11T10:00:00.000-03:00");
const PERIOD = "2026-08";

const FIRST = COMMISSION_PROFESSIONALS[0];

const PERMISSION_MESSAGE = /não tem permissão para exportar/i;
const GENERIC_MESSAGE = /não foi possível exportar o relatório/i;

const exportButton = (page: Page): Locator =>
  page.getByRole("main").getByRole("button", { name: /Exportar CSV|Exportando/ });

const professionalFilter = (page: Page): Locator =>
  page.getByRole("combobox", { name: "Filtrar por profissional" });

const toast = (page: Page): Locator => page.locator("[data-sonner-toast]").first();

/** Query string de cada exportação pedida pelo browser, na ordem em que saiu. */
function trackExports(page: Page): URLSearchParams[] {
  const calls: URLSearchParams[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname === EXPORT_PATH) calls.push(url.searchParams);
  });
  return calls;
}

/** Arquivos que o navegador recebeu — um erro não pode deixar nada aqui. */
function trackDownloads(page: Page): Download[] {
  const files: Download[] = [];
  page.on("download", (download) => files.push(download));
  return files;
}

async function serveExport(
  page: Page,
  handler: (route: Route) => Promise<void> | void,
): Promise<void> {
  await page.route((url) => url.pathname === EXPORT_PATH, handler);
}

async function serveProfessionals(page: Page): Promise<void> {
  await page.route(
    (url) => url.pathname === PROFESSIONALS_PATH,
    (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: COMMISSION_PROFESSIONALS }),
      }),
  );
}

async function loadPanel(
  page: Page,
  context: Parameters<typeof seedAuth>[0],
  options: Parameters<typeof seedAuth>[1] = {},
): Promise<void> {
  await seedAuth(context, { role: "admin", ...options });
  await page.clock.setFixedTime(NOW);
  await page.goto(FINANCIAL_URL);
}

async function openPanel(
  page: Page,
  context: Parameters<typeof seedAuth>[0],
  options: Parameters<typeof seedAuth>[1] = {},
): Promise<void> {
  await loadPanel(page, context, options);
  await expect(
    exportButton(page),
    "tela hidratada: o botão sai do disabled do hydration gate",
  ).toBeEnabled();
}

async function bytesOf(download: Download): Promise<Buffer> {
  const file = await download.path();
  expect(file, "arquivo salvo pelo navegador").not.toBeNull();
  return readFile(file as string);
}

// ─── Quem enxerga a ação ────────────────────────────────────────────────────

for (const role of ["admin", "owner"] as const) {
  test(`a gestão (${role}) tem a ação de exportar no painel financeiro`, async ({
    page,
    context,
  }) => {
    await serveProfessionals(page);
    await loadPanel(page, context, { role });

    await expect(
      page.getByRole("main").getByRole("button", { name: "Exportar CSV", exact: true }),
    ).toBeEnabled();
  });
}

test("o profissional não tem a ação de exportar o relatório da clínica", async ({
  page,
  context,
}) => {
  const calls = trackExports(page);
  await loadPanel(page, context, { role: "professional" });

  await expect(moneyRows(page).first(), "painel do profissional carregado").toBeVisible();
  // Os filtros do painel renderizaram: o que falta ali é só a exportação.
  await expect(page.getByRole("combobox", { name: "Mês" })).toBeVisible();
  await expect(exportButton(page)).toHaveCount(0);
  await expect.soft(page.getByRole("button", { name: /Exportar/i })).toHaveCount(0);
  // Sem a ação em tela, o relatório também não pode ser pedido por baixo dela.
  expect(calls, "exportações pedidas pela tela do profissional").toEqual([]);
});

// ─── Período e recorte que a exportação carrega ──────────────────────────────

test("exporta o período aberto no seletor, sem recorte de profissional", async ({
  page,
  context,
}) => {
  const calls = trackExports(page);
  await serveProfessionals(page);
  await openPanel(page, context);

  const download = await Promise.all([
    page.waitForEvent("download"),
    exportButton(page).click(),
  ]).then(([file]) => file);

  expect(download.suggestedFilename()).toBe(`relatorio-financeiro-${PERIOD}.csv`);
  expect(calls).toHaveLength(1);
  expect.soft(calls[0].get("period")).toBe(PERIOD);
  // `professional_id=` vazio na query é recusado pelo backend como uuid inválido.
  expect.soft(calls[0].has("professional_id"), "professional_id sem filtro na tela").toBe(false);
});

test("trocar o mês no seletor exporta o novo período, não o de antes", async ({ page, context }) => {
  const calls = trackExports(page);
  await serveProfessionals(page);
  await openPanel(page, context);

  await Promise.all([page.waitForEvent("download"), exportButton(page).click()]);

  await page.getByRole("button", { name: "Mês anterior" }).click();
  await expect(page.getByRole("combobox", { name: "Mês" })).toHaveText("julho");

  const download = await Promise.all([
    page.waitForEvent("download"),
    exportButton(page).click(),
  ]).then(([file]) => file);

  expect(calls.map((params) => params.get("period"))).toEqual([PERIOD, PRIOR_PERIOD]);
  expect(download.suggestedFilename()).toBe(`relatorio-financeiro-${PRIOR_PERIOD}.csv`);
});

test("com o filtro de profissional ativo, exporta apenas os atendimentos dele", async ({
  page,
  context,
}) => {
  const calls = trackExports(page);
  await serveProfessionals(page);
  await openPanel(page, context);

  await professionalFilter(page).click();
  await page.getByRole("option", { name: FIRST.name, exact: true }).click();
  await expect(page.getByRole("heading", { name: `Resumo de ${FIRST.name}` })).toBeVisible();

  const download = await Promise.all([
    page.waitForEvent("download"),
    exportButton(page).click(),
  ]).then(([file]) => file);

  expect(calls.at(-1)?.get("professional_id")).toBe(FIRST.id);
  expect.soft(calls.at(-1)?.get("period")).toBe(PERIOD);

  // O recorte não é decorativo: o arquivo entregue não traz outro profissional.
  const content = (await bytesOf(download)).toString("utf8");
  expect.soft(content).toContain(FIRST.name);
  expect.soft(content).not.toContain(OTHER_PROFESSIONAL);
});

test("limpar o filtro volta a exportar a clínica inteira", async ({ page, context }) => {
  const calls = trackExports(page);
  await serveProfessionals(page);
  await openPanel(page, context);

  await professionalFilter(page).click();
  await page.getByRole("option", { name: FIRST.name, exact: true }).click();
  await expect(page.getByRole("heading", { name: `Resumo de ${FIRST.name}` })).toBeVisible();
  await Promise.all([page.waitForEvent("download"), exportButton(page).click()]);

  await professionalFilter(page).click();
  await page.getByRole("option", { name: "Todos os profissionais", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Resumo da clínica" })).toBeVisible();

  const download = await Promise.all([
    page.waitForEvent("download"),
    exportButton(page).click(),
  ]).then(([file]) => file);

  // O recorte de antes não pode sobreviver ao filtro limpo: o gestor pediria o
  // relatório da clínica e receberia o de um profissional.
  expect(calls.at(-1)?.has("professional_id"), "professional_id na exportação sem filtro").toBe(
    false,
  );
  const content = (await bytesOf(download)).toString("utf8");
  expect.soft(content, "profissional que não estava mais filtrado").toContain(OTHER_PROFESSIONAL);
});

// ─── O arquivo que chega ao disco ───────────────────────────────────────────

test("o arquivo salvo mantém o BOM UTF-8 e os acentos do relatório", async ({ page, context }) => {
  await serveProfessionals(page);
  await openPanel(page, context);

  const download = await Promise.all([
    page.waitForEvent("download"),
    exportButton(page).click(),
  ]).then(([file]) => file);

  const bytes = await bytesOf(download);

  // Os três primeiros bytes são o que faz o Excel abrir o arquivo em UTF-8.
  expect(bytes.subarray(0, 3).toString("hex"), "BOM UTF-8 no início do arquivo").toBe("efbbbf");
  const content = bytes.toString("utf8").replace(/^\uFEFF/, "");
  const lines = content.split("\r\n");
  // O documento abre pelo título e diz de que competência é antes de tabelar.
  expect.soft(lines[0]).toBe(FINANCIAL_EXPORT_TITLE);
  expect.soft(lines[1]).toBe("Competência;08/2026");
  expect.soft(lines).toContain(FINANCIAL_EXPORT_COMMISSION_COLUMNS);
  // Acento preservado byte a byte: reinterpretar o encoding no caminho do blob
  // entregaria "ComissÃ£o" na planilha.
  expect.soft(content).toContain("Comissões do período");
  expect.soft(content).not.toContain("Ã");
});

test("nome do arquivo entre aspas no cabeçalho chega ao disco sem as aspas", async ({
  page,
  context,
}) => {
  await serveProfessionals(page);
  await serveExport(page, (route) =>
    route.fulfill({
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="relatorio-financeiro-${PERIOD}.csv"`,
      },
      body: `\uFEFF${FINANCIAL_EXPORT_TITLE}\r\n`,
    }),
  );
  await openPanel(page, context);

  const download = await Promise.all([
    page.waitForEvent("download"),
    exportButton(page).click(),
  ]).then(([file]) => file);

  expect(download.suggestedFilename()).toBe(`relatorio-financeiro-${PERIOD}.csv`);
});

test("cabeçalho sem filename cai no nome com o período exportado", async ({ page, context }) => {
  await serveProfessionals(page);
  await serveExport(page, (route) =>
    route.fulfill({
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": "attachment",
      },
      body: `\uFEFF${FINANCIAL_EXPORT_TITLE}\r\n`,
    }),
  );
  await openPanel(page, context);

  const download = await Promise.all([
    page.waitForEvent("download"),
    exportButton(page).click(),
  ]).then(([file]) => file);

  // Sem nome no cabeçalho o arquivo ainda tem de dizer de que período é.
  expect(download.suggestedFilename()).toBe(`relatorio-financeiro-${PERIOD}.csv`);
});

// ─── Falhas ────────────────────────────────────────────────────────────────

test("recusa por permissão avisa em tela e não entrega arquivo nenhum", async ({
  page,
  context,
}) => {
  const files = trackDownloads(page);
  await serveProfessionals(page);
  await serveExport(page, (route) =>
    route.fulfill({
      status: 403,
      contentType: "application/json",
      body: JSON.stringify(apiError("FORBIDDEN", "Acesso negado.")),
    }),
  );
  await openPanel(page, context);

  await exportButton(page).click();

  await expect(toast(page)).toContainText(PERMISSION_MESSAGE);
  // Um arquivo salvo aqui seria o corpo do erro com cara de relatório.
  expect(files, "arquivos entregues ao navegador").toEqual([]);
  // A recusa não pode deixar a ação travada: o gestor tenta de novo depois.
  await expect(page.getByRole("main").getByRole("button", { name: "Exportar CSV" })).toBeEnabled();
});

test("exportação barrada por excesso de pedidos diz quanto esperar, com o tempo do servidor", async ({
  page,
  context,
}) => {
  const files = trackDownloads(page);
  await serveProfessionals(page);
  await serveExport(page, (route) =>
    route.fulfill({
      status: 429,
      contentType: "application/json",
      headers: { "Retry-After": "90" },
      body: JSON.stringify(apiError("TOO_MANY_REQUESTS", "Muitas tentativas.")),
    }),
  );
  await openPanel(page, context);

  await exportButton(page).click();

  await expect(toast(page)).toContainText(
    "Muitas requisições em pouco tempo. Aguarde 1 minuto e 30 segundos antes de tentar de novo.",
  );
  await expect
    .soft(toast(page), "espera do servidor virou aviso genérico")
    .not.toContainText(GENERIC_MESSAGE);
  expect(files, "arquivos entregues ao navegador").toEqual([]);
  await expect(page.getByRole("main").getByRole("button", { name: "Exportar CSV" })).toBeEnabled();
});

test("erro de validação mostra a mensagem do campo recusado pelo backend", async ({
  page,
  context,
}) => {
  const files = trackDownloads(page);
  await serveProfessionals(page);
  await serveExport(page, (route) =>
    route.fulfill({
      status: 422,
      contentType: "application/json",
      body: JSON.stringify(
        apiError("VALIDATION_ERROR", "Os dados fornecidos são inválidos.", {
          period: ["O período deve estar no formato YYYY-MM (ex.: 2026-05)."],
        }),
      ),
    }),
  );
  await openPanel(page, context);

  await exportButton(page).click();

  await expect(toast(page)).toContainText("O período deve estar no formato YYYY-MM (ex.: 2026-05).");
  expect(files, "arquivos entregues ao navegador").toEqual([]);
  await expect(page.getByRole("main").getByRole("button", { name: "Exportar CSV" })).toBeEnabled();
});

test("falha com corpo ilegível avisa em português em vez de vazar a resposta crua", async ({
  page,
  context,
}) => {
  const files = trackDownloads(page);
  await serveProfessionals(page);
  await serveExport(page, (route) =>
    route.fulfill({
      status: 502,
      contentType: "text/html",
      body: "<html><body><h1>502 Bad Gateway</h1></body></html>",
    }),
  );
  await openPanel(page, context);

  await exportButton(page).click();

  await expect(toast(page)).toContainText(GENERIC_MESSAGE);
  await expect.soft(toast(page)).not.toContainText(/Bad Gateway|html/i);
  expect(files, "arquivos entregues ao navegador").toEqual([]);
  await expect(page.getByRole("main").getByRole("button", { name: "Exportar CSV" })).toBeEnabled();
});

test("enquanto o relatório não vem, a ação fica travada e diz que está exportando", async ({
  page,
  context,
}) => {
  await serveProfessionals(page);

  let release = (): void => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await serveExport(page, async (route) => {
    await held;
    await route.continue();
  });
  await openPanel(page, context);

  await exportButton(page).click();

  // Sem travar, um segundo clique dispara outra exportação do mesmo período.
  await expect(exportButton(page)).toBeDisabled();
  await expect(exportButton(page)).toHaveText(/Exportando/);
  await expect.soft(exportButton(page)).not.toHaveText(/Exportar CSV/);

  const download = await Promise.all([page.waitForEvent("download"), release()]).then(
    ([file]) => file,
  );

  expect(download.suggestedFilename()).toBe(`relatorio-financeiro-${PERIOD}.csv`);
  await expect(exportButton(page)).toBeEnabled();
  await expect(exportButton(page)).toHaveText(/Exportar CSV/);
});
