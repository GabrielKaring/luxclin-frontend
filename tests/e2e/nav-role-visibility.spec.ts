import { expect, test, type BrowserContext, type Locator, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { ROLE_PERMISSIONS, type Fault, type Role } from "./stub/fixtures";

const sidebar = (page: Page): Locator => page.getByRole("complementary");

const menuLinks = (page: Page): Locator => sidebar(page).getByRole("navigation").getByRole("link");

const navItem = (page: Page, label: string): Locator =>
  sidebar(page).getByRole("link", { name: label, exact: true });

const groupHeading = (page: Page, label: string): Locator =>
  sidebar(page).getByText(label, { exact: true });

async function openDashboard(
  page: Page,
  context: BrowserContext,
  opts: { role: Role; permissions?: readonly string[]; fault?: Fault },
): Promise<void> {
  await seedAuth(context, opts);
  await page.goto("/dashboard");
}

const FULL_MENU = [
  "Dashboard",
  "Agenda",
  "Pacientes",
  "Procedimentos",
  "Comissões",
  "Profissionais",
  "Salas e equipamentos",
  "Recomendações",
  "Configurações",
];

const DEFAULT_MENU: Record<Exclude<Role, "client">, string[]> = {
  owner: FULL_MENU,
  admin: FULL_MENU,
  professional: ["Dashboard", "Pacientes", "Comissões", "Configurações"],
  receptionist: ["Dashboard", "Agenda", "Pacientes", "Profissionais", "Configurações"],
};

test.describe("menu com as permissões padrão de cada papel", () => {
  for (const [role, labels] of Object.entries(DEFAULT_MENU)) {
    test(`${role} vê exatamente ${labels.join(", ")}`, async ({ page, context }) => {
      await openDashboard(page, context, { role: role as Role });

      await expect(menuLinks(page)).toHaveText(labels);
    });
  }
});

const ITEM_BY_PERMISSION: [permission: string, label: string][] = [
  ["dashboard.view", "Dashboard"],
  ["appointments.view-own", "Dashboard"],
  ["appointments.view-all", "Agenda"],
  ["patients.view", "Pacientes"],
  ["medical-records.view", "Pacientes"],
  ["settings.manage-services", "Procedimentos"],
  ["financial.view-own-commissions", "Comissões"],
  ["financial.view-reports", "Comissões"],
  ["professionals.view", "Profissionais"],
  ["resources.manage", "Salas e equipamentos"],
  ["analytics.view", "Recomendações"],
];

test.describe("item do menu liberado pela permissão, independente do papel", () => {
  for (const [permission, label] of ITEM_BY_PERMISSION) {
    test(`só com ${permission}, o profissional vê ${label} e Configurações`, async ({
      page,
      context,
    }) => {
      await openDashboard(page, context, { role: "professional", permissions: [permission] });

      await expect(menuLinks(page)).toHaveText([label, "Configurações"]);
    });
  }

  test("o owner com a matriz vazia fica só com Configurações, sem os cabeçalhos dos grupos vazios", async ({
    page,
    context,
  }) => {
    await openDashboard(page, context, { role: "owner", permissions: [] });

    await expect(menuLinks(page)).toHaveText(["Configurações"]);
    await expect.soft(groupHeading(page, "OPERAÇÃO")).toHaveCount(0);
    await expect.soft(groupHeading(page, "GESTÃO")).toHaveCount(0);
    await expect.soft(groupHeading(page, "AJUSTES")).toBeVisible();
  });
});

test.describe("clínica sem comissão", () => {
  test("o profissional com relatórios financeiros vê o item Financeiro", async ({
    page,
    context,
  }) => {
    await openDashboard(page, context, {
      role: "professional",
      fault: "clinic-without-commission",
      permissions: [...ROLE_PERMISSIONS.professional, "financial.view-reports"],
    });

    await expect(navItem(page, "Financeiro")).toHaveAttribute("href", "/financial");
    await expect.soft(navItem(page, "Comissões")).toHaveCount(0);
  });

  test("o admin sem relatórios financeiros perde o item, mesmo vendo as próprias comissões", async ({
    page,
    context,
  }) => {
    await openDashboard(page, context, {
      role: "admin",
      fault: "clinic-without-commission",
      permissions: ROLE_PERMISSIONS.admin.filter((key) => key !== "financial.view-reports"),
    });

    await expect(navItem(page, "Profissionais")).toBeVisible();
    await expect(sidebar(page).getByText("Financeiro", { exact: true })).toHaveCount(0);
    await expect.soft(sidebar(page).getByText("Comissões", { exact: true })).toHaveCount(0);
  });
});

test.describe("permissões malformadas no perfil", () => {
  test("perfil sem o campo de permissões abre a tela só com Configurações no menu", async ({
    page,
    context,
  }) => {
    await openDashboard(page, context, { role: "admin", fault: "me-without-permissions" });

    await expect(menuLinks(page)).toHaveText(["Configurações"]);
  });

  test("chave de permissão desconhecida é ignorada sem derrubar o menu", async ({
    page,
    context,
  }) => {
    await openDashboard(page, context, {
      role: "receptionist",
      permissions: ["financial.view-everything", "professionals.view", "*"],
    });

    await expect(menuLinks(page)).toHaveText(["Profissionais", "Configurações"]);
  });
});
