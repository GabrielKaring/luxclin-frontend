import { expect, test } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { apiError, mockProxy } from "./fixtures/proxy-mock";


test.describe("salas — lista", () => {
  test("lista carrega a sala do stub com capacidade e status", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/rooms");

    await expect(page.getByRole("heading", { name: "Sala 1" })).toBeVisible();
    await expect(page.getByText("Capacidade: 2 pessoas")).toBeVisible();
    // "Ativa" exato: evita colidir com o botão "Inativar" (substring "ativar").
    await expect(page.getByText("Ativa", { exact: true })).toBeVisible();
  });

  test("erro ao carregar exibe a mensagem de falha", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });

    // Override client-side do GET antes de navegar -> useRooms cai no isError.
    await mockProxy(page, {
      "GET api/v1/rooms": { status: 500, body: apiError("SERVER_ERROR", "boom") },
    });
    await page.goto("/rooms");

    await expect(page.getByText("Erro ao carregar salas.")).toBeVisible();
  });
});

test.describe("salas — cadastro", () => {
  test("criar sala exibe o toast de sucesso", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/rooms");

    await page.getByRole("button", { name: "Nova Sala" }).click();
    await page.getByLabel("Nome *").fill("Sala 2");
    await page.getByLabel("Capacidade *").fill("3");
    await page.getByRole("button", { name: "Criar Sala" }).click();

    // POST /rooms -> 201 no stub -> useCreateRoom.onSuccess -> toast.
    await expect(page.getByText("Sala criada com sucesso.")).toBeVisible();
  });

  test("nome vazio reprova na validação Zod (pt-BR) e não envia", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/rooms");

    await page.getByRole("button", { name: "Nova Sala" }).click();
    // Deixa o nome vazio; capacity tem default 1.
    await page.getByRole("button", { name: "Criar Sala" }).click();

    await expect(page.getByText("Nome é obrigatório")).toBeVisible();
    await expect(page.getByText("Sala criada com sucesso.")).toHaveCount(0);
  });
});
