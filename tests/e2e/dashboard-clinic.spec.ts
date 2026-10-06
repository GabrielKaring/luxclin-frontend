import { expect, test, type Locator, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { apiError, mockProxy } from "./fixtures/proxy-mock";
import { CLINIC_DASHBOARD, ROLE_PERMISSIONS } from "./stub/fixtures";

const statCard = (page: Page, label: string): Locator =>
  page.getByText(label, { exact: true }).locator("..");

const CLINIC_ROUTE = "GET api/v1/dashboard";

const CLINIC_PATH = "/api/proxy/api/v1/dashboard";

const SUMMARY_PATH = "/api/proxy/api/v1/financial/summary";

const REVENUE_DAILY_PATH = "/api/proxy/api/v1/financial/revenue-daily";

const ACTIVITY_PATH = "/api/proxy/api/v1/dashboard/activity";

function gate(): [Promise<void>, () => void] {
  let release = () => {};
  const waiting = new Promise<void>((resolve) => {
    release = resolve;
  });

  return [waiting, release];
}

async function serveDashboard(page: Page, payload: unknown): Promise<void> {
  await page.route(
    (url) => url.pathname === CLINIC_PATH,
    async (route) => {
      if (route.request().method() !== "GET") return route.fallback();

      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: payload }),
      });
    },
  );
}

const LOAD_FAILED = "Não foi possível carregar os indicadores da clínica";

const TERMINAL_MESSAGE =
  "Tentar de novo não resolve esse erro. Fale com um administrador se ele continuar.";

const BROKEN_PAYLOADS: { payload: unknown; message: string }[] = [
  {
    payload: { ...CLINIC_DASHBOARD, today: { ...CLINIC_DASHBOARD.today, date: 20260831 } },
    message: "Não foi possível ler a data do dia no painel.",
  },
  {
    payload: { ...CLINIC_DASHBOARD, today: { ...CLINIC_DASHBOARD.today, by_status: [] } },
    message: "Não foi possível ler os status do dia no painel.",
  },
  {
    payload: { ...CLINIC_DASHBOARD, inactive_resources: {} },
    message: "Não foi possível ler os recursos desativados no painel.",
  },
];

test.describe("painel da clínica no dashboard", () => {
  test("gestor vê os indicadores operacionais e financeiros com os números da API", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });

    await page.goto("/dashboard");

    await expect(statCard(page, "Agendamentos hoje")).toHaveText("Agendamentos hoje6+50%31/08/2026");
    await expect
      .soft(statCard(page, "Taxa de ocupação"))
      .toHaveText("Taxa de ocupação68%+4 pt1 sala");
    await expect
      .soft(statCard(page, "Confirmações pendentes"))
      .toHaveText("Confirmações pendentes1−2");
    await expect.soft(statCard(page, "Procedimentos realizados")).toContainText("42");
    await expect.soft(statCard(page, "Procedimentos realizados")).toContainText("agosto de 2026");
    await expect.soft(statCard(page, "Procedimentos realizados")).toContainText("−16%");
    await expect
      .soft(statCard(page, "Procedimentos realizados"))
      .toContainText("vs. mesmo período do mês anterior");
    await expect.soft(statCard(page, "Faturamento do dia")).toContainText("R$ 0,00");
    await expect.soft(statCard(page, "Faturamento do dia")).toContainText("+25%");
    await expect.soft(statCard(page, "Faturamento do dia")).toContainText("31/08/2026");
    await expect.soft(statCard(page, "Faturamento mensal")).toContainText("R$ 4.200,00");
    await expect.soft(statCard(page, "Total de comissões")).toContainText("R$ 575,00");
    await expect.soft(page.getByText("Bem-vindo ao Luxclin.")).toHaveCount(0);
    await expect.soft(page.getByText("Atendimentos hoje", { exact: true })).toHaveCount(0);
  });

  test("recepcionista vê os indicadores operacionais sem nenhum número financeiro, e o payload sem comparação nem ocupação não quebra o painel", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "receptionist" });
    const { comparison, occupancy, revenue, ...legacyToday } = CLINIC_DASHBOARD.today;
    expect([comparison, occupancy, revenue]).not.toContain(undefined);
    await mockProxy(page, {
      [CLINIC_ROUTE]: { body: { data: { ...CLINIC_DASHBOARD, today: legacyToday } } },
    });

    await page.goto("/dashboard");

    await expect(statCard(page, "Agendamentos hoje")).toHaveText("Agendamentos hoje631/08/2026");
    await expect.soft(statCard(page, "Taxa de ocupação")).toHaveText("Taxa de ocupação—");
    await expect
      .soft(statCard(page, "Confirmações pendentes"))
      .toHaveText("Confirmações pendentes1");
    await expect.soft(statCard(page, "Procedimentos realizados")).toContainText("42");
    await expect.soft(page.getByText("Faturamento do dia", { exact: true })).toHaveCount(0);
    await expect.soft(page.getByText("Faturamento mensal", { exact: true })).toHaveCount(0);
    await expect.soft(page.getByText("Total de comissões", { exact: true })).toHaveCount(0);
    await expect.soft(page.getByRole("heading", { name: "Sem permissão de acesso" })).toHaveCount(0);
    await expect.soft(page.getByRole("heading", { name: LOAD_FAILED })).toHaveCount(0);
  });

  test("agendamentos e ocupação abaixo do dia de comparação mostram a variação com o sinal de menos", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const { occupancy, comparison } = CLINIC_DASHBOARD.today;
    await serveDashboard(page, {
      ...CLINIC_DASHBOARD,
      today: {
        ...CLINIC_DASHBOARD.today,
        comparison: { ...comparison, delta_percent: -20 },
        occupancy: { ...occupancy, comparison: { ...occupancy.comparison, delta_points: -3 } },
      },
    });

    await page.goto("/dashboard");

    await expect(statCard(page, "Taxa de ocupação")).toHaveText("Taxa de ocupação68%−3 pt1 sala");
    await expect
      .soft(statCard(page, "Agendamentos hoje"))
      .toHaveText("Agendamentos hoje6−20%31/08/2026");
  });

  for (const { variation, delta } of [
    { variation: "sem variação calculada", delta: null },
    { variation: "com variação zero", delta: 0 },
  ]) {
    test(`${variation}, agendamentos, ocupação, procedimentos e faturamento do dia ficam sem delta e sem legenda`, async ({
      page,
      context,
    }) => {
      await seedAuth(context, { role: "admin" });
      const { today, month } = CLINIC_DASHBOARD;
      await serveDashboard(page, {
        ...CLINIC_DASHBOARD,
        today: {
          ...today,
          comparison: { ...today.comparison, delta_percent: delta },
          occupancy: {
            ...today.occupancy,
            comparison: { ...today.occupancy.comparison, delta_points: delta },
          },
          revenue: { ...today.revenue, delta_percent: delta },
        },
        month: { ...month, comparison: { ...month.comparison, delta_percent: delta } },
      });

      await page.goto("/dashboard");

      await expect(statCard(page, "Taxa de ocupação")).toHaveText("Taxa de ocupação68%1 sala");
      await expect
        .soft(statCard(page, "Agendamentos hoje"))
        .toHaveText("Agendamentos hoje631/08/2026");
      await expect
        .soft(statCard(page, "Procedimentos realizados"))
        .toHaveText("Procedimentos realizados42agosto de 2026");
      await expect
        .soft(statCard(page, "Faturamento do dia"))
        .toHaveText("Faturamento do diaR$ 0,0031/08/2026");
    });
  }

  test("clínica que não trabalha com comissão perde só o card de comissões", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin", fault: "clinic-without-commission" });

    await page.goto("/dashboard");

    await expect(statCard(page, "Faturamento mensal")).toContainText("R$ 4.200,00");
    await expect.soft(statCard(page, "Faturamento do dia")).toContainText("R$ 0,00");
    await expect.soft(page.getByText("Total de comissões", { exact: true })).toHaveCount(0);
    await expect.soft(statCard(page, "Agendamentos hoje")).toContainText("6");
  });

  test("faturamento do dia fica sem valor quando a série do mês não carrega", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin", fault: "revenue-daily-unavailable" });

    await page.goto("/dashboard");

    await expect(statCard(page, "Faturamento do dia")).toContainText("—");
    await expect.soft(statCard(page, "Faturamento do dia")).not.toContainText("R$");
    await expect
      .soft(statCard(page, "Faturamento do dia"))
      .toContainText("Não foi possível carregar");
    await expect
      .soft(statCard(page, "Faturamento do dia").getByRole("button", { name: "Tentar novamente" }))
      .toHaveCount(0);
    await expect.soft(statCard(page, "Faturamento mensal")).toContainText("R$ 4.200,00");
    await expect.soft(statCard(page, "Total de comissões")).toContainText("R$ 575,00");
    await expect.soft(statCard(page, "Agendamentos hoje")).toContainText("6");
  });

  test("resumo do mês que falha derruba só os cards do mês e o retry do card os recupera", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });

    let dailyCalls = 0;
    page.on("request", (request) => {
      if (new URL(request.url()).pathname === REVENUE_DAILY_PATH) dailyCalls += 1;
    });

    let attempts = 0;
    await page.route(
      (url) => url.pathname === SUMMARY_PATH,
      async (route) => {
        if (route.request().method() !== "GET") return route.fallback();
        attempts += 1;

        if (attempts <= 2) {
          return route.fulfill({
            status: 500,
            contentType: "application/json",
            body: JSON.stringify(apiError("SERVER_ERROR", "Falha ao carregar o resumo.")),
          });
        }

        await route.continue();
      },
    );

    await page.goto("/dashboard");

    const monthly = statCard(page, "Faturamento mensal");
    await expect(monthly).toContainText("Não foi possível carregar");
    await expect.soft(monthly).toContainText("—");
    await expect.soft(monthly).not.toContainText("R$");
    await expect
      .soft(statCard(page, "Total de comissões"))
      .toContainText("Não foi possível carregar");
    await expect
      .soft(statCard(page, "Total de comissões").getByRole("button", { name: "Tentar novamente" }))
      .toHaveCount(0);
    await expect.soft(statCard(page, "Faturamento do dia")).toContainText("R$ 0,00");
    await expect.soft(page.getByRole("heading", { name: LOAD_FAILED })).toHaveCount(0);

    await monthly.getByRole("button", { name: "Tentar novamente" }).click();

    await expect(monthly).toContainText("R$ 4.200,00");
    await expect.soft(monthly).toContainText("agosto de 2026");
    await expect.soft(monthly).not.toContainText("Não foi possível carregar");
    await expect.soft(statCard(page, "Total de comissões")).toContainText("R$ 575,00");
    expect(dailyCalls).toBe(1);
  });

  test("sem financial.view-reports o painel não carrega esqueleto, cards nem gráfico financeiros, mesmo para o admin e com a API respondendo", async ({
    page,
    context,
  }) => {
    await seedAuth(context, {
      role: "admin",
      permissions: ROLE_PERMISSIONS.admin.filter((key) => key !== "financial.view-reports"),
    });

    const [panelGate, releasePanel] = gate();
    const financialRequests: string[] = [];

    await page.route(
      (url) => url.pathname === CLINIC_PATH,
      async (route) => {
        if (route.request().method() !== "GET") return route.fallback();
        await panelGate;
        await route.continue();
      },
    );

    await page.route(
      (url) => url.pathname === SUMMARY_PATH || url.pathname === REVENUE_DAILY_PATH,
      async (route) => {
        if (route.request().method() !== "GET") return route.fallback();
        financialRequests.push(new URL(route.request().url()).pathname);

        const daily = new URL(route.request().url()).pathname === REVENUE_DAILY_PATH;
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            data: daily
              ? [{ date: "2026-08-31", revenue: 1250.5 }]
              : {
                  period: "2026-08",
                  gross_revenue: 9900,
                  total_commissions: 0,
                  paid_commissions: 0,
                  open_commissions: 0,
                  net_profit: 9900,
                },
          }),
        });
      },
    );

    await page.goto("/dashboard");

    const loading = page.getByRole("status");
    await expect(loading).toContainText("Carregando indicadores");
    await expect(loading.locator(":scope > div > :first-child > *")).toHaveCount(4);
    await expect.soft(page.getByText("Carregando o faturamento por dia")).toHaveCount(0);

    releasePanel();

    await expect(statCard(page, "Agendamentos hoje")).toContainText("6");
    await page.waitForLoadState("networkidle");
    await expect.soft(page.getByRole("link", { name: "Novo agendamento" })).toBeVisible();
    await expect.soft(page.getByText("Faturamento do dia", { exact: true })).toHaveCount(0);
    await expect.soft(page.getByText("Faturamento mensal", { exact: true })).toHaveCount(0);
    await expect.soft(page.getByRole("heading", { name: "Faturamento por dia" })).toHaveCount(0);
    expect.soft(financialRequests).toEqual([]);
  });

  test("payload ilegível nomeia o campo que faltou e não oferece nova tentativa", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });

    const calls: string[] = [];
    page.on("request", (request) => {
      if (new URL(request.url()).pathname === CLINIC_PATH) calls.push(request.url());
    });

    let broken: unknown = null;
    await page.route(
      (url) => url.pathname === CLINIC_PATH,
      async (route) => {
        if (route.request().method() !== "GET") return route.fallback();

        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ data: broken }),
        });
      },
    );

    for (const { payload, message } of BROKEN_PAYLOADS) {
      broken = payload;
      await page.goto("/dashboard");

      await expect(page.getByRole("heading", { name: LOAD_FAILED })).toBeVisible();
      await expect.soft(page.getByText(message)).toBeVisible();
      await expect.soft(page.getByText(TERMINAL_MESSAGE)).toHaveCount(0);
      await expect.soft(page.getByRole("button", { name: "Tentar novamente" })).toHaveCount(0);
      await expect.soft(page.getByText("Agendamentos hoje", { exact: true })).toHaveCount(0);
    }

    expect(calls).toHaveLength(BROKEN_PAYLOADS.length);
  });

  test("403 nos indicadores da clínica mostra a tela de sem permissão", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await mockProxy(page, {
      [CLINIC_ROUTE]: { status: 403, body: apiError("FORBIDDEN", "Acesso negado.") },
    });

    await page.goto("/dashboard");

    await expect(page.getByRole("heading", { name: "Sem permissão de acesso" })).toBeVisible();
    await expect.soft(page.getByRole("button", { name: "Tentar novamente" })).toHaveCount(0);
    await expect.soft(page.getByRole("heading", { name: LOAD_FAILED })).toHaveCount(0);
    await expect.soft(page.getByText("Agendamentos hoje", { exact: true })).toHaveCount(0);
    await expect.soft(page.getByText("Faturamento mensal", { exact: true })).toHaveCount(0);
  });

  test("excesso de requisições no resumo do mês troca o aviso do card pela espera", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.route(
      (url) => url.pathname === SUMMARY_PATH,
      async (route) => {
        if (route.request().method() !== "GET") return route.fallback();

        await route.fulfill({
          status: 429,
          contentType: "application/json",
          headers: { "Retry-After": "90" },
          body: JSON.stringify(apiError("TOO_MANY_REQUESTS", "Muitas requisições.")),
        });
      },
    );

    await page.goto("/dashboard");

    const monthly = statCard(page, "Faturamento mensal");
    await expect(monthly).toContainText("Falhou. Aguarde 1 minuto e 30 segundos");
    await expect.soft(monthly).not.toContainText("Não foi possível carregar");
    await expect.soft(monthly).toContainText("—");
    await expect
      .soft(statCard(page, "Total de comissões"))
      .toContainText("Falhou. Aguarde 1 minuto e 30 segundos");
    await expect.soft(monthly.getByRole("button", { name: "Tentar novamente" })).toBeVisible();
    await expect.soft(statCard(page, "Faturamento do dia")).toContainText("R$ 0,00");
  });

  test("excesso de requisições nos indicadores anuncia a espera e não insiste na chamada", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });

    const calls: string[] = [];
    page.on("request", (request) => {
      if (new URL(request.url()).pathname === CLINIC_PATH) calls.push(request.url());
    });

    await page.route(
      (url) => url.pathname === CLINIC_PATH,
      async (route) => {
        if (route.request().method() !== "GET") return route.fallback();

        await route.fulfill({
          status: 429,
          contentType: "application/json",
          headers: { "Retry-After": "45" },
          body: JSON.stringify(apiError("TOO_MANY_REQUESTS", "Muitas requisições.")),
        });
      },
    );

    await page.goto("/dashboard");

    await expect(page.getByRole("heading", { name: LOAD_FAILED })).toBeVisible();
    await expect
      .soft(
        page.getByText(
          "Muitas requisições em pouco tempo. Aguarde 45 segundos antes de tentar de novo.",
        ),
      )
      .toBeVisible();
    await expect.soft(page.getByText(TERMINAL_MESSAGE)).toHaveCount(0);
    await expect.soft(page.getByRole("button", { name: "Tentar novamente" })).toBeVisible();
    await expect.soft(page.getByText("Agendamentos hoje", { exact: true })).toHaveCount(0);

    expect(calls).toHaveLength(1);
  });

  for (const { source, path, hidden } of [
    { source: "atividade recente", path: ACTIVITY_PATH, hidden: ["Atividade recente"] },
    {
      source: "resumo do mês",
      path: SUMMARY_PATH,
      hidden: ["Faturamento mensal", "Faturamento do dia"],
    },
    {
      source: "faturamento por dia",
      path: REVENUE_DAILY_PATH,
      hidden: ["Faturamento por dia", "Faturamento mensal", "Faturamento do dia"],
    },
  ]) {
    test(`permissão negada em ${source} some com o que depende dela e mantém os indicadores`, async ({
      page,
      context,
    }) => {
      await seedAuth(context, { role: "admin" });
      await page.route(
        (url) => url.pathname === path,
        async (route) => {
          if (route.request().method() !== "GET") return route.fallback();

          await route.fulfill({
            status: 403,
            contentType: "application/json",
            body: JSON.stringify(apiError("FORBIDDEN", "Acesso negado.")),
          });
        },
      );
      const forbidden = page.waitForResponse(
        (response) => new URL(response.url()).pathname === path && response.status() === 403,
      );

      await page.goto("/dashboard");
      await forbidden;
      await page.waitForLoadState("networkidle");

      await expect(statCard(page, "Agendamentos hoje")).toContainText("6");
      for (const text of hidden) {
        await expect.soft(page.getByText(text, { exact: true })).toHaveCount(0);
      }
    });
  }
});
