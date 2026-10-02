import { readFile } from "node:fs/promises";
import { expect, test, type Download, type Locator, type Page, type Route } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import {
  COMMISSION_PROFESSIONALS,
  FINANCIAL_EXPORT_ATTENDANCE_COLUMNS,
  FINANCIAL_EXPORT_COMMISSION_COLUMNS,
  OTHER_PROFESSIONAL,
  PRIOR_PERIOD,
} from "./stub/fixtures";

const FINANCIAL_URL = "/financial";
const EXPORT_PATH = "/api/proxy/api/v1/financial/export";
const STATEMENT_PATH = "/api/proxy/api/v1/commissions/export";
const PROFESSIONALS_PATH = "/api/proxy/api/v1/professionals";

const NOW = new Date("2026-08-11T10:00:00.000-03:00");
const PERIOD = "2026-08";
const PDF_FILE = `relatorio-financeiro-${PERIOD}.pdf`;
const CSV_FILE = `relatorio-financeiro-${PERIOD}.csv`;

const FIRST = COMMISSION_PROFESSIONALS[0];

const csvButton = (page: Page): Locator =>
  page.getByRole("main").getByRole("button", { name: "Exportar CSV", exact: true });

const pdfButton = (page: Page): Locator =>
  page.getByRole("main").getByRole("button", { name: "Exportar relatório em PDF", exact: true });

const pendingButton = (page: Page): Locator =>
  page.getByRole("main").getByRole("button", { name: /Exportando/ });

const professionalFilter = (page: Page): Locator =>
  page.getByRole("combobox", { name: "Filtrar por profissional" });

function trackPaths(page: Page, path: string): URLSearchParams[] {
  const calls: URLSearchParams[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname === path) calls.push(url.searchParams);
  });
  return calls;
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

async function servePdf(page: Page, handler: (route: Route) => Promise<void> | void): Promise<void> {
  await page.route(
    (url) => url.pathname === EXPORT_PATH && url.searchParams.get("format") === "pdf",
    handler,
  );
}

async function openPanel(
  page: Page,
  context: Parameters<typeof seedAuth>[0],
  options: Parameters<typeof seedAuth>[1] = {},
): Promise<void> {
  await serveProfessionals(page);
  await seedAuth(context, { role: "admin", fault: "clinic-without-commission", ...options });
  await page.clock.setFixedTime(NOW);
  await page.goto(FINANCIAL_URL);
  await expect(csvButton(page), "tela hidratada").toBeEnabled();
}

async function downloadFrom(button: Locator): Promise<Download> {
  const [file] = await Promise.all([button.page().waitForEvent("download"), button.click()]);
  return file;
}

async function bytesOf(download: Download): Promise<Buffer> {
  const file = await download.path();
  expect(file, "arquivo salvo pelo navegador").not.toBeNull();
  return readFile(file as string);
}

for (const role of ["admin", "owner"] as const) {
  test(`a gestão (${role}) da clínica sem comissão baixa o relatório em PDF do período aberto`, async ({
    page,
    context,
  }) => {
    const exports = trackPaths(page, EXPORT_PATH);
    const statements = trackPaths(page, STATEMENT_PATH);
    await openPanel(page, context, { role });

    await expect(pdfButton(page)).toBeEnabled();
    const file = await downloadFrom(pdfButton(page));

    expect(file.suggestedFilename()).toBe(PDF_FILE);
    expect((await bytesOf(file)).subarray(0, 5).toString("latin1")).toBe("%PDF-");
    expect(exports).toHaveLength(1);
    expect.soft(exports[0].get("format")).toBe("pdf");
    expect.soft(exports[0].get("period")).toBe(PERIOD);
    expect.soft(exports[0].has("professional_id"), "professional_id sem filtro na tela").toBe(false);
    expect.soft(statements, "extratos de comissão pedidos").toEqual([]);
  });
}

test("com profissional no filtro, PDF e CSV saem do mesmo recorte e só o PDF leva o formato", async ({
  page,
  context,
}) => {
  const exports = trackPaths(page, EXPORT_PATH);
  await openPanel(page, context);

  await professionalFilter(page).click();
  await page.getByRole("option", { name: FIRST.name, exact: true }).click();
  await expect(page.getByRole("heading", { name: `Resumo de ${FIRST.name}` })).toBeVisible();

  const pdf = await downloadFrom(pdfButton(page));
  const csv = await downloadFrom(csvButton(page));

  expect(pdf.suggestedFilename()).toBe(PDF_FILE);
  expect(csv.suggestedFilename()).toBe(CSV_FILE);
  const [pdfCall, csvCall] = exports;
  expect(exports).toHaveLength(2);
  expect.soft(pdfCall.get("format")).toBe("pdf");
  expect.soft(pdfCall.get("professional_id")).toBe(FIRST.id);
  expect.soft(pdfCall.get("period")).toBe(PERIOD);
  expect.soft(csvCall.has("format"), "format na exportação em CSV").toBe(false);
  expect.soft(csvCall.get("professional_id")).toBe(FIRST.id);
  expect.soft(csvCall.get("period")).toBe(PERIOD);

  const content = (await bytesOf(csv)).toString("utf8");
  expect.soft(content).toContain(FINANCIAL_EXPORT_ATTENDANCE_COLUMNS);
  expect.soft(content).not.toContain("Comissões do período");
  expect.soft(content).not.toContain(OTHER_PROFESSIONAL);
});

test("PDF com cabeçalho sem filename cai no nome do relatório com o período e a extensão pdf", async ({
  page,
  context,
}) => {
  await servePdf(page, (route) =>
    route.fulfill({
      status: 200,
      headers: { "Content-Type": "application/pdf", "Content-Disposition": "attachment" },
      body: "%PDF-1.4\n%%EOF\n",
    }),
  );
  await openPanel(page, context);

  const file = await downloadFrom(pdfButton(page));

  expect(file.suggestedFilename()).toBe(PDF_FILE);
});

test("na clínica com comissão a gestão exporta só o CSV, sem o relatório em PDF", async ({
  page,
  context,
}) => {
  await serveProfessionals(page);
  await seedAuth(context, { role: "admin" });
  await page.clock.setFixedTime(NOW);
  await page.goto(FINANCIAL_URL);

  await expect(csvButton(page)).toBeEnabled();
  await expect(page.getByRole("button", { name: /relatório em PDF/ })).toHaveCount(0);
});

test("no mês com comissão gravada, o CSV da clínica sem comissão sai no formato com comissão", async ({
  page,
  context,
}) => {
  const exports = trackPaths(page, EXPORT_PATH);
  await openPanel(page, context);

  await page.getByRole("button", { name: "Mês anterior" }).click();
  await expect(page.getByRole("combobox", { name: "Mês" })).toHaveText("julho");

  const csv = await downloadFrom(csvButton(page));

  expect(csv.suggestedFilename()).toBe(`relatorio-financeiro-${PRIOR_PERIOD}.csv`);
  expect.soft(exports.at(-1)?.get("period")).toBe(PRIOR_PERIOD);
  const content = (await bytesOf(csv)).toString("utf8");
  expect.soft(content).toContain("Comissões do período;60,00");
  expect.soft(content).toContain("Resultado líquido;3940,00");
  expect.soft(content).toContain(FINANCIAL_EXPORT_COMMISSION_COLUMNS);
  expect.soft(content).not.toContain("Atendimentos do período");
});

test("PDF ainda exportando não trava a exportação em CSV", async ({ page, context }) => {
  let release = (): void => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await servePdf(page, async (route) => {
    await held;
    await route.continue();
  });
  await openPanel(page, context);

  await pdfButton(page).click();
  await expect(pendingButton(page)).toBeDisabled();
  await expect.soft(pdfButton(page)).toHaveCount(0);

  await expect(csvButton(page)).toBeEnabled();
  const csv = await downloadFrom(csvButton(page));
  expect(csv.suggestedFilename()).toBe(CSV_FILE);

  const pdf = await Promise.all([page.waitForEvent("download"), release()]).then(([file]) => file);
  expect(pdf.suggestedFilename()).toBe(PDF_FILE);
  await expect(pdfButton(page)).toBeEnabled();
});
