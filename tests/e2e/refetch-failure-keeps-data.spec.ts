import { expect, test, type Locator, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { apiError } from "./fixtures/proxy-mock";
import { moneyRows } from "./fixtures/table";
import { COMMISSION_PAGE_SIZE } from "./stub/fixtures";

const NOW = new Date("2026-08-11T10:00:00.000-03:00");

const DASHBOARD_STALE_MS = 5 * 60 * 1000;
const FINANCIAL_STALE_MS = 60 * 1000;

const CLINIC_PATH = "/api/proxy/api/v1/dashboard";
const PROFESSIONAL_PATH = "/api/proxy/api/v1/dashboard/professional";
const COMMISSIONS_PATH = "/api/proxy/api/v1/commissions";
const SUMMARY_PATH = "/api/proxy/api/v1/financial/summary";

const KEPT_DATA = "Você está vendo os últimos dados carregados.";
const CLINIC_REFRESH_FAILED = `Não foi possível atualizar os indicadores da clínica. ${KEPT_DATA}`;
const PROFESSIONAL_REFRESH_FAILED = `Não foi possível atualizar os seus indicadores. ${KEPT_DATA}`;
const EXTRACT_REFRESH_FAILED = `Não foi possível atualizar o extrato de comissões. ${KEPT_DATA}`;
const SUMMARY_REFRESH_FAILED = `Não foi possível atualizar o resumo do período. ${KEPT_DATA}`;

const WAIT_45_SECONDS =
  "Muitas requisições em pouco tempo. Aguarde 45 segundos antes de tentar de novo.";

const SECOND_PAGE_RANGE = `Mostrando ${COMMISSION_PAGE_SIZE + 1} a `;

const statCard = (page: Page, label: string): Locator =>
  page.getByText(label, { exact: true }).locator("..");

const notice = (page: Page, message: string): Locator =>
  page.getByText(message, { exact: true }).locator("..");

type Failure = { status: number; retryAfter?: string } | "malformed";

interface Breaker {
  fail: (failure: Failure | null) => void;
  failedCalls: () => number;
}

const FAILURE_BODY: Record<number, ReturnType<typeof apiError>> = {
  403: apiError("FORBIDDEN", "Acesso negado."),
  429: apiError("TOO_MANY_REQUESTS", "Muitas requisições."),
};

async function breakableRoute(
  page: Page,
  path: string,
  onlyPage?: string,
): Promise<Breaker> {
  let failure: Failure | null = null;
  let failed = 0;

  await page.route(
    (url) =>
      url.pathname === path &&
      (onlyPage === undefined || url.searchParams.get("page") === onlyPage),
    async (route) => {
      if (route.request().method() !== "GET" || failure === null)
        return route.fallback();

      failed += 1;

      if (failure === "malformed") {
        const response = await route.fetch();
        const body = (await response.json()) as {
          meta: Record<string, unknown>;
        };

        await route.fulfill({
          response,
          json: { ...body, meta: { ...body.meta, period: "agosto de 2026" } },
        });
        return;
      }

      await route.fulfill({
        status: failure.status,
        contentType: "application/json",
        headers:
          failure.retryAfter === undefined
            ? undefined
            : { "Retry-After": failure.retryAfter },
        body: JSON.stringify(
          FAILURE_BODY[failure.status] ??
            apiError("SERVICE_UNAVAILABLE", "Serviço indisponível."),
        ),
      });
    },
  );

  return {
    fail: (next) => {
      failure = next;
    },
    failedCalls: () => failed,
  };
}

async function refetchOnReturn(page: Page, staleMs: number): Promise<void> {
  await page.clock.runFor(staleMs + 1_000);
  await page.evaluate(() => {
    const setVisibility = (state: string): void => {
      Object.defineProperty(document, "visibilityState", {
        value: state,
        configurable: true,
      });
    };
    setVisibility("hidden");
    window.dispatchEvent(new Event("visibilitychange"));
    setVisibility("visible");
    window.dispatchEvent(new Event("visibilitychange"));
  });
  for (let tick = 0; tick < 3; tick += 1) await page.clock.runFor(2_000);
}

test.describe("atualização que falha com a tela já carregada", () => {
  test("painel da clínica mantém os indicadores, avisa a falha e o tentar novamente tira o aviso", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.clock.install({ time: NOW });
    const { fail } = await breakableRoute(page, CLINIC_PATH);

    await page.goto("/dashboard");
    await expect(statCard(page, "Agendamentos hoje")).toContainText("6");

    fail({ status: 503 });
    await refetchOnReturn(page, DASHBOARD_STALE_MS);

    await expect(
      page.getByText(CLINIC_REFRESH_FAILED, { exact: true }),
    ).toBeVisible();
    await expect.soft(statCard(page, "Agendamentos hoje")).toContainText("6");
    await expect
      .soft(
        page.getByRole("heading", {
          name: "Não foi possível carregar os indicadores da clínica",
        }),
      )
      .toHaveCount(0);

    fail(null);
    await notice(page, CLINIC_REFRESH_FAILED)
      .getByRole("button", { name: "Tentar novamente" })
      .click();

    await expect(
      page.getByText(CLINIC_REFRESH_FAILED, { exact: true }),
    ).toHaveCount(0);
    await expect.soft(statCard(page, "Agendamentos hoje")).toContainText("6");
  });

  test("painel do profissional mantém os indicadores, avisa a falha e o tentar novamente tira o aviso", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "professional" });
    await page.clock.install({ time: NOW });
    const { fail } = await breakableRoute(page, PROFESSIONAL_PATH);

    await page.goto("/dashboard");
    await expect(statCard(page, "Atendimentos hoje")).toContainText("6");

    fail({ status: 503 });
    await refetchOnReturn(page, DASHBOARD_STALE_MS);

    await expect(
      page.getByText(PROFESSIONAL_REFRESH_FAILED, { exact: true }),
    ).toBeVisible();
    await expect.soft(statCard(page, "Atendimentos hoje")).toContainText("6");
    await expect
      .soft(
        page.getByRole("heading", {
          name: "Não foi possível carregar os seus indicadores",
        }),
      )
      .toHaveCount(0);

    fail(null);
    await notice(page, PROFESSIONAL_REFRESH_FAILED)
      .getByRole("button", { name: "Tentar novamente" })
      .click();

    await expect(
      page.getByText(PROFESSIONAL_REFRESH_FAILED, { exact: true }),
    ).toHaveCount(0);
    await expect.soft(statCard(page, "Atendimentos hoje")).toContainText("6");
  });

  test("extrato de comissões mantém as linhas, avisa a falha e o tentar novamente tira o aviso", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.clock.install({ time: NOW });
    const { fail } = await breakableRoute(page, COMMISSIONS_PATH);

    await page.goto("/financial");
    await expect(moneyRows(page)).toHaveCount(COMMISSION_PAGE_SIZE);

    fail({ status: 503 });
    await refetchOnReturn(page, FINANCIAL_STALE_MS);

    await expect(
      page.getByText(EXTRACT_REFRESH_FAILED, { exact: true }),
    ).toBeVisible();
    await expect.soft(moneyRows(page)).toHaveCount(COMMISSION_PAGE_SIZE);
    await expect
      .soft(
        page.getByText("Não foi possível carregar o extrato de comissões.", {
          exact: true,
        }),
      )
      .toHaveCount(0);

    fail(null);
    await notice(page, EXTRACT_REFRESH_FAILED)
      .getByRole("button", { name: "Tentar novamente" })
      .click();

    await expect(
      page.getByText(EXTRACT_REFRESH_FAILED, { exact: true }),
    ).toHaveCount(0);
    await expect.soft(moneyRows(page)).toHaveCount(COMMISSION_PAGE_SIZE);
  });

  test("resumo do período mantém os números e avisa a falha, sem botão de nova tentativa", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.clock.install({ time: NOW });
    const { fail } = await breakableRoute(page, SUMMARY_PATH);

    await page.goto("/financial");
    await expect(statCard(page, "Faturamento bruto")).toContainText(
      "R$ 4.200,00",
    );

    fail({ status: 503 });
    await refetchOnReturn(page, FINANCIAL_STALE_MS);

    await expect(
      page.getByText(SUMMARY_REFRESH_FAILED, { exact: true }),
    ).toBeVisible();
    await expect
      .soft(statCard(page, "Faturamento bruto"))
      .toContainText("R$ 4.200,00");
    await expect
      .soft(
        page.getByRole("heading", {
          name: "Não foi possível carregar o resumo da clínica",
        }),
      )
      .toHaveCount(0);
    await expect
      .soft(notice(page, SUMMARY_REFRESH_FAILED).getByRole("button"))
      .toHaveCount(0);
  });

  for (const panel of [
    {
      name: "da clínica",
      role: "admin",
      path: CLINIC_PATH,
      card: "Agendamentos hoje",
      refreshFailed: CLINIC_REFRESH_FAILED,
    },
    {
      name: "do profissional",
      role: "professional",
      path: PROFESSIONAL_PATH,
      card: "Atendimentos hoje",
      refreshFailed: PROFESSIONAL_REFRESH_FAILED,
    },
  ] as const) {
    test(`permissão negada na atualização troca o painel ${panel.name} pela tela de sem permissão`, async ({
      page,
      context,
    }) => {
      await seedAuth(context, { role: panel.role });
      await page.clock.install({ time: NOW });
      const { fail } = await breakableRoute(page, panel.path);

      await page.goto("/dashboard");
      await expect(statCard(page, panel.card)).toContainText("6");

      fail({ status: 403 });
      await refetchOnReturn(page, DASHBOARD_STALE_MS);

      await expect(
        page.getByRole("heading", { name: "Sem permissão de acesso" }),
      ).toBeVisible();
      await expect
        .soft(page.getByText(panel.card, { exact: true }))
        .toHaveCount(0);
      await expect
        .soft(page.getByText(panel.refreshFailed, { exact: true }))
        .toHaveCount(0);
    });
  }

  test("permissão negada na atualização da segunda página do extrato derruba as linhas para a falha de carga", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.clock.install({ time: NOW });
    const { fail } = await breakableRoute(page, COMMISSIONS_PATH, "2");

    await page.goto("/financial");
    await expect(moneyRows(page)).toHaveCount(COMMISSION_PAGE_SIZE);
    await page
      .getByRole("button", { name: "Próxima página", exact: true })
      .click();
    await expect(page.getByText(SECOND_PAGE_RANGE)).toBeVisible();

    fail({ status: 403 });
    await refetchOnReturn(page, FINANCIAL_STALE_MS);

    await expect(
      page.getByText("Não foi possível carregar o extrato de comissões.", {
        exact: true,
      }),
    ).toBeVisible();
    await expect.soft(moneyRows(page)).toHaveCount(0);
    await expect
      .soft(page.getByText(EXTRACT_REFRESH_FAILED, { exact: true }))
      .toHaveCount(0);
  });

  test("muitas requisições na atualização do painel do profissional mantém os indicadores, mostra a espera e não repete sozinho", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "professional" });
    await page.clock.install({ time: NOW });
    const { fail, failedCalls } = await breakableRoute(page, PROFESSIONAL_PATH);

    await page.goto("/dashboard");
    await expect(statCard(page, "Atendimentos hoje")).toContainText("6");

    fail({ status: 429, retryAfter: "45" });
    await refetchOnReturn(page, DASHBOARD_STALE_MS);

    const warning = notice(page, PROFESSIONAL_REFRESH_FAILED);
    await expect(warning).toBeVisible();
    await expect.soft(warning).toContainText(WAIT_45_SECONDS);
    await expect
      .soft(warning.getByRole("button", { name: "Tentar novamente" }))
      .toBeVisible();
    await expect.soft(statCard(page, "Atendimentos hoje")).toContainText("6");

    await page.clock.runFor(10_000);
    expect(failedCalls()).toBe(1);
  });

  test("muitas requisições na atualização do extrato mantém as linhas, mostra a espera e oferece nova tentativa", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.clock.install({ time: NOW });
    const { fail } = await breakableRoute(page, COMMISSIONS_PATH);

    await page.goto("/financial");
    await expect(moneyRows(page)).toHaveCount(COMMISSION_PAGE_SIZE);

    fail({ status: 429, retryAfter: "45" });
    await refetchOnReturn(page, FINANCIAL_STALE_MS);

    const warning = notice(page, EXTRACT_REFRESH_FAILED);
    await expect(warning).toBeVisible();
    await expect.soft(warning).toContainText(WAIT_45_SECONDS);
    await expect
      .soft(warning.getByRole("button", { name: "Tentar novamente" }))
      .toBeVisible();
    await expect.soft(moneyRows(page)).toHaveCount(COMMISSION_PAGE_SIZE);
  });

  test("extrato que volta ilegível na atualização mantém as linhas e explica o campo, sem nova tentativa", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.clock.install({ time: NOW });
    const { fail } = await breakableRoute(page, COMMISSIONS_PATH);

    await page.goto("/financial");
    await expect(moneyRows(page)).toHaveCount(COMMISSION_PAGE_SIZE);

    fail("malformed");
    await refetchOnReturn(page, FINANCIAL_STALE_MS);

    const warning = notice(page, EXTRACT_REFRESH_FAILED);
    await expect(warning).toBeVisible();
    await expect
      .soft(warning)
      .toContainText(
        "Não foi possível ler o valor de período no extrato de comissões.",
      );
    await expect.soft(warning.getByRole("button")).toHaveCount(0);
    await expect.soft(moneyRows(page)).toHaveCount(COMMISSION_PAGE_SIZE);
  });
});
