import { expect, test, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { CLINIC_DASHBOARD } from "./stub/fixtures";

type InactivePayload = { type: string; id: string; name: string };

const BANNER_TITLE = "Recurso desativado com atendimento marcado";

async function stubInactiveResources(page: Page, resources: InactivePayload[]): Promise<void> {
  await page.route(
    (url) => url.pathname === "/api/proxy/api/v1/dashboard",
    async (route) => {
      if (route.request().method() !== "GET") return route.fallback();

      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: { ...CLINIC_DASHBOARD, inactive_resources: resources } }),
      });
    },
  );
}

test.describe("aviso de recurso desativado no painel da clínica", () => {
  test("o aviso nomeia cada recurso desativado com o seu tipo", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });

    await page.goto("/dashboard");

    const banner = page.getByText(BANNER_TITLE, { exact: true }).locator("..");

    await expect(banner).toBeVisible();
    await expect.soft(banner).toContainText("Sala 1 (sala)");
    await expect.soft(banner).toContainText("Laser CO2 (equipamento)");
    await expect.soft(banner).toContainText("Ainda há atendimento marcado para:");
    await expect.soft(page.getByText("Agendamentos hoje", { exact: true })).toBeVisible();
  });

  test("sem recurso desativado o painel aparece sem o aviso", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await stubInactiveResources(page, []);

    await page.goto("/dashboard");

    await expect(page.getByText("Agendamentos hoje", { exact: true })).toBeVisible();
    await expect.soft(page.getByText(BANNER_TITLE, { exact: true })).toHaveCount(0);
    await expect.soft(page.getByText("Ainda há atendimento marcado para:")).toHaveCount(0);
    await expect.soft(page.getByText("Procedimentos realizados", { exact: true })).toBeVisible();
  });

  test("procedimento desativado e tipo fora do contrato mantêm o nome no aviso", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await stubInactiveResources(page, [
      { type: "procedure", id: "1e2d3c4b-0000-4000-8000-000000000001", name: "Peeling químico" },
      { type: "cadeira", id: "1e2d3c4b-0000-4000-8000-000000000002", name: "Cadeira 7" },
    ]);

    await page.goto("/dashboard");

    const banner = page.getByText(BANNER_TITLE, { exact: true }).locator("..");

    await expect(banner).toBeVisible();
    await expect.soft(banner).toContainText("Peeling químico (procedimento)");
    await expect.soft(banner).toContainText("Cadeira 7 (recurso)");
    await expect.soft(banner).not.toContainText("undefined");
  });
});
