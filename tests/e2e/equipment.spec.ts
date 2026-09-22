import { expect, test, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { apiError, mockProxy } from "./fixtures/proxy-mock";
import { trackWrites } from "./fixtures/requests";
import { EQUIPMENT, IDS } from "./stub/fixtures";

const EQUIPMENT_PATH = "/api/proxy/api/v1/equipment";

async function serveEquipment(
  page: Page,
  items: () => Record<string, unknown>[],
): Promise<void> {
  await page.route(
    (url) => url.pathname === EQUIPMENT_PATH,
    async (route) => {
      if (route.request().method() !== "GET") return route.fallback();
      const data = items();
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data,
          meta: { current_page: 1, last_page: 1, per_page: 15, total: data.length },
        }),
      });
    },
  );
}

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
  test("criar equipamento envia a sala escolhida no corpo e exibe o toast de sucesso", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const payloads: Record<string, unknown>[] = [];

    page.on("request", (req) => {
      if (req.method() !== "POST") return;
      if (new URL(req.url()).pathname !== EQUIPMENT_PATH) return;
      payloads.push(req.postDataJSON() as Record<string, unknown>);
    });
    await page.goto("/equipment");

    await page.getByRole("button", { name: "Novo equipamento" }).click();
    await page.getByLabel("Nome *").fill("Ultrassom");
    await page.getByLabel("Modelo").fill("US-500");
    await page.getByLabel("Sala (opcional)").click();
    await page.getByRole("option", { name: "Sala 1" }).click();
    await page.getByRole("button", { name: "Criar equipamento" }).click();

    await expect(page.getByText("Equipamento criado com sucesso.")).toBeVisible();
    expect(payloads).toEqual([
      {
        name: "Ultrassom",
        model: "US-500",
        serial_number: null,
        room_id: IDS.room,
      },
    ]);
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

test.describe("equipamentos — chave de ativo e exclusão", () => {
  test("a chave de ativo alterna pelas rotas de inativar e reativar do equipamento", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    let isActive = true;

    page.on("request", (req) => {
      if (req.method() !== "POST") return;
      const { pathname } = new URL(req.url());
      if (pathname.endsWith("/deactivate")) isActive = false;
      if (pathname.endsWith("/activate")) isActive = true;
    });
    await serveEquipment(page, () => [{ ...EQUIPMENT[0], is_active: isActive }]);

    const writes = trackWrites(page, EQUIPMENT_PATH);
    await page.goto("/equipment");

    const chave = page.getByRole("switch", { name: "Equipamento ativo: Laser CO2" });
    await expect(chave).toHaveAttribute("aria-checked", "true");

    await chave.click();

    await expect(page.getByText("Equipamento inativado com sucesso.")).toBeVisible();
    await expect.soft(chave).toHaveAttribute("aria-checked", "false");
    expect(writes).toEqual([`POST ${EQUIPMENT_PATH}/${IDS.equipment}/deactivate`]);

    await chave.click();

    await expect(page.getByText("Equipamento reativado com sucesso.")).toBeVisible();
    await expect.soft(chave).toHaveAttribute("aria-checked", "true");
    expect(writes).toEqual([
      `POST ${EQUIPMENT_PATH}/${IDS.equipment}/deactivate`,
      `POST ${EQUIPMENT_PATH}/${IDS.equipment}/activate`,
    ]);
  });

  test("a lixeira só exclui depois de confirmar, e o equipamento excluído sai da lista", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    let deleted = false;

    page.on("request", (req) => {
      const { pathname } = new URL(req.url());
      if (req.method() === "DELETE" && pathname === `${EQUIPMENT_PATH}/${IDS.equipment}`) {
        deleted = true;
      }
    });
    await serveEquipment(page, () => (deleted ? [] : [EQUIPMENT[0]]));

    const writes = trackWrites(page, EQUIPMENT_PATH);
    await page.goto("/equipment");

    await page.getByRole("button", { name: "Excluir Laser CO2" }).click();

    const dialogo = page.getByRole("dialog");
    await expect(dialogo.getByRole("heading", { name: "Excluir equipamento" })).toBeVisible();
    await expect
      .soft(dialogo)
      .toContainText("sai do cadastro e deixa de aparecer nos procedimentos que o exigem");

    await dialogo.getByRole("button", { name: "Voltar" }).click();

    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(writes).toEqual([]);

    await page.getByRole("button", { name: "Excluir Laser CO2" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Excluir", exact: true }).click();

    await expect(page.getByText("Equipamento excluído com sucesso.")).toBeVisible();
    await expect.soft(page.getByRole("dialog")).toHaveCount(0);
    expect(writes).toEqual([`DELETE ${EQUIPMENT_PATH}/${IDS.equipment}`]);

    await expect(page.getByRole("cell", { name: "Laser CO2", exact: true })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Nenhum equipamento cadastrado" })).toBeVisible();
  });
});
