import { expect, test } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { apiError, mockProxy } from "./fixtures/proxy-mock";
import { trackWrites } from "./fixtures/requests";
import { EQUIPMENT, IDS, ROOM_OCCUPANCY, ROOMS } from "./stub/fixtures";

test.describe("salas — lista", () => {
  test("lista carrega a sala do stub com capacidade, status, uso atual e os indicadores do dia", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/rooms");

    await expect(page.getByRole("heading", { name: "Sala 1" })).toBeVisible();
    await expect(page.getByText("Capacidade: 2 pessoas")).toBeVisible();
    await expect(
      page.getByRole("switch", { name: "Sala ativa: Sala 1" }),
    ).toHaveAttribute("aria-checked", "true");

    await expect.soft(page.getByText("Em uso", { exact: true })).toBeVisible();
    await expect.soft(page.getByText("Maria Silva · Dra. Ana até 11:00")).toBeVisible();
    await expect
      .soft(
        page
          .getByRole("heading", { name: "Sala 1", exact: true })
          .locator("xpath=ancestor::div[.//*[@role='meter']][1]")
          .getByRole("meter", { name: "Ocupação hoje" }),
      )
      .toHaveAttribute("aria-valuenow", "68");

    const indicator = (label: string) =>
      page.getByText(label, { exact: true }).first().locator("..");
    await expect.soft(indicator("Salas disponíveis")).toHaveText("Salas disponíveis0 de 1agora");
    await expect.soft(indicator("Ocupação hoje")).toHaveText("Ocupação hoje68%do expediente");
    await expect.soft(indicator("Equipamentos ativos")).toHaveText("Equipamentos ativos1 de 1");
    await expect
      .soft(indicator("Manutenções previstas"))
      .toHaveText("Manutenções previstas1próximos 30 dias");
  });

  test("cada card mostra uma linha de situação, com a manutenção acima do uso e traço sem dado de ocupação, e sempre o medidor", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });

    const freeId = "44444444-4444-4444-8444-444444444461";
    const unknownId = "44444444-4444-4444-8444-444444444462";
    const rooms = [
      ROOMS[0],
      { ...ROOMS[0], id: freeId, name: "Sala Livre" },
      { ...ROOMS[0], id: unknownId, name: "Sala Sem Dado" },
    ];
    const [busy] = ROOM_OCCUPANCY.rooms;
    await page.route(
      (url) => url.pathname === "/api/proxy/api/v1/rooms",
      (route) =>
        route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            data: rooms,
            meta: { current_page: 1, last_page: 1, per_page: 15, total: rooms.length },
          }),
        }),
    );
    await page.route(
      (url) => url.pathname === "/api/proxy/api/v1/rooms/occupancy",
      (route) =>
        route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            data: {
              ...ROOM_OCCUPANCY,
              rooms: [
                {
                  ...busy,
                  maintenance: {
                    window_id: IDS.maintenanceRoom,
                    ends_at: "2026-09-10T15:00:00.000000Z",
                    notes: null,
                  },
                },
                { ...busy, id: freeId, name: "Sala Livre", rate: 0, in_use: null, maintenance: null },
              ],
            },
          }),
        }),
    );
    await page.goto("/rooms");

    const card = (name: string) =>
      page
        .getByRole("heading", { name, exact: true })
        .locator("xpath=ancestor::div[.//*[@role='meter']][1]");

    const maintenance = card("Sala 1").getByText(/^Em manutenção · previsão de retorno/);
    await expect(maintenance).toBeVisible();
    await expect.soft(maintenance).toHaveAttribute("title", "Em manutenção · previsão de retorno 10/09/2026");
    await expect.soft(card("Sala 1").getByText(/Maria Silva/)).toHaveCount(0);

    await expect.soft(card("Sala Livre").getByText("Nenhum atendimento agora", { exact: true })).toBeVisible();
    await expect
      .soft(card("Sala Livre").getByRole("meter", { name: "Ocupação hoje" }))
      .toHaveAttribute("aria-valuenow", "0");

    const unknown = card("Sala Sem Dado");
    await expect.soft(unknown.getByText("Nenhum atendimento agora", { exact: true })).toHaveCount(0);
    await expect.soft(unknown.getByTitle("—", { exact: true })).toHaveText("—");
    await expect.soft(unknown.getByRole("meter", { name: "Ocupação hoje" })).not.toHaveAttribute("aria-valuenow");
    await expect.soft(unknown.getByText("—", { exact: true })).toHaveCount(2);
  });

  test("erro ao carregar exibe a mensagem de falha", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });

    await mockProxy(page, {
      "GET api/v1/rooms": {
        status: 500,
        body: apiError("SERVER_ERROR", "boom"),
      },
    });
    await page.goto("/rooms");

    await expect(
      page.getByRole("heading", { name: "Não foi possível carregar as salas" }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Tentar novamente" })).toBeVisible();
  });
});

test.describe("salas — cadastro", () => {
  test("criar sala exibe o toast de sucesso", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/rooms");

    await page.getByRole("button", { name: "Nova sala" }).click();
    await page.getByLabel("Nome *").fill("Sala 2");
    await page.getByLabel("Capacidade *").fill("3");
    await page.getByRole("button", { name: "Criar sala" }).click();

    await expect(page.getByText("Sala criada com sucesso.")).toBeVisible();
  });

  test("Enter num campo do drawer envia o formulário sem passar pelo botão", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const writes = trackWrites(page, "/api/proxy/api/v1/rooms");
    await page.goto("/rooms");

    await page.getByRole("button", { name: "Nova sala" }).click();
    const name = page.getByLabel("Nome *");
    await name.fill("Sala 2");
    await name.press("Enter");

    await expect(page.getByText("Sala criada com sucesso.")).toBeVisible();
    expect(writes).toEqual(["POST /api/proxy/api/v1/rooms"]);
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("nome vazio reprova na validação Zod (pt-BR) e não envia", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/rooms");

    await page.getByRole("button", { name: "Nova sala" }).click();
    await page.getByRole("button", { name: "Criar sala" }).click();

    await expect(page.getByText("Nome é obrigatório")).toBeVisible();
    await expect(page.getByText("Sala criada com sucesso.")).toHaveCount(0);
  });
});

test.describe("salas — chave de ativa e exclusão", () => {
  test("a chave inativa e reativa a sala batendo nas rotas de desativação e reativação", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    let isActive = true;

    page.on("request", (req) => {
      const { pathname } = new URL(req.url());
      if (pathname.endsWith("/deactivate")) isActive = false;
      if (pathname.endsWith("/activate")) isActive = true;
    });
    await page.route(
      (url) => url.pathname === "/api/proxy/api/v1/rooms",
      async (route) => {
        if (route.request().method() !== "GET") return route.fallback();
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            data: [{ ...ROOMS[0], is_active: isActive }],
            meta: { current_page: 1, last_page: 1, per_page: 15, total: 1 },
          }),
        });
      },
    );

    const writes = trackWrites(page, "/api/proxy/api/v1/rooms");
    await page.goto("/rooms");

    const chave = page.getByRole("switch", { name: "Sala ativa: Sala 1" });
    await expect(chave).toHaveAttribute("aria-checked", "true");

    await chave.click();

    await expect(page.getByText("Sala inativada com sucesso.")).toBeVisible();
    await expect.soft(chave).toHaveAttribute("aria-checked", "false");
    expect(writes).toEqual([`POST /api/proxy/api/v1/rooms/${IDS.room}/deactivate`]);

    await chave.click();

    await expect(page.getByText("Sala reativada com sucesso.")).toBeVisible();
    await expect.soft(chave).toHaveAttribute("aria-checked", "true");
    expect(writes).toEqual([
      `POST /api/proxy/api/v1/rooms/${IDS.room}/deactivate`,
      `POST /api/proxy/api/v1/rooms/${IDS.room}/activate`,
    ]);
  });

  test("a lixeira só exclui depois de confirmar, e a sala excluída some da coluna de sala do equipamento", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    let roomDeleted = false;

    page.on("request", (req) => {
      const { pathname } = new URL(req.url());
      if (req.method() === "DELETE" && pathname === `/api/proxy/api/v1/rooms/${IDS.room}`) {
        roomDeleted = true;
      }
    });
    await page.route(
      (url) => url.pathname === "/api/proxy/api/v1/equipment",
      async (route) => {
        if (route.request().method() !== "GET") return route.fallback();
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            data: [roomDeleted ? { ...EQUIPMENT[0], room: null } : EQUIPMENT[0]],
            meta: { current_page: 1, last_page: 1, per_page: 15, total: 1 },
          }),
        });
      },
    );

    const writes = trackWrites(page, "/api/proxy/api/v1/rooms");
    await page.goto("/rooms");

    await page.getByRole("button", { name: "Excluir Sala 1" }).click();

    const dialogo = page.getByRole("dialog");
    await expect(dialogo.getByRole("heading", { name: "Excluir sala" })).toBeVisible();
    await expect
      .soft(dialogo)
      .toContainText("sai do cadastro e não poderá mais receber agendamento");

    await dialogo.getByRole("button", { name: "Voltar" }).click();

    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(writes).toEqual([]);

    await page.getByRole("button", { name: "Excluir Sala 1" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Excluir" }).click();

    await expect(page.getByText("Sala excluída com sucesso.")).toBeVisible();
    await expect.soft(page.getByRole("dialog")).toHaveCount(0);
    expect(writes).toEqual([`DELETE /api/proxy/api/v1/rooms/${IDS.room}`]);

    await page.getByRole("tab", { name: /Equipamentos/ }).click();

    await expect(page.getByRole("cell", { name: "Laser CO2", exact: true })).toBeVisible();
    await expect(page.getByRole("cell", { name: "Portátil" })).toBeVisible();
    await expect(page.getByRole("cell", { name: "Sala 1" })).toHaveCount(0);
  });
});

test.describe("salas — validação do formulário", () => {
  test("capacidade abaixo do mínimo e fracionária reprovam em pt-BR sem o browser barrar o submit", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const writes = trackWrites(page, "/api/proxy/api/v1/rooms");
    await page.goto("/rooms");

    await page.getByRole("button", { name: "Nova sala" }).click();
    await expect(
      page.evaluate(
        () =>
          document.querySelector<HTMLFormElement>("[role=dialog] form")
            ?.noValidate,
      ),
    ).resolves.toBe(true);

    const capacity = page.getByLabel("Capacidade *");
    await page.getByLabel("Nome *").fill("Sala 2");
    await capacity.fill("0");
    await page.getByRole("button", { name: "Criar sala" }).click();

    await expect(page.locator("#room-capacity ~ p")).toHaveText(
      "Capacidade mínima é 1",
    );
    await expect
      .soft(capacity)
      .toHaveJSProperty("validity.rangeUnderflow", true);

    await capacity.fill("2.5");
    await page.getByRole("button", { name: "Criar sala" }).click();

    await expect(page.locator("#room-capacity ~ p")).toHaveText(
      "Capacidade deve ser um número inteiro",
    );
    await expect.soft(capacity).toHaveJSProperty("validity.stepMismatch", true);

    expect(writes).toEqual([]);
    await expect(page.getByRole("dialog")).toBeVisible();

    // Corrigido, o mesmo botão salva: a reprovação não deixou o submit morto.
    await capacity.fill("2");
    await page.getByRole("button", { name: "Criar sala" }).click();

    await expect(page.getByText("Sala criada com sucesso.")).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(writes).toEqual(["POST /api/proxy/api/v1/rooms"]);
  });

  test("nome acima de 255 caracteres reprova com a mensagem de tamanho e não envia", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const writes = trackWrites(page, "/api/proxy/api/v1/rooms");
    await page.goto("/rooms");

    await page.getByRole("button", { name: "Nova sala" }).click();
    await page.getByLabel("Nome *").fill("a".repeat(256));
    await page.getByRole("button", { name: "Criar sala" }).click();

    await expect(page.locator("#room-name ~ p")).toHaveText(
      "Nome deve ter no máximo 255 caracteres",
    );
    expect(writes).toEqual([]);

    // O limite exato passa.
    await page.getByLabel("Nome *").fill("a".repeat(255));
    await page.getByRole("button", { name: "Criar sala" }).click();

    await expect(page.getByText("Sala criada com sucesso.")).toBeVisible();
    expect(writes).toEqual(["POST /api/proxy/api/v1/rooms"]);
  });

  test("edição reprova capacidade inválida com a mesma mensagem da criação e não envia atualização", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const writes = trackWrites(page, "/api/proxy/api/v1/rooms");
    await page.goto("/rooms");

    await page.getByRole("button", { name: "Editar" }).click();
    await expect(
      page.getByRole("heading", { name: "Editar sala" }),
    ).toBeVisible();
    // O drawer abre preenchido com a sala existente.
    await expect(page.getByLabel("Capacidade *")).toHaveValue("2");

    await page.getByLabel("Capacidade *").fill("0");
    await page.getByRole("button", { name: "Salvar" }).click();

    await expect(page.locator("#room-capacity ~ p")).toHaveText(
      "Capacidade mínima é 1",
    );
    expect(writes).toEqual([]);
    await expect(page.getByRole("dialog")).toBeVisible();
  });
});
