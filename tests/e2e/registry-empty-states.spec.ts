import { expect, test, type Locator, type Page, type Route } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";

const ROOMS_PATH = "/api/proxy/api/v1/rooms";
const EQUIPMENT_PATH = "/api/proxy/api/v1/equipment";
const PROCEDURES_PATH = "/api/proxy/api/v1/procedures";
const USERS_PATH = "/api/proxy/api/v1/users";

const EMPTY_LIST = {
  data: [],
  meta: { current_page: 1, last_page: 1, per_page: 15, total: 0 },
};

function emptyState(page: Page, title: string): Locator {
  return page.getByRole("heading", { name: title }).locator("..");
}

async function emptyUntilReleased(
  page: Page,
  path: string,
  state: { empty: boolean },
): Promise<void> {
  await page.route(
    (url) => url.pathname === path,
    async (route: Route) => {
      if (state.empty && route.request().method() === "GET") {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(EMPTY_LIST),
        });
        return;
      }
      await route.fallback();
    },
  );
}

test("salas sem cadastro convidam a criar, e a busca sem resultado cita o termo e pode ser limpa", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  const state = { empty: true };
  await emptyUntilReleased(page, ROOMS_PATH, state);

  await page.goto("/rooms");

  const invite = emptyState(page, "Nenhuma sala cadastrada");
  await expect(invite).toContainText(
    "As salas dizem onde cada atendimento acontece, e são elas que a agenda usa para saber o que está livre.",
  );
  await invite.getByRole("button", { name: "Nova sala" }).click();
  await expect(page.getByRole("heading", { name: "Nova sala" })).toBeVisible();

  await page.keyboard.press("Escape");
  state.empty = false;
  await page.reload();
  await expect(page.getByRole("heading", { name: "Sala 1" })).toBeVisible();

  const search = page.getByPlaceholder("Buscar por nome...");
  await search.fill("ressonância");

  const noResult = emptyState(page, "Nenhuma sala encontrada");
  await expect(noResult).toContainText("Nenhuma sala corresponde a “ressonância”.");
  await expect.soft(page.getByRole("heading", { name: "Sala 1" })).toHaveCount(0);

  await noResult.getByRole("button", { name: "Limpar busca" }).click();

  await expect.soft(search).toHaveValue("");
  await expect(page.getByRole("heading", { name: "Sala 1" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Nenhuma sala encontrada" })).toHaveCount(0);
});

test("equipamentos sem cadastro abrem o drawer de equipamento, e a busca sem resultado cita o termo e pode ser limpa", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  const state = { empty: true };
  await emptyUntilReleased(page, EQUIPMENT_PATH, state);

  await page.goto("/rooms?tab=equipment");

  const invite = emptyState(page, "Nenhum equipamento cadastrado");
  await expect(invite).toContainText(
    "Cadastre os equipamentos para saber o que cada sala tem disponível na hora de agendar.",
  );
  await invite.getByRole("button", { name: "Novo equipamento" }).click();

  await expect(page.getByRole("heading", { name: "Novo equipamento" })).toBeVisible();
  await expect(page.getByLabel("Número de série")).toBeVisible();
  await expect(page.getByLabel("Capacidade *")).toHaveCount(0);

  await page.keyboard.press("Escape");
  state.empty = false;
  await page.reload();
  await expect(page.getByRole("cell", { name: "Laser CO2", exact: true })).toBeVisible();

  const search = page.getByPlaceholder("Buscar por nome...");
  await search.fill("bisturi");

  const noResult = emptyState(page, "Nenhum equipamento encontrado");
  await expect(noResult).toContainText("Nenhum equipamento corresponde a “bisturi”.");
  await expect.soft(page.getByRole("cell", { name: "Laser CO2", exact: true })).toHaveCount(0);

  await noResult.getByRole("button", { name: "Limpar busca" }).click();

  await expect.soft(search).toHaveValue("");
  await expect(page.getByRole("cell", { name: "Laser CO2", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Nenhum equipamento encontrado" })).toHaveCount(0);
});

test("procedimentos sem cadastro convidam a criar, e a busca sem resultado cita o termo e pode ser limpa", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  const state = { empty: true };
  await emptyUntilReleased(page, PROCEDURES_PATH, state);

  await page.goto("/procedures");

  const invite = emptyState(page, "Nenhum procedimento cadastrado");
  await expect(invite).toContainText(
    "Os procedimentos são o que a clínica oferece: eles alimentam a agenda, o preço cobrado e a comissão do profissional.",
  );
  await invite.getByRole("button", { name: "Novo procedimento" }).click();
  await expect(page.getByRole("heading", { name: "Novo procedimento" })).toBeVisible();

  await page.keyboard.press("Escape");
  state.empty = false;
  await page.reload();
  await expect(page.getByRole("heading", { name: "Limpeza de Pele" })).toBeVisible();

  const search = page.getByPlaceholder("Buscar procedimento...");
  await search.fill("drenagem");

  const noResult = emptyState(page, "Nenhum procedimento encontrado");
  await expect(noResult).toContainText("Nenhum procedimento corresponde a “drenagem”.");
  await expect.soft(page.getByRole("heading", { name: "Limpeza de Pele" })).toHaveCount(0);

  await noResult.getByRole("button", { name: "Limpar busca" }).click();

  await expect.soft(search).toHaveValue("");
  await expect(page.getByRole("heading", { name: "Limpeza de Pele" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Nenhum procedimento encontrado" })).toHaveCount(0);
});

test("usuários sem cadastro convidam a equipe, e a busca sem resultado cita o termo e pode ser limpa", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "owner" });
  const state = { empty: true };
  await emptyUntilReleased(page, USERS_PATH, state);

  await page.goto("/settings?section=team");

  const invite = emptyState(page, "Nenhum usuário cadastrado");
  await expect(invite).toContainText(
    "Convide a equipe para que cada pessoa entre com o próprio acesso e o registro do que faz.",
  );
  await invite.getByRole("button", { name: "Convidar usuário" }).click();
  await expect(page.getByRole("dialog").getByText("Convidar usuário")).toBeVisible();

  await page.keyboard.press("Escape");
  state.empty = false;
  await page.reload();
  await expect(page.getByRole("cell", { name: "Owner E2E", exact: true })).toBeVisible();

  const search = page.getByPlaceholder("Buscar por nome ou e-mail...");
  await search.fill("ninguém");

  const noResult = emptyState(page, "Nenhum usuário encontrado");
  await expect(noResult).toContainText("Nenhum usuário corresponde a “ninguém”.");
  await expect.soft(page.getByRole("cell", { name: "Owner E2E", exact: true })).toHaveCount(0);

  await noResult.getByRole("button", { name: "Limpar busca" }).click();

  await expect.soft(search).toHaveValue("");
  await expect(page.getByRole("cell", { name: "Owner E2E", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Nenhum usuário encontrado" })).toHaveCount(0);
});
