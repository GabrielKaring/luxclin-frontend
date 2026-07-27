import { expect, test } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { apiError, mockProxy } from "./fixtures/proxy-mock";



test.describe("procedimentos — lista", () => {
  test("lista carrega o procedimento do stub com duração e preço", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/procedures");

    await expect(
      page.getByRole("heading", { name: "Limpeza de Pele" }),
    ).toBeVisible();
    // formatCurrency(pt-BR/BRL) + duration_minutes.
    await expect(page.getByText(/60 min ·/)).toBeVisible();
    await expect(page.getByText("Limpeza de pele profunda")).toBeVisible();
  });

  test("erro ao carregar exibe a mensagem de falha", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });

    await mockProxy(page, {
      "GET api/v1/procedures": { status: 500, body: apiError("SERVER_ERROR", "boom") },
    });
    await page.goto("/procedures");

    await expect(page.getByText("Erro ao carregar procedimentos.")).toBeVisible();
  });
});

test.describe("procedimentos — cadastro", () => {
  test("criar procedimento exibe o toast de sucesso", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/procedures");

    await page.getByRole("button", { name: "Novo Procedimento" }).click();
    await page.getByLabel("Nome *").fill("Peeling Químico");
    await page.getByLabel("Duração (min) *").fill("45");
    await page.getByLabel("Preço (R$) *").fill("200");
    await page.getByRole("button", { name: "Criar Procedimento" }).click();

    // POST /procedures -> 201 no stub -> useCreateProcedure.onSuccess -> toast.
    await expect(page.getByText("Procedimento criado com sucesso.")).toBeVisible();
  });

  test("nome vazio reprova na validação Zod (pt-BR) e não envia", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/procedures");

    await page.getByRole("button", { name: "Novo Procedimento" }).click();
    // Deixa o nome vazio; duração/preço têm defaults válidos.
    await page.getByRole("button", { name: "Criar Procedimento" }).click();

    // createProcedureSchema: name.min(1) -> "Nome é obrigatório".
    await expect(page.getByText("Nome é obrigatório")).toBeVisible();
    await expect(page.getByText("Procedimento criado com sucesso.")).toHaveCount(0);
  });
});
