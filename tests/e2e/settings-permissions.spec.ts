import { randomUUID } from "node:crypto";
import { expect, test, type Locator, type Page, type Route } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { apiError } from "./fixtures/proxy-mock";
import { PERMISSION_MODULES, ROLE_PERMISSIONS } from "./stub/fixtures";

const MATRIX_URL = "/settings?section=permissions";

const ROLE_COLUMNS = [
  ["owner", "Proprietário"],
  ["admin", "Administrador"],
  ["professional", "Profissional"],
  ["receptionist", "Recepcionista"],
] as const;

const RECEPTIONIST_PUT = "/api/proxy/api/v1/settings/permissions/receptionist";

const OUTSIDE_MATRIX = "A permissão informada não faz parte da matriz de permissões da equipe.";

const matrix = (page: Page): Locator => page.getByRole("table", { name: "Permissões por papel" });

const cell = (page: Page, permission: string, role: string): Locator =>
  matrix(page).getByRole("checkbox", { name: `${permission}: ${role}`, exact: true });

const saveButton = (page: Page, role: string): Locator =>
  page.getByRole("button", { name: `Salvar permissões de ${role}`, exact: true });

const sidebarLink = (page: Page, label: string): Locator =>
  page.getByRole("complementary").getByRole("link", { name: label, exact: true });

async function refuseReceptionistSave(
  page: Page,
  status: number,
  body: (sent: string[]) => unknown,
): Promise<void> {
  await page.route(
    (url) => url.pathname === RECEPTIONIST_PUT,
    async (route: Route) => {
      const { permissions } = route.request().postDataJSON() as { permissions: string[] };
      await route.fulfill({
        status,
        contentType: "application/json",
        body: JSON.stringify(body(permissions)),
      });
    },
  );
}

async function editReceptionist(page: Page): Promise<void> {
  await page.goto(MATRIX_URL);
  await cell(page, "Ver relatórios financeiros", "Recepcionista").check();
  await saveButton(page, "Recepcionista").click();
}

test.describe("matriz de permissões da equipe", () => {
  test("mostra módulos, permissões e papéis na ordem e com os rótulos da API, cada célula com o valor atual do papel", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "owner" });
    await page.goto(MATRIX_URL);

    await expect(matrix(page).getByRole("columnheader")).toHaveText([
      "Permissão",
      ...ROLE_COLUMNS.map(([, label]) => label),
    ]);
    await expect(matrix(page).getByRole("rowheader")).toHaveText(
      PERMISSION_MODULES.flatMap((module) => [
        module.label,
        ...module.permissions.map((permission) => permission.label),
      ]),
    );

    const expected = Object.fromEntries(
      ROLE_COLUMNS.flatMap(([role, label]) =>
        PERMISSION_MODULES.flatMap((module) =>
          module.permissions.map((permission) => [
            `${permission.label}: ${label}`,
            ROLE_PERMISSIONS[role].includes(permission.key) ? "true" : "false",
          ]),
        ),
      ),
    );
    const rendered = await matrix(page)
      .getByRole("checkbox")
      .evaluateAll((boxes) =>
        Object.fromEntries(
          boxes.map((box) => [box.getAttribute("aria-label"), box.getAttribute("aria-checked")]),
        ),
      );
    expect(rendered).toEqual(expected);
  });

  test("o proprietário vem travado, marcado como não editável e sem botão de salvar", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "owner" });
    await page.goto(MATRIX_URL);

    await expect(cell(page, "Ver pacientes", "Administrador")).toBeEnabled();
    await expect(cell(page, "Ver pacientes", "Proprietário")).toBeDisabled();
    await expect
      .soft(cell(page, "Gerenciar as permissões da equipe", "Proprietário"))
      .toBeDisabled();
    await expect.soft(matrix(page).getByText("Não editável", { exact: true })).toHaveCount(1);
    await expect.soft(saveButton(page, "Administrador")).toBeVisible();
    await expect(saveButton(page, "Proprietário")).toHaveCount(0);
  });

  test("salvar o próprio papel envia a lista marcada, confirma e tira do menu o que foi revogado sem recarregar", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin", session: randomUUID() });
    const sent: { path: string; body: unknown }[] = [];
    page.on("request", (request) => {
      if (request.method() !== "PUT") return;
      const { pathname } = new URL(request.url());
      if (pathname.startsWith("/api/proxy/api/v1/settings/permissions/")) {
        sent.push({ path: pathname, body: request.postDataJSON() });
      }
    });
    await page.goto(MATRIX_URL);
    await expect(sidebarLink(page, "Recomendações")).toBeVisible();

    await cell(page, "Ver análises e recomendações", "Administrador").uncheck();
    await saveButton(page, "Administrador").click();

    await expect(page.getByText("Permissões de Administrador salvas.")).toBeVisible();
    await expect(sidebarLink(page, "Recomendações")).toHaveCount(0);
    await expect.soft(sidebarLink(page, "Salas e equipamentos")).toBeVisible();
    expect(sent).toHaveLength(1);
    expect(sent[0].path).toBe("/api/proxy/api/v1/settings/permissions/admin");
    const { permissions } = sent[0].body as { permissions: string[] };
    expect([...permissions].sort()).toEqual(
      ROLE_PERMISSIONS.admin.filter((key) => key !== "analytics.view").sort(),
    );
  });

  test("salvar o próprio papel sem ver pacientes nem acesso total ao prontuário recorta a lista de pacientes aos atendidos", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin", session: randomUUID() });
    await page.goto(MATRIX_URL);

    await cell(page, "Ver pacientes", "Administrador").uncheck();
    await cell(page, "Acessar e alterar o prontuário de qualquer profissional", "Administrador").uncheck();
    await saveButton(page, "Administrador").click();
    await expect(page.getByText("Permissões de Administrador salvas.")).toBeVisible();

    await page.goto("/patients");

    const patients = page.getByRole("table", { name: "Pacientes" });
    await expect(patients.getByText("Paciente E2E", { exact: true })).toBeVisible();
    await expect(patients.getByText("Paciente Inativo E2E", { exact: true })).toHaveCount(0);
  });

  test("depois de salvar um papel, voltar à Equipe relê o perfil de quem está logado", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "owner", session: randomUUID() });
    let profileReads = 0;
    page.on("request", (request) => {
      if (new URL(request.url()).pathname === "/api/proxy/api/v1/me") profileReads += 1;
    });
    const sections = page.getByRole("navigation", { name: "Seções das configurações" });

    await page.goto("/settings?section=team");
    await expect.poll(() => profileReads).toBe(1);

    await sections.getByRole("button", { name: "Permissões" }).click();
    await cell(page, "Ver relatórios financeiros", "Recepcionista").check();
    await saveButton(page, "Recepcionista").click();
    await expect(page.getByText("Permissões de Recepcionista salvas.")).toBeVisible();

    await sections.getByRole("button", { name: "Equipe" }).click();

    await expect(page.getByRole("table", { name: "Usuários da clínica" })).toBeVisible();
    await expect.poll(() => profileReads).toBe(2);
  });

  test("o 422 de um item da lista aparece na célula da permissão enviada naquela posição", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "owner" });
    await refuseReceptionistSave(page, 422, (sent) =>
      apiError("VALIDATION_ERROR", "Os dados fornecidos são inválidos.", {
        [`permissions.${sent.indexOf("patients.view")}`]: [OUTSIDE_MATRIX],
      }),
    );

    await editReceptionist(page);

    const refused = cell(page, "Ver pacientes", "Recepcionista");
    await expect(refused).toHaveAttribute("aria-invalid", "true");
    await expect(refused).toHaveAccessibleDescription(OUTSIDE_MATRIX);
    await expect(matrix(page).getByRole("alert")).toHaveText(
      "Recepcionista não foi salvo: 1 permissão com erro.",
    );
    await expect.soft(matrix(page).getByText(OUTSIDE_MATRIX)).toHaveCount(1);
  });

  test("o 422 da lista inteira aparece junto do salvar do papel", async ({ page, context }) => {
    await seedAuth(context, { role: "owner" });
    await refuseReceptionistSave(page, 422, () =>
      apiError("VALIDATION_ERROR", "Os dados fornecidos são inválidos.", {
        permissions: ["O campo permissions deve ser uma lista."],
      }),
    );

    await editReceptionist(page);

    const saveCell = matrix(page).getByRole("cell").filter({ has: saveButton(page, "Recepcionista") });
    await expect(saveCell).toContainText("O campo permissions deve ser uma lista.");
    await expect.soft(matrix(page).locator("[aria-invalid=true]")).toHaveCount(0);
  });

  test("o 403 ao salvar avisa que o perfil não pode alterar as permissões", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "owner" });
    await refuseReceptionistSave(page, 403, () => apiError("FORBIDDEN", "Acesso negado."));

    await editReceptionist(page);

    await expect(
      page.getByText("Seu perfil não pode alterar as permissões da equipe.", { exact: true }),
    ).toBeVisible();
    await expect.soft(page.getByText("Permissões de Recepcionista salvas.")).toHaveCount(0);
  });
});
