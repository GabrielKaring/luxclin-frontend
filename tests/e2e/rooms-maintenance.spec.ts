import { expect, test } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { trackWrites } from "./fixtures/requests";
import { IDS } from "./stub/fixtures";

const MAINTENANCE_PATH = "/api/proxy/api/v1/maintenance-windows";

test.describe("salas e equipamentos — manutenções", () => {
  test("a aba lista as paradas no fuso da clínica e cancelar envia o DELETE só da parada confirmada", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const writes = trackWrites(page, MAINTENANCE_PATH);
    await page.goto("/rooms?tab=maintenance");

    await expect(page.getByRole("tab", { name: "Manutenções" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect.soft(page.getByRole("button", { name: "Agendar manutenção" })).toHaveCount(1);
    await expect.soft(page.getByRole("button", { name: "Nova sala" })).toHaveCount(0);

    const table = page.getByRole("table", { name: "Manutenções da clínica" });
    const room = table.getByRole("row", { name: /Sala 1/ });
    const equipment = table.getByRole("row", { name: /Laser CO2/ });

    await expect(room.getByRole("cell")).toHaveText([
      "Sala 1Sala",
      "25/05/2030, 08:00",
      "28/05/2030, 18:00",
      "Pintura das paredes",
      "Agendada",
      "",
    ]);
    await expect.soft(equipment.getByRole("cell")).toHaveText([
      "Laser CO2Equipamento",
      "10/01/2026, 08:00",
      "12/01/2026, 18:00",
      "—",
      "Encerrada",
      "",
    ]);

    await page.getByRole("button", { name: "Cancelar manutenção de Sala 1", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("A parada de Sala 1 é removida");
    await dialog.getByRole("button", { name: "Voltar" }).click();
    await expect(dialog).toHaveCount(0);
    expect.soft(writes).toEqual([]);

    await page.getByRole("button", { name: "Cancelar manutenção de Sala 1", exact: true }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Cancelar manutenção" }).click();

    await expect(page.getByText("Manutenção cancelada.")).toBeVisible();
    await expect.soft(page.getByRole("dialog")).toHaveCount(0);
    expect(writes).toEqual([`DELETE ${MAINTENANCE_PATH}/${IDS.maintenanceRoom}`]);
  });

  test("agendar pela aba de salas barra o fim antes do início e envia o recurso escolhido com o horário local", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const sent: unknown[] = [];
    page.on("request", (request) => {
      if (request.method() !== "POST") return;
      if (new URL(request.url()).pathname !== MAINTENANCE_PATH) return;
      sent.push(request.postDataJSON());
    });
    await page.goto("/rooms");

    await page.getByRole("button", { name: "Agendar manutenção" }).click();
    const drawer = page.getByRole("dialog");
    await expect(drawer.getByLabel("Sala *")).toContainText("Sala 1");

    await drawer.getByLabel("Tipo de recurso *").selectOption("equipment");
    await drawer.getByLabel("Equipamento *").selectOption({ label: "Laser CO2" });
    await drawer.getByLabel("Início *").fill("2030-06-01T10:00");
    await drawer.getByLabel("Fim *").fill("2030-06-01T09:30");
    await drawer.getByRole("button", { name: "Agendar manutenção" }).click();

    await expect(drawer.getByText("O fim precisa ser depois do início")).toBeVisible();
    expect.soft(sent).toEqual([]);

    await drawer.getByLabel("Fim *").fill("2030-06-01T12:00");
    await drawer.getByRole("button", { name: "Agendar manutenção" }).click();

    await expect(page.getByText("Manutenção agendada.")).toBeVisible();
    await expect.soft(page.getByRole("dialog")).toHaveCount(0);
    expect(sent).toEqual([
      {
        maintainable_type: "equipment",
        maintainable_id: IDS.equipment,
        starts_at: "2030-06-01T10:00",
        ends_at: "2030-06-01T12:00",
        notes: null,
      },
    ]);
  });
});
