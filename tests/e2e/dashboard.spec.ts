import { expect, test } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { blockProxy } from "./fixtures/proxy-mock";

test.describe("dashboard", () => {
  test("a tela responde sem o BFF e oferece nova tentativa dos indicadores", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await blockProxy(page);

    await page.goto("/dashboard");

    await expect(page.getByRole("heading", { name: "Dashboard", level: 1 })).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Não foi possível carregar os indicadores da clínica" }),
    ).toBeVisible();

    await page.unroute("**/api/proxy/**");
    await page.getByRole("button", { name: "Tentar de novo" }).click();

    await expect(page.getByText("Agendamentos hoje", { exact: true })).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Não foi possível carregar os indicadores da clínica" }),
    ).toHaveCount(0);
  });
});

// ---------------------------------------------------------------------------
// Shell privado — sidebar, identidade e navegação
// ---------------------------------------------------------------------------

test.describe("shell privado", () => {
  test("a sidebar exibe os grupos e o usuário da sessão", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "owner" });
    await page.goto("/dashboard");

    const sidebar = page.getByRole("complementary");

    // Grupos de NAV. `exact` é obrigatório: "GESTÃO" é substring do subtítulo
    // "Gestão de Clínicas" no cabeçalho da sidebar.
    await expect(sidebar.getByText("OPERAÇÃO", { exact: true })).toBeVisible();
    await expect(sidebar.getByText("GESTÃO", { exact: true })).toBeVisible();
    await expect(sidebar.getByText("AJUSTES", { exact: true })).toBeVisible();

    // Rodapé do usuário: nome + rótulo do papel (USERS.owner no stub).
    await expect(sidebar.getByText("Owner E2E")).toBeVisible();
  });

  test("navegar pela sidebar leva às rotas dos itens de menu", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/dashboard");

    const sidebar = page.getByRole("complementary");

    await sidebar.getByRole("link", { name: "Agenda" }).click();
    await expect(page).toHaveURL(/\/appointments$/);

    await sidebar.getByRole("link", { name: "Pacientes" }).click();
    await expect(page).toHaveURL(/\/patients$/);

    await sidebar.getByRole("link", { name: "Configurações" }).click();
    await expect(page).toHaveURL(/\/settings$/);

    await sidebar.getByRole("link", { name: "Dashboard" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
  });
});

// ---------------------------------------------------------------------------
// Separação de área: cliente não entra na área de gestão
// ---------------------------------------------------------------------------

test.describe("gating por papel", () => {
  test("usuário com papel `client` é redirecionado do dashboard para o portal", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "client" });

    // O middleware libera (há sessão); quem barra é o PrivateLayout, pelo papel.
    await page.goto("/dashboard");

    await expect(page).toHaveURL(/\/portal$/);
    await expect(page.getByRole("heading", { name: "Dashboard", level: 1 })).toHaveCount(0);
  });
});
