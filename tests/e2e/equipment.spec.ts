import { expect, test } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { apiError, mockProxy } from "./fixtures/proxy-mock";


test.describe("equipamentos — lista", () => {
  test("lista carrega o equipamento do stub com modelo e sala", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/equipment");

    await expect(page).toHaveURL(/\/rooms\?tab=equipment$/);
    await expect(page.getByRole("tab", { name: /Equipamentos/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(page.getByRole("cell", { name: "Laser CO2", exact: true })).toBeVisible();
    await expect(page.getByRole("cell", { name: "LX-100" })).toBeVisible();
    await expect(page.getByRole("cell", { name: "Sala 1" })).toBeVisible();
    await expect(
      page.getByRole("switch", { name: "Equipamento ativo: Laser CO2" }),
    ).toHaveAttribute("aria-checked", "true");
  });

  test("erro ao carregar exibe a mensagem de falha", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });

    await mockProxy(page, {
      "GET api/v1/equipment": { status: 500, body: apiError("SERVER_ERROR", "boom") },
    });
    await page.goto("/equipment");

    await expect(
      page.getByRole("heading", { name: "Não foi possível carregar os equipamentos" }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Tentar novamente" })).toBeVisible();
  });
});

test.describe("equipamentos — cadastro", () => {
  test("criar equipamento exibe o toast de sucesso", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/equipment");

    await page.getByRole("button", { name: "Novo equipamento" }).click();
    await page.getByLabel("Nome *").fill("Ultrassom");
    await page.getByLabel("Modelo").fill("US-500");
    await page.getByRole("button", { name: "Criar equipamento" }).click();

    // POST /equipment -> 201 no stub -> useCreateEquipment.onSuccess -> toast.
    await expect(page.getByText("Equipamento criado com sucesso.")).toBeVisible();
  });

  test("nome vazio reprova na validação Zod (pt-BR) e não envia", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/equipment");

    await page.getByRole("button", { name: "Novo equipamento" }).click();
    await page.getByRole("button", { name: "Criar equipamento" }).click();

    await expect(page.getByText("Nome é obrigatório")).toBeVisible();
    await expect(page.getByText("Equipamento criado com sucesso.")).toHaveCount(0);
  });
});
