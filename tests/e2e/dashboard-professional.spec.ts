import { expect, test, type Locator, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { apiError, mockProxy } from "./fixtures/proxy-mock";
import { CLINIC_DASHBOARD } from "./stub/fixtures";

const statCard = (page: Page, label: string): Locator =>
  page.getByText(label, { exact: true }).locator("..");

const DASHBOARD_ROUTE = "GET api/v1/dashboard/professional";

const LOAD_FAILED = "Não foi possível carregar os seus indicadores";

const TERMINAL_MESSAGE =
  "Tentar de novo não resolve esse erro. Fale com um administrador se ele continuar.";

function payload(
  today: { date: string; total: number },
  month: { period: string; procedures_completed: number },
) {
  return {
    data: {
      today: {
        ...today,
        by_status: {
          pending: 2,
          confirmed: 1,
          in_progress: 0,
          completed: 0,
          cancelled: 0,
          no_show: 0,
        },
      },
      upcoming: [],
      month,
    },
  };
}

test.describe("painel do profissional no dashboard", () => {
  test("profissional vê os oito indicadores com os números que a API devolveu", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "professional" });

    const urls: string[] = [];
    page.on("request", (request) => {
      const { pathname, search } = new URL(request.url());
      if (pathname.includes("/dashboard/professional")) urls.push(`${pathname}${search}`);
    });

    await page.goto("/dashboard");

    await expect(page.getByRole("heading", { name: /, Profissional$/, level: 1 })).toBeVisible();
    await expect.soft(page.getByText(/· 6 atendimentos hoje$/)).toBeVisible();
    await expect.soft(statCard(page, "Atendimentos hoje")).toContainText("6");
    await expect.soft(statCard(page, "Atendimentos hoje")).toContainText("31/08/2026");
    await expect.soft(statCard(page, "Pendentes")).toContainText("1");
    await expect.soft(statCard(page, "Confirmados")).toContainText("3");
    await expect.soft(statCard(page, "Em andamento")).toContainText("1");
    await expect.soft(statCard(page, "Concluídos")).toContainText("1");
    await expect.soft(statCard(page, "Cancelados")).toContainText("0");
    await expect.soft(statCard(page, "Faltas")).toContainText("0");
    await expect.soft(statCard(page, "Procedimentos no mês")).toContainText("42");
    await expect.soft(statCard(page, "Procedimentos no mês")).toContainText("agosto de 2026");
    await expect.soft(page.getByText("Bem-vindo ao Luxclin.")).toHaveCount(0);

    expect(urls).toEqual(["/api/proxy/api/v1/dashboard/professional"]);
  });

  test("profissional que acumula papel de gestão recebe só o painel da clínica", async ({
    page,
    context,
  }) => {
    await seedAuth(context, {
      role: "professional",
      fault: "me-professional-and-admin",
    });

    const calls: string[] = [];
    page.on("request", (request) => {
      const { pathname } = new URL(request.url());
      if (pathname.includes("/dashboard/professional")) calls.push(pathname);
    });

    await mockProxy(page, {
      "GET api/v1/dashboard": { body: { data: CLINIC_DASHBOARD } },
    });

    await page.goto("/dashboard");

    await expect(page.getByText("Agendamentos hoje", { exact: true })).toBeVisible();
    await expect
      .soft(page.getByRole("heading", { name: /, Profissional$/, level: 1 }))
      .toBeVisible();
    await expect.soft(page.getByText("Atendimentos hoje", { exact: true })).toHaveCount(0);
    await expect.soft(page.getByText("Procedimentos no mês", { exact: true })).toHaveCount(0);
    await expect.soft(page.getByText("Bem-vindo ao Luxclin.")).toHaveCount(0);

    expect(calls).toEqual([]);
  });

  test("a data e o período vêm prontos do backend, sem recálculo pelo relógio do navegador", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "professional" });
    await page.clock.setFixedTime(new Date("2026-03-10T12:00:00Z"));
    await mockProxy(page, {
      [DASHBOARD_ROUTE]: {
        body: payload(
          { date: "2026-03-11", total: 3 },
          { period: "2025-12", procedures_completed: 7 },
        ),
      },
    });

    await page.goto("/dashboard");

    await expect(statCard(page, "Atendimentos hoje")).toContainText("11/03/2026");
    await expect.soft(statCard(page, "Procedimentos no mês")).toContainText("dezembro de 2025");
    await expect.soft(statCard(page, "Atendimentos hoje")).toContainText("3");
  });

  test("o carregamento anuncia os indicadores em carregamento antes de mostrar os números", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "professional" });

    let release = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });

    await mockProxy(page, {
      [DASHBOARD_ROUTE]: async (route) => {
        await gate;
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(
            payload(
              { date: "2026-08-31", total: 3 },
              { period: "2026-08", procedures_completed: 9 },
            ),
          ),
        });
      },
    });

    await page.goto("/dashboard");

    await expect(page.getByRole("status")).toContainText("Carregando indicadores");
    await expect(statCard(page, "Atendimentos hoje")).toHaveCount(0);

    release();

    await expect(statCard(page, "Atendimentos hoje")).toContainText("3");
    await expect(page.getByRole("status")).toHaveCount(0);
  });

  test("403 na rota de indicadores mostra a tela de sem permissão, sem oferecer nova tentativa", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "professional" });
    await mockProxy(page, {
      [DASHBOARD_ROUTE]: { status: 403, body: apiError("FORBIDDEN", "Acesso negado.") },
    });

    await page.goto("/dashboard");

    await expect(page.getByRole("heading", { name: "Sem permissão de acesso" })).toBeVisible();
    await expect.soft(page.getByRole("button", { name: "Tentar novamente" })).toHaveCount(0);
    await expect.soft(page.getByRole("heading", { name: LOAD_FAILED })).toHaveCount(0);
    await expect.soft(statCard(page, "Atendimentos hoje")).toHaveCount(0);
  });

  test("rota ausente mostra erro sem nova tentativa e sem repetir a requisição", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "professional" });

    const calls: string[] = [];
    page.on("request", (request) => {
      const { pathname } = new URL(request.url());
      if (pathname.includes("/dashboard/professional")) calls.push(pathname);
    });

    await mockProxy(page, {
      [DASHBOARD_ROUTE]: { status: 404, body: apiError("NOT_FOUND", "Rota não encontrada.") },
    });

    await page.goto("/dashboard");

    await expect(page.getByRole("heading", { name: LOAD_FAILED })).toBeVisible();
    await expect.soft(page.getByText(TERMINAL_MESSAGE)).toBeVisible();
    await expect.soft(page.getByRole("button", { name: "Tentar novamente" })).toHaveCount(0);
    await expect.soft(page.getByRole("heading", { name: "Sem permissão de acesso" })).toHaveCount(0);

    expect(calls).toEqual(["/api/proxy/api/v1/dashboard/professional"]);
  });

  test("excesso de requisições não repete sozinho, anuncia a espera e o botão refaz a busca", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "professional" });

    const calls: string[] = [];
    page.on("request", (request) => {
      const { pathname } = new URL(request.url());
      if (pathname.includes("/dashboard/professional")) calls.push(pathname);
    });

    let throttled = true;
    await mockProxy(page, {
      [DASHBOARD_ROUTE]: async (route) => {
        if (throttled) {
          await route.fulfill({
            status: 429,
            contentType: "application/json",
            headers: { "Retry-After": "45" },
            body: JSON.stringify(apiError("TOO_MANY_REQUESTS", "Muitas requisições.")),
          });
          return;
        }
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(
            payload(
              { date: "2026-08-31", total: 4 },
              { period: "2026-08", procedures_completed: 11 },
            ),
          ),
        });
      },
    });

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
    await expect.soft(page.getByRole("heading", { name: "Sem permissão de acesso" })).toHaveCount(0);

    expect(calls).toEqual(["/api/proxy/api/v1/dashboard/professional"]);

    throttled = false;
    await page.getByRole("button", { name: "Tentar novamente" }).click();

    await expect(statCard(page, "Atendimentos hoje")).toContainText("4");
    await expect(page.getByRole("heading", { name: LOAD_FAILED })).toHaveCount(0);
  });

  test("a espera anunciada usa minutos e cai em um minuto quando o servidor não diz quanto esperar", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "professional" });

    let retryAfter: string | undefined;
    await mockProxy(page, {
      [DASHBOARD_ROUTE]: async (route) => {
        await route.fulfill({
          status: 429,
          contentType: "application/json",
          headers: retryAfter === undefined ? undefined : { "Retry-After": retryAfter },
          body: JSON.stringify(apiError("TOO_MANY_REQUESTS", "Muitas requisições.")),
        });
      },
    });

    const waits: ReadonlyArray<{ header: string | undefined; wait: string }> = [
      { header: undefined, wait: "1 minuto" },
      { header: "150", wait: "2 minutos e 30 segundos" },
    ];

    for (const { header, wait } of waits) {
      retryAfter = header;
      await page.goto("/dashboard");

      const label = `Retry-After ${String(header)}`;
      await expect
        .soft(
          page.getByText(
            `Muitas requisições em pouco tempo. Aguarde ${wait} antes de tentar de novo.`,
          ),
          label,
        )
        .toBeVisible();
      await expect.soft(page.getByText(TERMINAL_MESSAGE), label).toHaveCount(0);
      await expect.soft(page.getByText("150 segundos"), label).toHaveCount(0);
    }
  });

  test("falha do servidor mostra o erro de carga e tentar de novo traz os indicadores", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "professional" });

    let failing = true;
    await mockProxy(page, {
      [DASHBOARD_ROUTE]: async (route) => {
        if (failing) {
          await route.fulfill({
            status: 500,
            contentType: "application/json",
            body: JSON.stringify(apiError("SERVER_ERROR", "Falha ao carregar.")),
          });
          return;
        }
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(
            payload(
              { date: "2026-08-31", total: 3 },
              { period: "2026-08", procedures_completed: 9 },
            ),
          ),
        });
      },
    });

    await page.goto("/dashboard");

    await expect(page.getByRole("heading", { name: LOAD_FAILED })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Sem permissão de acesso" })).toHaveCount(0);

    failing = false;
    await page.getByRole("button", { name: "Tentar novamente" }).click();

    await expect(statCard(page, "Atendimentos hoje")).toContainText("3");
    await expect(page.getByRole("heading", { name: LOAD_FAILED })).toHaveCount(0);
  });
});
