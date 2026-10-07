import { expect, test, type Locator, type Page, type Route } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { apiError } from "./fixtures/proxy-mock";

const ROOMS_PATH = "/api/proxy/api/v1/rooms";
const EQUIPMENT_PATH = "/api/proxy/api/v1/equipment";

const isRoomsList = (url: URL): boolean => url.pathname === ROOMS_PATH;
const isEquipmentList = (url: URL): boolean => url.pathname === EQUIPMENT_PATH;

type Meta = { page: number; lastPage: number; perPage: number; total: number };

function meta({ page, lastPage, perPage, total }: Meta) {
  return { current_page: page, last_page: lastPage, per_page: perPage, total };
}

function roomsBody(names: readonly string[], pagination: Meta) {
  return {
    data: names.map((name, index) => ({
      id: `room-${pagination.page}-${index}`,
      name,
      capacity: 2,
      is_active: true,
      created_at: "2026-08-01T12:00:00",
    })),
    meta: meta(pagination),
  };
}

function equipmentBody(names: readonly string[], pagination: Meta) {
  return {
    data: names.map((name, index) => ({
      id: `equipment-${pagination.page}-${index}`,
      name,
      model: "LX-100",
      serial_number: "SN-0001",
      is_active: true,
      room_id: null,
      room: null,
      sessions_count: 0,
      created_at: "2026-08-01T12:00:00",
    })),
    meta: meta(pagination),
  };
}

async function fulfillFailure(route: Route): Promise<void> {
  await route.fulfill({
    status: 500,
    contentType: "application/json",
    body: JSON.stringify(apiError("SERVER_ERROR", "boom")),
  });
}

async function fulfillJson(route: Route, body: unknown): Promise<void> {
  await route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify(body),
  });
}

function searchTerm(route: Route): string {
  return new URL(route.request().url()).searchParams.get("search") ?? "";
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

const showing = (page: Page): Locator => page.getByText(/Mostrando \d+ a \d+ de/);

const pagination = (page: Page): Locator =>
  page.getByRole("navigation", { name: "Paginação", exact: true });

const pageButton = (page: Page, number: number): Locator =>
  page.getByRole("button", { name: `Página ${number}`, exact: true });

test("salas sem resultado não mostram paginação e a página única mostra o total sem navegação", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  const slow = gate();

  await page.route(isRoomsList, async (route) => {
    const term = searchTerm(route);
    if (term === "vazio") {
      await fulfillJson(route, roomsBody([], { page: 1, lastPage: 1, perPage: 15, total: 0 }));
      return;
    }
    if (term === "ultra") {
      await slow.held;
      await fulfillJson(
        route,
        roomsBody(["Sala Ultra"], { page: 1, lastPage: 1, perPage: 15, total: 1 }),
      );
      return;
    }
    await fulfillJson(
      route,
      roomsBody(["Sala A", "Sala B", "Sala C"], { page: 1, lastPage: 1, perPage: 15, total: 3 }),
    );
  });

  await page.goto("/rooms");

  await expect(page.getByRole("heading", { name: "Sala A" })).toBeVisible();
  await expect.soft(page.getByText("Mostrando 1 a 3 de 3 salas")).toBeVisible();
  await expect.soft(pagination(page)).toHaveCount(0);

  await page.getByPlaceholder("Buscar por nome...").fill("ultra");

  await expect(page.getByText("Carregando salas")).toBeVisible();
  await expect.soft(page.getByRole("heading", { name: "Sala A" })).toHaveCount(0);
  await expect.soft(showing(page)).toHaveCount(0);

  slow.release();

  await expect(page.getByRole("heading", { name: "Sala Ultra" })).toBeVisible();
  await expect.soft(page.getByText("Mostrando 1 a 1 de 1 salas")).toBeVisible();

  await page.getByPlaceholder("Buscar por nome...").fill("vazio");

  await expect(page.getByRole("heading", { name: "Nenhuma sala encontrada" })).toBeVisible();
  await expect.soft(showing(page)).toHaveCount(0);
  await expect.soft(page.getByRole("heading", { name: "Sala Ultra" })).toHaveCount(0);
});

test("trocar de página nas salas mantém as linhas anteriores até a nova chegar e a falha no caminho derruba lista e paginação", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  const slow = gate();
  const paged = { page: 0, lastPage: 3, perPage: 3, total: 7 };

  await page.route(isRoomsList, async (route) => {
    const number = pageNumber(route);
    if (number === 3) {
      await fulfillFailure(route);
      return;
    }
    if (number === 2) {
      await slow.held;
      await fulfillJson(route, roomsBody(["Sala D", "Sala E", "Sala F"], { ...paged, page: 2 }));
      return;
    }
    await fulfillJson(route, roomsBody(["Sala A", "Sala B", "Sala C"], { ...paged, page: 1 }));
  });

  await page.goto("/rooms");

  await expect(page.getByText("Mostrando 1 a 3 de 7 salas")).toBeVisible();
  await expect.soft(pagination(page)).toBeVisible();
  await expect.soft(pageButton(page, 1)).toHaveAttribute("aria-current", "page");

  await pageButton(page, 2).click();

  await expect(pageButton(page, 2)).toBeDisabled();
  await expect.soft(page.getByRole("heading", { name: "Sala A" })).toBeVisible();
  await expect.soft(page.getByText("Carregando salas")).toHaveCount(0);
  await expect.soft(page.getByText("Mostrando 1 a 3 de 7 salas")).toBeVisible();
  await expect.soft(pageButton(page, 1)).toHaveAttribute("aria-current", "page");

  slow.release();

  await expect(page.getByRole("heading", { name: "Sala D" })).toBeVisible();
  await expect.soft(page.getByText("Mostrando 4 a 6 de 7 salas")).toBeVisible();
  await expect.soft(page.getByRole("heading", { name: "Sala A" })).toHaveCount(0);
  await expect.soft(pageButton(page, 2)).toHaveAttribute("aria-current", "page");

  await pageButton(page, 3).click();

  await expect(
    page.getByRole("heading", { name: "Não foi possível carregar as salas" }),
  ).toBeVisible();
  await expect.soft(page.getByRole("heading", { name: "Sala D" })).toHaveCount(0);
  await expect.soft(showing(page)).toHaveCount(0);
  await expect.soft(pagination(page)).toHaveCount(0);
});

test("equipamentos sem resultado mantêm o cabeçalho da tabela sem paginação e a página única mostra o total sem navegação", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  const slow = gate();

  await page.route(isEquipmentList, async (route) => {
    const term = searchTerm(route);
    if (term === "vazio") {
      await fulfillJson(route, equipmentBody([], { page: 1, lastPage: 1, perPage: 15, total: 0 }));
      return;
    }
    if (term === "ultra") {
      await slow.held;
      await fulfillJson(
        route,
        equipmentBody(["Ultrassom"], { page: 1, lastPage: 1, perPage: 15, total: 1 }),
      );
      return;
    }
    await fulfillJson(
      route,
      equipmentBody(["Laser CO2", "Criolipólise", "Microagulhamento"], {
        page: 1,
        lastPage: 1,
        perPage: 15,
        total: 3,
      }),
    );
  });

  await page.goto("/rooms?tab=equipment");

  await expect(page.getByRole("cell", { name: "Laser CO2", exact: true })).toBeVisible();
  await expect.soft(page.getByText("Mostrando 1 a 3 de 3 equipamentos")).toBeVisible();
  await expect.soft(pagination(page)).toHaveCount(0);

  await page.getByPlaceholder("Buscar por nome...").fill("ultra");

  await expect(page.getByText("Carregando equipamentos")).toBeVisible();
  await expect.soft(page.getByRole("cell", { name: "Laser CO2", exact: true })).toHaveCount(0);
  await expect.soft(showing(page)).toHaveCount(0);

  slow.release();

  await expect(page.getByRole("cell", { name: "Ultrassom", exact: true })).toBeVisible();
  await expect.soft(page.getByText("Mostrando 1 a 1 de 1 equipamentos")).toBeVisible();

  await page.getByPlaceholder("Buscar por nome...").fill("vazio");

  await expect(page.getByRole("heading", { name: "Nenhum equipamento encontrado" })).toBeVisible();
  await expect.soft(showing(page)).toHaveCount(0);
  await expect.soft(page.getByRole("cell", { name: "Ultrassom", exact: true })).toHaveCount(0);
  await expect.soft(page.getByRole("columnheader", { name: "Nome" })).toBeVisible();
});

test("trocar de página nos equipamentos mantém as linhas anteriores e a falha no caminho deixa só o cabeçalho e o aviso", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  const slow = gate();
  const paged = { page: 0, lastPage: 3, perPage: 3, total: 7 };

  await page.route(isEquipmentList, async (route) => {
    const number = pageNumber(route);
    if (number === 3) {
      await fulfillFailure(route);
      return;
    }
    if (number === 2) {
      await slow.held;
      await fulfillJson(
        route,
        equipmentBody(["Ultrassom", "Radiofrequência", "Endermologia"], { ...paged, page: 2 }),
      );
      return;
    }
    await fulfillJson(
      route,
      equipmentBody(["Laser CO2", "Criolipólise", "Microagulhamento"], { ...paged, page: 1 }),
    );
  });

  await page.goto("/rooms?tab=equipment");

  await expect(page.getByText("Mostrando 1 a 3 de 7 equipamentos")).toBeVisible();
  await expect.soft(pagination(page)).toBeVisible();

  await pageButton(page, 2).click();

  await expect(pageButton(page, 2)).toBeDisabled();
  await expect.soft(page.getByRole("cell", { name: "Laser CO2", exact: true })).toBeVisible();
  await expect.soft(page.getByText("Carregando equipamentos")).toHaveCount(0);
  await expect.soft(page.getByText("Mostrando 1 a 3 de 7 equipamentos")).toBeVisible();
  await expect.soft(pageButton(page, 1)).toHaveAttribute("aria-current", "page");

  slow.release();

  await expect(page.getByRole("cell", { name: "Ultrassom", exact: true })).toBeVisible();
  await expect.soft(page.getByText("Mostrando 4 a 6 de 7 equipamentos")).toBeVisible();
  await expect.soft(page.getByRole("cell", { name: "Laser CO2", exact: true })).toHaveCount(0);
  await expect.soft(pageButton(page, 2)).toHaveAttribute("aria-current", "page");

  await pageButton(page, 3).click();

  await expect(
    page.getByRole("heading", { name: "Não foi possível carregar os equipamentos" }),
  ).toBeVisible();
  await expect.soft(page.getByRole("cell", { name: "Ultrassom", exact: true })).toHaveCount(0);
  await expect.soft(showing(page)).toHaveCount(0);
  await expect.soft(pagination(page)).toHaveCount(0);
  await expect.soft(page.getByRole("columnheader", { name: "Nome" })).toBeVisible();
});

test("digitar e apagar a busca dentro da janela do debounce mantém a página em que as salas estavam", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  await page.clock.install();
  const paged = { page: 0, lastPage: 3, perPage: 3, total: 7 };

  await page.route(isRoomsList, async (route) => {
    if (pageNumber(route) === 2) {
      await fulfillJson(route, roomsBody(["Sala D", "Sala E", "Sala F"], { ...paged, page: 2 }));
      return;
    }
    await fulfillJson(route, roomsBody(["Sala A", "Sala B", "Sala C"], { ...paged, page: 1 }));
  });

  await page.goto("/rooms");

  await expect(page.getByText("Mostrando 1 a 3 de 7 salas")).toBeVisible();

  await pageButton(page, 2).click();

  await expect(page.getByRole("heading", { name: "Sala D" })).toBeVisible();
  await expect.soft(pageButton(page, 2)).toHaveAttribute("aria-current", "page");

  const busca = page.getByPlaceholder("Buscar por nome...");
  await busca.fill("a");
  await page.clock.runFor(200);
  await busca.fill("");
  await page.clock.runFor(2_000);

  await expect(page.getByText("Mostrando 4 a 6 de 7 salas")).toBeVisible();
  await expect.soft(pageButton(page, 2)).toHaveAttribute("aria-current", "page");
  await expect.soft(page.getByRole("heading", { name: "Sala D" })).toBeVisible();
  await expect.soft(page.getByRole("heading", { name: "Sala A" })).toHaveCount(0);
});
