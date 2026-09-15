import { expect, test } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";

test.describe("salas & recursos — abas", () => {
  test("endereço da aba de equipamentos abre o painel de equipamentos e sobrevive ao recarregar", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/rooms?tab=equipment");

    await expect(page.getByRole("tab", { name: /Equipamentos/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(page.getByRole("cell", { name: "Laser CO2" })).toBeVisible();
    await expect.soft(page.getByRole("button", { name: "Novo Equipamento" })).toBeVisible();
    await expect.soft(page.getByRole("button", { name: "Nova Sala" })).toHaveCount(0);

    await page.reload();

    await expect(page).toHaveURL(/\/rooms\?tab=equipment$/);
    await expect(page.getByRole("tab", { name: /Equipamentos/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(page.getByRole("cell", { name: "Laser CO2" })).toBeVisible();
  });

  test("trocar de aba troca painel, rótulo da ação e endereço sem empilhar histórico", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/dashboard");
    await page.getByRole("complementary").getByRole("link", { name: "Salas & Recursos" }).click();

    await expect(page).toHaveURL(/\/rooms$/);
    await expect(page.getByRole("heading", { name: "Salas & Recursos" })).toBeVisible();
    await expect.soft(page.getByRole("tab", { name: /^Salas\s*1$/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect.soft(page.getByRole("tab", { name: /^Equipamentos\s*1$/ })).toBeVisible();
    await expect.soft(page.getByText("1 sala · 1 equipamento")).toBeVisible();
    await expect.soft(page.getByRole("button", { name: "Nova Sala" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Sala 1" })).toBeVisible();

    await page.getByRole("tab", { name: /Equipamentos/ }).click();

    await expect(page).toHaveURL(/\/rooms\?tab=equipment$/);
    await expect(page.getByRole("cell", { name: "Laser CO2" })).toBeVisible();
    await expect.soft(page.getByRole("button", { name: "Novo Equipamento" })).toBeVisible();
    await expect.soft(page.getByRole("button", { name: "Nova Sala" })).toHaveCount(0);
    await expect.soft(page.getByRole("heading", { name: "Sala 1" })).toHaveCount(0);

    await page.goBack();

    await expect(page).toHaveURL(/\/dashboard$/);
  });
});
