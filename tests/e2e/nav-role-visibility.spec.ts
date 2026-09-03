import { expect, test, type BrowserContext, type Locator, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import type { Role } from "./stub/fixtures";

const sidebar = (page: Page): Locator => page.getByRole("complementary");

const navItem = (page: Page, label: string): Locator =>
  sidebar(page).getByRole("link", { name: label, exact: true });

const groupHeading = (page: Page, label: string): Locator =>
  sidebar(page).getByText(label, { exact: true });

async function openDashboardAs(
  page: Page,
  context: BrowserContext,
  role: Role,
): Promise<void> {
  await seedAuth(context, { role });
  await page.goto("/dashboard");
}

const MANAGEMENT_ONLY_ITEMS = [
  "Profissionais",
  "Salas & Recursos",
  "Equipamentos",
] as const;

const PRIVILEGED: Role[] = ["admin", "owner"];
const NON_PRIVILEGED: Role[] = ["receptionist", "professional"];

// ---------------------------------------------------------------------------
// Itens restritos à gestão
// ---------------------------------------------------------------------------

test.describe("itens restritos à gestão", () => {
  for (const role of PRIVILEGED) {
    for (const label of MANAGEMENT_ONLY_ITEMS) {
      test(`${role} vê o item ${label}`, async ({ page, context }) => {
        await openDashboardAs(page, context, role);

        await expect(navItem(page, label)).toBeVisible();
      });
    }
  }

  for (const role of NON_PRIVILEGED) {
    for (const label of MANAGEMENT_ONLY_ITEMS) {
      test(`${role} não vê o item ${label}`, async ({ page, context }) => {
        await openDashboardAs(page, context, role);

        await expect(navItem(page, label)).toHaveCount(0);
      });
    }
  }
});

// ---------------------------------------------------------------------------
// Grupo que perdeu todos os itens não é renderizado
// ---------------------------------------------------------------------------

test.describe("grupos sem item visível", () => {
  test("recepcionista não recebe o cabeçalho GESTÃO órfão", async ({ page, context }) => {
    await openDashboardAs(page, context, "receptionist");

    await expect(groupHeading(page, "GESTÃO")).toHaveCount(0);
  });

  test("GESTÃO sobrevive para o profissional, que ainda tem Comissões ali", async ({
    page,
    context,
  }) => {
    await openDashboardAs(page, context, "professional");

    await expect(groupHeading(page, "GESTÃO")).toBeVisible();
  });

  test("OPERAÇÃO segue visível para a recepcionista, que não tem gating", async ({
    page,
    context,
  }) => {
    await openDashboardAs(page, context, "receptionist");

    await expect(groupHeading(page, "OPERAÇÃO")).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Configurações: a conta é de todo mundo, a clínica é da gestão
// ---------------------------------------------------------------------------

test.describe("item de configurações", () => {
  for (const role of NON_PRIVILEGED) {
    test(`${role} chega em configurações pelo menu e cai na própria conta`, async ({
      page,
      context,
    }) => {
      await openDashboardAs(page, context, role);

      await expect(groupHeading(page, "AJUSTES")).toBeVisible();
      await expect(navItem(page, "Configurações")).toHaveAttribute("href", "/settings");

      await navItem(page, "Configurações").click();

      await expect(page).toHaveURL(/\/settings$/);
      // O link não pode levar a uma tela que só recusa: quem não administra a
      // clínica vai lá justamente para trocar a própria senha.
      await expect(page.getByRole("heading", { name: "Trocar minha senha" })).toBeVisible();
    });
  }
});

// ---------------------------------------------------------------------------
// Financeiro: rótulo e alcance
// ---------------------------------------------------------------------------

test.describe("item de comissões", () => {
  for (const role of ["admin", "owner", "professional"] as Role[]) {
    test(`${role} vê o item Comissões`, async ({ page, context }) => {
      await openDashboardAs(page, context, role);

      await expect(navItem(page, "Comissões")).toBeVisible();
    });
  }

  test("recepcionista não vê o item Comissões", async ({ page, context }) => {
    await openDashboardAs(page, context, "receptionist");

    await expect(navItem(page, "Comissões")).toHaveCount(0);
  });

  test("Comissões aponta para o financeiro", async ({ page, context }) => {
    await openDashboardAs(page, context, "admin");

    await expect(navItem(page, "Comissões")).toHaveAttribute("href", "/financial");
  });

  for (const role of ["admin", "owner", "professional", "receptionist"] as Role[]) {
    test(`o rótulo Repasses não existe mais no menu de ${role}`, async ({ page, context }) => {
      await openDashboardAs(page, context, role);

      await expect(sidebar(page).getByText("Repasses")).toHaveCount(0);
    });
  }
});

// ---------------------------------------------------------------------------
// Equipamentos deixa de ser uma tela inalcançável
// ---------------------------------------------------------------------------

test.describe("item de agenda", () => {
  test("o profissional perde a Agenda e mantém os destinos que consegue abrir", async ({
    page,
    context,
  }) => {
    await openDashboardAs(page, context, "professional");

    await expect(navItem(page, "Pacientes")).toBeVisible();
    await expect.soft(navItem(page, "Agenda")).toHaveCount(0);
    await expect.soft(sidebar(page).getByText("Agenda", { exact: true })).toHaveCount(0);
    await expect.soft(navItem(page, "Dashboard")).toBeVisible();
    await expect.soft(navItem(page, "Dashboard")).toHaveAttribute("href", "/dashboard");
  });

  test("a recepcionista vê a Agenda e chega na grade por ela", async ({ page, context }) => {
    await openDashboardAs(page, context, "receptionist");

    await expect(navItem(page, "Agenda")).toBeVisible();
    await expect.soft(navItem(page, "Dashboard")).toBeVisible();

    await navItem(page, "Agenda").click();

    await expect(page).toHaveURL(/\/appointments(\?|$)/);
    await expect(page.getByRole("heading", { name: "Agenda" })).toBeVisible();
  });
});

test.describe("item de equipamentos", () => {
  test("Equipamentos aponta para a tela de equipamentos", async ({ page, context }) => {
    await openDashboardAs(page, context, "admin");

    await expect(navItem(page, "Equipamentos")).toHaveAttribute("href", "/equipment");
  });

  test("clicar em Equipamentos abre a tela de equipamentos", async ({ page, context }) => {
    await openDashboardAs(page, context, "admin");

    await navItem(page, "Equipamentos").click();

    await expect(page).toHaveURL(/\/equipment$/);
    // Conteúdo do EQUIPMENT do stub: a rota renderizou, não só trocou a URL.
    await expect(page.getByRole("cell", { name: "Laser CO2" })).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// A gestão não perde nada com o recorte
// ---------------------------------------------------------------------------

const FULL_MENU = [
  "Dashboard",
  "Agenda",
  "Pacientes",
  "Procedimentos",
  "Comissões",
  "Profissionais",
  "Salas & Recursos",
  "Equipamentos",
  "Configurações",
] as const;

test.describe("menu completo da gestão", () => {
  for (const role of PRIVILEGED) {
    test(`${role} continua vendo todos os itens do menu`, async ({ page, context }) => {
      await openDashboardAs(page, context, role);

      for (const label of FULL_MENU) {
        await expect(navItem(page, label)).toBeVisible();
      }
    });
  }

  for (const role of PRIVILEGED) {
    test(`${role} mantém os três grupos do menu`, async ({ page, context }) => {
      await openDashboardAs(page, context, role);

      await expect(groupHeading(page, "OPERAÇÃO")).toBeVisible();
      await expect(groupHeading(page, "GESTÃO")).toBeVisible();
      await expect(groupHeading(page, "AJUSTES")).toBeVisible();
    });
  }
});
