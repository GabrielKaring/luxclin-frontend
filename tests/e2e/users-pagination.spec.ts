import { expect, test, type Locator, type Page, type Route } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { apiError } from "./fixtures/proxy-mock";

const USERS_PATH = "/api/proxy/api/v1/users";

const isUsersList = (url: URL): boolean => url.pathname === USERS_PATH;

type Meta = { page: number; lastPage: number; perPage: number; total: number };

function usersBody(names: readonly string[], pagination: Meta) {
  return {
    data: names.map((name, index) => ({
      id: `user-${pagination.page}-${index}`,
      name,
      email: `${name.toLowerCase().replace(/\s+/g, ".")}@luxclin.app.br`,
      roles: ["receptionist"],
      is_active: true,
      pending_activation: false,
    })),
    meta: {
      current_page: pagination.page,
      last_page: pagination.lastPage,
      per_page: pagination.perPage,
      total: pagination.total,
    },
  };
}

async function fulfillJson(route: Route, body: unknown): Promise<void> {
  await route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify(body),
  });
}

async function fulfillFailure(route: Route): Promise<void> {
  await route.fulfill({
    status: 500,
    contentType: "application/json",
    body: JSON.stringify(apiError("SERVER_ERROR", "boom")),
  });
}

function pageNumber(route: Route): number {
  return Number(new URL(route.request().url()).searchParams.get("page") ?? "1");
}

function gate(): { held: Promise<void>; release: () => void } {
  let release = (): void => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { held, release: () => release() };
}

const pagination = (page: Page): Locator =>
  page.getByRole("navigation", { name: "Paginação", exact: true });

const pageButton = (page: Page, number: number): Locator =>
  page.getByRole("button", { name: `Página ${number}`, exact: true });

test("a paginação numerada dos usuários troca de página mantendo as linhas anteriores até a nova chegar", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  const slow = gate();
  const paged = { page: 0, lastPage: 3, perPage: 2, total: 5 };

  await page.route(isUsersList, async (route) => {
    const number = pageNumber(route);
    if (number === 2) {
      await slow.held;
      await fulfillJson(route, usersBody(["Carla Dias", "Diego Reis"], { ...paged, page: 2 }));
      return;
    }
    await fulfillJson(route, usersBody(["Ana Paula", "Bruno Melo"], { ...paged, page: 1 }));
  });

  await page.goto("/settings?section=team");

  await expect(page.getByRole("cell", { name: "Ana Paula", exact: true })).toBeVisible();
  await expect.soft(page.getByText("Mostrando 1 a 2 de 5 usuários")).toBeVisible();
  await expect.soft(pagination(page)).toBeVisible();
  await expect.soft(pageButton(page, 1)).toHaveAttribute("aria-current", "page");
  await expect.soft(pageButton(page, 3)).toBeVisible();
  await expect
    .soft(page.getByRole("button", { name: "Página anterior", exact: true }))
    .toBeDisabled();

  await pageButton(page, 2).click();

  await expect(pageButton(page, 2)).toBeDisabled();
  await expect.soft(pagination(page)).toBeVisible();
  await expect.soft(page.getByRole("cell", { name: "Ana Paula", exact: true })).toBeVisible();
  await expect.soft(page.getByText("Carregando usuários")).toHaveCount(0);
  await expect.soft(page.getByText("Mostrando 1 a 2 de 5 usuários")).toBeVisible();
  await expect.soft(pageButton(page, 1)).toHaveAttribute("aria-current", "page");

  slow.release();

  await expect(page.getByRole("cell", { name: "Carla Dias", exact: true })).toBeVisible();
  await expect.soft(page.getByText("Mostrando 3 a 4 de 5 usuários")).toBeVisible();
  await expect.soft(page.getByRole("cell", { name: "Ana Paula", exact: true })).toHaveCount(0);
  await expect.soft(pageButton(page, 2)).toHaveAttribute("aria-current", "page");
});

test("falha ao trocar de página nos usuários mostra o aviso sem deixar as linhas da página anterior", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  const paged = { page: 0, lastPage: 2, perPage: 2, total: 4 };

  await page.route(isUsersList, async (route) => {
    if (pageNumber(route) === 2) {
      await fulfillFailure(route);
      return;
    }
    await fulfillJson(route, usersBody(["Ana Paula", "Bruno Melo"], { ...paged, page: 1 }));
  });

  await page.goto("/settings?section=team");

  await expect(page.getByRole("cell", { name: "Ana Paula", exact: true })).toBeVisible();

  await pageButton(page, 2).click();

  await expect(
    page.getByRole("heading", { name: "Não foi possível carregar os usuários" }),
  ).toBeVisible();
  await expect.soft(page.getByRole("cell", { name: "Ana Paula", exact: true })).toHaveCount(0);
  await expect.soft(page.getByRole("cell", { name: "Bruno Melo", exact: true })).toHaveCount(0);
  await expect.soft(pagination(page)).toHaveCount(0);
  await expect.soft(page.getByText(/Mostrando \d+ a \d+ de/)).toHaveCount(0);
  await expect.soft(page.getByRole("columnheader", { name: "Nome" })).toBeVisible();
});
