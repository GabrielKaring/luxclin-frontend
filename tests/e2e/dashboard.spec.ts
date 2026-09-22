import { expect, test } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { blockProxy } from "./fixtures/proxy-mock";
import { CLINIC_TIMEZONE } from "./stub/fixtures";

function clinicToday(): string {
  const label = new Date().toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    timeZone: CLINIC_TIMEZONE,
  });

  return label.charAt(0).toUpperCase() + label.slice(1);
}

test.describe("dashboard", () => {
  test("a tela responde sem o BFF e oferece nova tentativa dos indicadores", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await blockProxy(page);

    await page.goto("/dashboard");

    await expect(
      page.getByRole("heading", { name: /^(Bom dia|Boa tarde|Boa noite), Admin$/, level: 1 }),
    ).toBeVisible();
    await expect.soft(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect.soft(page.getByText(clinicToday(), { exact: false })).toBeVisible();
    await expect
      .soft(page.getByRole("link", { name: "Novo agendamento" }))
      .toHaveAttribute("href", "/appointments");
    await expect(
      page.getByRole("heading", { name: "Não foi possível carregar os indicadores da clínica" }),
    ).toBeVisible();

    await page.unroute("**/api/proxy/**");
    await page.getByRole("button", { name: "Tentar novamente" }).click();

    await expect(page.getByText("Agendamentos hoje", { exact: true })).toBeVisible();
    await expect.soft(page.getByText(/· \d+ agendamentos? hoje$/)).toBeVisible();
    await expect.soft(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(
      page.getByRole("heading", { name: "Não foi possível carregar os indicadores da clínica" }),
    ).toHaveCount(0);
  });

  test("fuso da clínica que o servidor não conhece não derruba a tela: o cabeçalho ainda abre", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin", fault: "clinic-timezone-unknown" });

    await page.goto("/dashboard");

    await expect(page.getByRole("heading", { name: /, Admin$/, level: 1 })).toBeVisible();
    await expect.soft(page.getByText(/\d{2} de [a-zç]+/)).toBeVisible();
    await expect.soft(page.getByText("Agendamentos hoje", { exact: true })).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Shell privado — sidebar, identidade e navegação
// ---------------------------------------------------------------------------

test.describe("shell privado", () => {
  test("a sidebar exibe os grupos e o usuário da sessão, e o cabeçalho não oferece busca", async ({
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

    const header = page.getByRole("banner");
    await expect(header).toBeVisible();
    await expect.soft(header.getByRole("textbox")).toHaveCount(0);
    await expect.soft(header.getByRole("searchbox")).toHaveCount(0);
    await expect.soft(header.getByText("Buscar", { exact: false })).toHaveCount(0);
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
    await expect.soft(page.getByText("Agendamentos hoje", { exact: true })).toHaveCount(0);
    await expect.soft(page.getByRole("link", { name: "Novo agendamento" })).toHaveCount(0);
    await expect(page.getByRole("complementary")).toHaveCount(0);
  });
});
