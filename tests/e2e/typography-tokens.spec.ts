import { expect, test } from "@playwright/test";
import { cn } from "@/shared/lib/utils";
import { seedAuth } from "./fixtures/auth";
import { IDS } from "./stub/fixtures";

test.describe("escala tipográfica aplicada", () => {
  test("a aba de salas renderiza no corpo pequeno do token", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/rooms");

    const tab = page.getByRole("tab", { name: /^Salas/ });

    await expect(tab).toBeVisible();
    await expect(tab).toHaveCSS("font-size", "13px");
  });

  test("o item ativo do portal renderiza no corpo pequeno em telas largas", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "client" });
    await page.goto("/portal");

    const nav = page.getByRole("navigation", { name: "Navegação do portal" });
    const active = nav.getByRole("link", { name: "Início" });

    await expect(active).toHaveAttribute("aria-current", "page");
    await expect.soft(active).toHaveCSS("font-size", "13px");
    await expect.soft(nav.getByRole("link", { name: "Histórico" })).toHaveCSS(
      "font-size",
      "13px",
    );
  });

  test("a nota clínica da sessão renderiza no corpo pequeno do token", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto(`/patients/${IDS.client}/records`);

    const note = page.getByText("Sessão inicial de limpeza de pele.", { exact: true });

    await expect(note).toBeVisible();
    await expect(note).toHaveCSS("font-size", "13px");
  });

  test("o merge de classes preserva o token de tamanho e resolve o conflito pelo último", () => {
    expect(cn("text-caption", "text-neutral-400").split(" ").sort()).toEqual([
      "text-caption",
      "text-neutral-400",
    ]);
    expect.soft(cn("text-h2", "text-sm")).toBe("text-sm");
    expect.soft(cn("text-sm", "text-h2")).toBe("text-h2");
    expect.soft(cn("tracking-brand", "tracking-tight")).toBe("tracking-tight");
  });
});
