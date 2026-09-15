import { expect, test, type Locator, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { COMMISSIONS, COMMISSION_PAGE_SIZE, commissionsBody } from "./stub/fixtures";

// O resumo do extrato é do PERÍODO, não da página visível: ele vem do `meta` da
// resposta e descreve o mês inteiro. Um resumo que acompanhasse a página seria
// indistinguível de um resumo correto na primeira página — por isso os testes
// envenenam os totais da página 2.

const EXTRACT_URL = "/financial";
const COMMISSIONS_PATH = "/api/proxy/api/v1/commissions";

// 45 + 80 + 250 + 20 x 10 das comissões de agosto do stub.
const PERIOD_TOTAL = "R$ 575,00";
const PERIOD_COUNT = String(COMMISSIONS.length);

const POISON_TOTAL = "9999.99";
const POISON_COUNT = 777;

const statCard = (page: Page, label: string): Locator =>
  page.getByText(label, { exact: true }).locator("..");

const nextButton = (page: Page): Locator =>
  page.getByRole("button", { name: "Próxima página", exact: true });

const isCommissionsRequest = (url: URL): boolean => url.pathname === COMMISSIONS_PATH;

test("o resumo do período não acompanha a página aberta na tabela", async ({ page, context }) => {
  await seedAuth(context, { role: "admin" });
  await page.clock.setFixedTime(new Date("2026-08-11T10:00:00.000-03:00"));

  // Totais divergentes fora da página 1: se a tela lesse o resumo da página
  // aberta, eles apareceriam nos cards ao paginar.
  await page.route(isCommissionsRequest, async (route) => {
    const params = new URL(route.request().url()).searchParams;
    const requested = Number(params.get("page")) || 1;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(
        commissionsBody(
          COMMISSIONS,
          params.get("period") ?? "",
          requested,
          requested === 1 ? {} : { total_amount: POISON_TOTAL, commissions_count: POISON_COUNT },
        ),
      ),
    });
  });

  await page.goto(EXTRACT_URL);

  await expect(statCard(page, "Total de comissões")).toContainText(PERIOD_TOTAL);
  await expect.soft(statCard(page, "Total de comissões")).toContainText("agosto de 2026");
  await expect.soft(statCard(page, "Atendimentos com comissão")).toContainText(PERIOD_COUNT);

  await nextButton(page).click();

  await expect(
    page.getByText(
      `Mostrando ${COMMISSION_PAGE_SIZE + 1} a ${COMMISSIONS.length} de ${COMMISSIONS.length} comissões`,
    ),
  ).toBeVisible();
  await expect.soft(statCard(page, "Total de comissões")).toContainText(PERIOD_TOTAL);
  await expect.soft(statCard(page, "Atendimentos com comissão")).toContainText(PERIOD_COUNT);
  await expect.soft(page.getByText("R$ 9.999,99")).toHaveCount(0);
  await expect.soft(page.getByText(String(POISON_COUNT), { exact: true })).toHaveCount(0);
});

test("período em aberto e período pago se distinguem pelo selo, com a data do pagamento", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  await page.clock.setFixedTime(new Date("2026-08-11T10:00:00.000-03:00"));
  await page.goto(EXTRACT_URL);

  const state = statCard(page, "Estado do período");
  await expect(state.getByText("Em aberto", { exact: true })).toBeVisible();
  await expect.soft(state.getByText("Em aberto", { exact: true })).toHaveClass(/bg-warning-bg/);
  await expect.soft(state.getByText(/Pago/)).toHaveCount(0);

  await context.clearCookies();
  await seedAuth(context, { role: "admin", fault: "commissions-paid" });
  await page.goto(EXTRACT_URL);

  // paid_at = 2026-08-31T21:15Z, ou seja 18:15 em America/Sao_Paulo. A vírgula
  // entre data e hora é pontuação do locale, não parte do dado.
  const paid = state.getByText(/^Pago em 31\/08\/2026,? 18:15$/);
  await expect(paid).toBeVisible();
  await expect.soft(paid).toHaveClass(/bg-success-bg/);
  await expect.soft(state.getByText("Em aberto", { exact: true })).toHaveCount(0);

  // Período pago sem o momento do fechamento: o selo diz que está pago e não
  // inventa uma data — "31/12/1969" seria pior que a ausência do dado.
  await page.route(isCommissionsRequest, async (route) => {
    const params = new URL(route.request().url()).searchParams;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(
        commissionsBody(COMMISSIONS, params.get("period") ?? "", 1, {
          period_status: "paid",
          paid_at: null,
        }),
      ),
    });
  });
  await page.goto(EXTRACT_URL);

  await expect(state.getByText("Pago", { exact: true })).toBeVisible();
  await expect.soft(state.getByText(/Invalid Date|NaN|1969|1970/)).toHaveCount(0);
});
