import { expect, test } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";

test.describe("salas e equipamentos — abas", () => {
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
    await expect(page.getByRole("cell", { name: "Laser CO2", exact: true })).toBeVisible();
    await expect.soft(page.getByRole("button", { name: "Novo equipamento" })).toBeVisible();
    await expect.soft(page.getByRole("button", { name: "Nova sala" })).toHaveCount(0);

    await page.reload();

    await expect(page).toHaveURL(/\/rooms\?tab=equipment$/);
    await expect(page.getByRole("tab", { name: /Equipamentos/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(page.getByRole("cell", { name: "Laser CO2", exact: true })).toBeVisible();
  });

  test("trocar de aba troca painel, rótulo da ação e endereço sem empilhar histórico", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/dashboard");
    await page.getByRole("complementary").getByRole("link", { name: "Salas e equipamentos" }).click();

    await expect(page).toHaveURL(/\/rooms$/);
    await expect(page.getByRole("heading", { name: "Salas e equipamentos" })).toBeVisible();
    await expect.soft(page.getByRole("tab", { name: /^Salas\s*1$/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect.soft(page.getByRole("tab", { name: /^Equipamentos\s*1$/ })).toBeVisible();
    await expect.soft(page.getByText("1 sala · 1 equipamento")).toBeVisible();
    await expect.soft(page.getByRole("button", { name: "Nova sala" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Sala 1" })).toBeVisible();

    await page.getByRole("tab", { name: /Equipamentos/ }).click();

    await expect(page).toHaveURL(/\/rooms\?tab=equipment$/);
    await expect(page.getByRole("cell", { name: "Laser CO2", exact: true })).toBeVisible();
    await expect.soft(page.getByRole("button", { name: "Novo equipamento" })).toBeVisible();
    await expect.soft(page.getByRole("button", { name: "Nova sala" })).toHaveCount(0);
    await expect.soft(page.getByRole("heading", { name: "Sala 1" })).toHaveCount(0);

    await page.goBack();

    await expect(page).toHaveURL(/\/dashboard$/);
  });

  test("a tela nomeia salas e equipamentos no título, no cabeçalho e no menu, sem cortar o rótulo ativo", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/rooms");

    await expect(page).toHaveTitle("Salas e equipamentos · Luxclin");
    await expect
      .soft(page.getByRole("heading", { name: "Salas e equipamentos", level: 1 }))
      .toBeVisible();

    const navLabel = page
      .getByRole("complementary")
      .getByRole("link", { name: "Salas e equipamentos", exact: true })
      .getByText("Salas e equipamentos", { exact: true });

    await expect(navLabel).toHaveText("Salas e equipamentos");

    const overflow = await navLabel.evaluate(
      (span) => span.scrollWidth - span.clientWidth,
    );

    expect(overflow).toBeLessThanOrEqual(0);
  });
});
