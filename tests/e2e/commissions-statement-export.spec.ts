import { expect, test, type Download, type Locator, type Page, type Route } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { apiError } from "./fixtures/proxy-mock";
import { COMMISSION_PROFESSIONALS, PRIOR_PERIOD } from "./stub/fixtures";
import { moneyRows } from "./fixtures/table";

const FINANCIAL_URL = "/financial";
const STATEMENT_PATH = "/api/proxy/api/v1/commissions/export";
const PROFESSIONALS_PATH = "/api/proxy/api/v1/professionals";

const NOW = new Date("2026-08-11T10:00:00.000-03:00");
const PERIOD = "2026-08";

const OWN_STATEMENT = `extrato-comissoes-profissional-e2e-${PERIOD}.pdf`;
const OTHER = COMMISSION_PROFESSIONALS[1];
const OTHER_STATEMENT = `extrato-comissoes-dra-helena-prado-${PERIOD}.pdf`;

const statementButton = (page: Page): Locator =>
  page.getByRole("main").getByRole("button", { name: /Exportar extrato em PDF|Exportando/ });

const exportButtons = (page: Page): Locator =>
  page.getByRole("main").getByRole("button", { name: /^Exportar/ });

const monthSelect = (page: Page): Locator => page.getByRole("combobox", { name: "Mês" });

const PRIOR_STATEMENT = `extrato-comissoes-profissional-e2e-${PRIOR_PERIOD}.pdf`;

const professionalFilter = (page: Page): Locator =>
  page.getByRole("combobox", { name: "Filtrar por profissional" });

const toast = (page: Page): Locator => page.locator("[data-sonner-toast]").first();

function trackStatements(page: Page): URLSearchParams[] {
  const calls: URLSearchParams[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname === STATEMENT_PATH) calls.push(url.searchParams);
  });
  return calls;
}

function trackDownloads(page: Page): Download[] {
  const files: Download[] = [];
  page.on("download", (download) => files.push(download));
  return files;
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
  await seedAuth(context, { role: "professional", ...options });
  await page.clock.setFixedTime(NOW);
  await page.goto(FINANCIAL_URL);
}

async function download(page: Page): Promise<Download> {
  await expect(statementButton(page)).toBeEnabled();
  const [file] = await Promise.all([page.waitForEvent("download"), statementButton(page).click()]);
  return file;
}

test.describe("profissional", () => {
  test("baixa o próprio extrato do mês aberto, sem recorte de profissional na chamada", async ({
    page,
    context,
  }) => {
    const calls = trackStatements(page);
    await loadPanel(page, context);

    const file = await download(page);

    expect(file.suggestedFilename()).toBe(OWN_STATEMENT);
    expect(calls).toHaveLength(1);
    expect.soft(calls[0].get("period")).toBe(PERIOD);
    expect.soft(calls[0].has("professional_id"), "professional_id na chamada do profissional").toBe(
      false,
    );
  });

  test("extrato com cabeçalho sem filename cai no nome do extrato com o período e a extensão pdf", async ({
    page,
    context,
  }) => {
    await page.route(
      (url) => url.pathname === STATEMENT_PATH,
      (route) =>
        route.fulfill({
          status: 200,
          headers: { "Content-Type": "application/pdf", "Content-Disposition": "attachment" },
          body: "%PDF-1.4\n%%EOF\n",
        }),
    );
    await loadPanel(page, context);

    const file = await download(page);

    expect(file.suggestedFilename()).toBe(`extrato-comissoes-${PERIOD}.pdf`);
  });

  test("trocar o mês exporta o extrato do novo período", async ({ page, context }) => {
    const calls = trackStatements(page);
    await loadPanel(page, context);
    await download(page);

    await page.getByRole("button", { name: "Mês anterior" }).click();
    await expect(monthSelect(page)).toHaveText("julho");
    const file = await download(page);

    expect(calls.map((params) => params.get("period"))).toEqual([PERIOD, PRIOR_PERIOD]);
    expect(file.suggestedFilename()).toBe(PRIOR_STATEMENT);
  });

  test("mês sem comissão trava o botão com o motivo associado e não pede o extrato", async ({
    page,
    context,
  }) => {
    const calls = trackStatements(page);
    await loadPanel(page, context, { fault: "commissions-empty" });

    const reason = "Não há comissão em agosto de 2026 para exportar.";
    await expect(page.getByText(reason, { exact: true })).toBeVisible();
    await expect(statementButton(page)).toBeDisabled();
    await expect(statementButton(page)).toHaveAccessibleDescription(reason);

    await statementButton(page).click({ force: true });
    await expect(page.getByRole("combobox", { name: "Mês" })).toBeVisible();
    expect(calls, "extratos pedidos com o mês vazio").toEqual([]);
  });

  test("não oferece o extrato em PDF sem acesso ao módulo financeiro", async ({ page, context }) => {
    await loadPanel(page, context, { fault: "commissions-forbidden" });

    await expect(
      page
        .getByRole("main")
        .getByRole("heading", { name: "Você não tem acesso ao módulo financeiro", exact: true }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: /extrato em PDF/ })).toHaveCount(0);
  });
});

test.describe("clínica que não trabalha com comissão", () => {
  test("o profissional não tem o extrato no mês sem comissão gravada e baixa o do mês que tem", async ({
    page,
    context,
  }) => {
    const calls = trackStatements(page);
    await loadPanel(page, context, { fault: "clinic-without-commission" });

    await expect(
      page.getByRole("heading", { name: "Esta clínica não trabalha com comissão" }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: /extrato em PDF/ })).toHaveCount(0);

    await page.getByRole("button", { name: "Mês anterior" }).click();
    await expect(monthSelect(page)).toHaveText("julho");
    const file = await download(page);

    expect(file.suggestedFilename()).toBe(PRIOR_STATEMENT);
    expect(calls).toHaveLength(1);
    expect.soft(calls[0].get("period")).toBe(PRIOR_PERIOD);
    expect.soft(calls[0].has("professional_id"), "professional_id na chamada do profissional").toBe(
      false,
    );
  });

  test("a gestão com profissional no filtro tem os três botões no mês com comissão gravada e só o extrato some no mês sem", async ({
    page,
    context,
  }) => {
    const calls = trackStatements(page);
    const owner = COMMISSION_PROFESSIONALS[0];
    await serveProfessionals(page);
    await loadPanel(page, context, { role: "admin", fault: "clinic-without-commission" });

    await professionalFilter(page).click();
    await page.getByRole("option", { name: owner.name, exact: true }).click();
    await expect(page.getByRole("heading", { name: `Resumo de ${owner.name}` })).toBeVisible();

    await page.getByRole("button", { name: "Mês anterior" }).click();
    await expect(monthSelect(page)).toHaveText("julho");

    await expect(statementButton(page)).toHaveText("Exportar extrato em PDF");
    await expect.soft(exportButtons(page)).toHaveCount(3);
    for (const label of ["Exportar CSV", "Exportar relatório em PDF", "Exportar extrato em PDF"]) {
      await expect
        .soft(page.getByRole("main").getByRole("button", { name: label, exact: true }), label)
        .toBeVisible();
    }

    const file = await download(page);

    expect(file.suggestedFilename()).toBe(PRIOR_STATEMENT);
    expect(calls).toHaveLength(1);
    expect.soft(calls[0].get("professional_id")).toBe(owner.id);
    expect.soft(calls[0].get("period")).toBe(PRIOR_PERIOD);

    await page.getByRole("button", { name: "Próximo mês" }).click();
    await expect(monthSelect(page)).toHaveText("agosto");
    await expect(page.getByText("Comissões do período", { exact: true })).toHaveCount(0);

    await expect(page.getByRole("button", { name: /extrato em PDF/ })).toHaveCount(0);
    await expect.soft(exportButtons(page)).toHaveCount(2);
  });
});

for (const role of ["admin", "owner"] as const) {
  test(`a gestão (${role}) só tem o extrato em PDF com um profissional no filtro, e exporta o dele`, async ({
    page,
    context,
  }) => {
    const calls = trackStatements(page);
    await serveProfessionals(page);
    await loadPanel(page, context, { role });

    await expect(
      page.getByRole("main").getByRole("button", { name: "Exportar CSV", exact: true }),
    ).toBeEnabled();
    await expect(page.getByRole("button", { name: /extrato em PDF/ })).toHaveCount(0);

    await professionalFilter(page).click();
    await page.getByRole("option", { name: OTHER.name, exact: true }).click();
    await expect(page.getByRole("heading", { name: `Resumo de ${OTHER.name}` })).toBeVisible();

    const file = await download(page);

    expect(file.suggestedFilename()).toBe(OTHER_STATEMENT);
    expect(calls.at(-1)?.get("professional_id")).toBe(OTHER.id);
    expect.soft(calls.at(-1)?.get("period")).toBe(PERIOD);
  });
}

const failures: readonly {
  name: string;
  reply: Parameters<Route["fulfill"]>[0];
  message: string;
}[] = [
  {
    name: "recusa de validação mostra a mensagem do campo recusado",
    reply: {
      status: 422,
      contentType: "application/json",
      body: JSON.stringify(
        apiError("VALIDATION_ERROR", "Os dados fornecidos são inválidos.", {
          period: ["Não há comissão deste profissional neste período."],
        }),
      ),
    },
    message: "Não há comissão deste profissional neste período.",
  },
  {
    name: "recusa por permissão avisa que não pode exportar o extrato",
    reply: {
      status: 403,
      contentType: "application/json",
      body: JSON.stringify(apiError("FORBIDDEN", "Acesso negado.")),
    },
    message: "Você não tem permissão para exportar o extrato de comissões.",
  },
  {
    name: "excesso de pedidos diz quanto esperar, com o tempo do servidor",
    reply: {
      status: 429,
      contentType: "application/json",
      headers: { "Retry-After": "90" },
      body: JSON.stringify(apiError("TOO_MANY_REQUESTS", "Muitas tentativas.")),
    },
    message:
      "Muitas requisições em pouco tempo. Aguarde 1 minuto e 30 segundos antes de tentar de novo.",
  },
];

for (const failure of failures) {
  test(`extrato em PDF: ${failure.name}, sem entregar arquivo`, async ({ page, context }) => {
    const files = trackDownloads(page);
    await page.route(
      (url) => url.pathname === STATEMENT_PATH,
      (route) => route.fulfill(failure.reply),
    );
    await loadPanel(page, context);
    await expect(moneyRows(page).first(), "extrato do profissional carregado").toBeVisible();
    await expect(statementButton(page)).toBeEnabled();

    await statementButton(page).click();

    await expect(toast(page)).toContainText(failure.message);
    expect(files, "arquivos entregues ao navegador").toEqual([]);
    await expect(statementButton(page)).toBeEnabled();
  });
}
