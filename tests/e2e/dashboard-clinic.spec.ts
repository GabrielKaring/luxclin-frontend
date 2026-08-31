import { expect, test, type Locator, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { apiError, mockProxy } from "./fixtures/proxy-mock";

const statCard = (page: Page, label: string): Locator =>
  page.getByText(label, { exact: true }).locator("..");

const CLINIC_ROUTE = "GET api/v1/dashboard";

const LOAD_FAILED = "Não foi possível carregar os indicadores da clínica";

test.describe("painel da clínica no dashboard", () => {
  test("gestor vê os indicadores operacionais e financeiros com os números da API", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });

    await page.goto("/dashboard");

    await expect(statCard(page, "Agendamentos hoje")).toContainText("6");
    await expect.soft(statCard(page, "Agendamentos hoje")).toContainText("31/08/2026");
    await expect.soft(statCard(page, "Confirmados")).toContainText("3");
    await expect.soft(statCard(page, "Cancelados")).toContainText("0");
    await expect.soft(statCard(page, "Procedimentos realizados")).toContainText("42");
    await expect.soft(statCard(page, "Procedimentos realizados")).toContainText("agosto de 2026");
    await expect.soft(statCard(page, "Faturamento do dia")).toContainText("R$ 0,00");
    await expect.soft(statCard(page, "Faturamento do dia")).toContainText("31/08/2026");
    await expect.soft(statCard(page, "Faturamento mensal")).toContainText("R$ 4.200,00");
    await expect.soft(statCard(page, "Total de comissões")).toContainText("R$ 575,00");
    await expect.soft(page.getByText("Bem-vindo ao Luxclin.")).toHaveCount(0);
    await expect.soft(page.getByText("Atendimentos hoje", { exact: true })).toHaveCount(0);
  });

  test("recepcionista vê os indicadores operacionais sem nenhum número financeiro", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "receptionist" });

    await page.goto("/dashboard");

    await expect(statCard(page, "Agendamentos hoje")).toContainText("6");
    await expect.soft(statCard(page, "Confirmados")).toContainText("3");
    await expect.soft(statCard(page, "Cancelados")).toContainText("0");
    await expect.soft(statCard(page, "Procedimentos realizados")).toContainText("42");
    await expect.soft(page.getByText("Faturamento do dia", { exact: true })).toHaveCount(0);
    await expect.soft(page.getByText("Faturamento mensal", { exact: true })).toHaveCount(0);
    await expect.soft(page.getByText("Total de comissões", { exact: true })).toHaveCount(0);
    await expect.soft(page.getByRole("heading", { name: "Sem permissão de acesso" })).toHaveCount(0);
    await expect.soft(page.getByRole("heading", { name: LOAD_FAILED })).toHaveCount(0);
  });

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
    await expect.soft(statCard(page, "Faturamento mensal")).toContainText("R$ 4.200,00");
    await expect.soft(statCard(page, "Total de comissões")).toContainText("R$ 575,00");
    await expect.soft(statCard(page, "Agendamentos hoje")).toContainText("6");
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
    await expect.soft(page.getByRole("button", { name: "Tentar de novo" })).toHaveCount(0);
    await expect.soft(page.getByRole("heading", { name: LOAD_FAILED })).toHaveCount(0);
    await expect.soft(page.getByText("Agendamentos hoje", { exact: true })).toHaveCount(0);
    await expect.soft(page.getByText("Faturamento mensal", { exact: true })).toHaveCount(0);
  });
});
