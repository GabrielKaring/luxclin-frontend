import { expect, test, type Page, type Route } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { apiError, mockProxy } from "./fixtures/proxy-mock";
import { trackWrites } from "./fixtures/requests";
import { IDS, PROCEDURES, PROFESSIONAL_IN_REVIEW, PROFESSIONALS, USERS } from "./stub/fixtures";

test.describe("procedimentos — lista", () => {
  test("lista carrega o procedimento do stub com duração e preço", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/procedures");

    await expect(
      page.getByRole("heading", { name: "Limpeza de Pele" }),
    ).toBeVisible();
    await expect(page.getByText(/60 min ·/)).toBeVisible();
    await expect(page.getByText("Limpeza de pele profunda")).toBeVisible();
  });

  test("a tira numerada anda entre as páginas mantendo os cartões anteriores e a falha no caminho derruba grade e paginação", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    let release = (): void => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });

    await page.route(
      (url) => url.pathname === "/api/proxy/api/v1/procedures",
      async (route) => {
        if (route.request().method() !== "GET") return route.fallback();
        const number = Number(new URL(route.request().url()).searchParams.get("page") ?? "1");
        if (number === 3) {
          return route.fulfill({
            status: 500,
            contentType: "application/json",
            body: JSON.stringify(apiError("SERVER_ERROR", "boom")),
          });
        }
        if (number === 2) await held;
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            data: [
              {
                id: `procedure-${number}`,
                name: number === 1 ? "Limpeza de Pele" : "Drenagem Linfática",
                description: null,
                duration_minutes: 60,
                price: "150.00",
                commission_type: "percentage",
                commission_value: "10.00",
                available_online: true,
                is_active: true,
                created_at: "2026-08-01T12:00:00",
              },
            ],
            meta: { current_page: number, last_page: 3, per_page: 1, total: 3 },
          }),
        });
      },
    );
    await page.goto("/procedures");

    const paginacao = page.getByRole("navigation", { name: "Paginação" });
    await expect(page.getByText("Mostrando 1 a 1 de 3 procedimentos")).toBeVisible();
    await expect
      .soft(paginacao.getByRole("button", { name: "Página 1" }))
      .toHaveAttribute("aria-current", "page");
    await expect.soft(paginacao.getByRole("button", { name: "Página anterior" })).toBeDisabled();

    await paginacao.getByRole("button", { name: "Página 2" }).click();

    await expect(paginacao.getByRole("button", { name: "Página 3" })).toBeDisabled();
    await expect.soft(page.getByRole("heading", { name: "Limpeza de Pele" })).toBeVisible();
    await expect.soft(page.getByText("Carregando procedimentos")).toHaveCount(0);

    release();

    await expect(page.getByRole("heading", { name: "Drenagem Linfática" })).toBeVisible();
    await expect.soft(page.getByText("Mostrando 2 a 2 de 3 procedimentos")).toBeVisible();
    await expect.soft(page.getByRole("heading", { name: "Limpeza de Pele" })).toHaveCount(0);
    await expect
      .soft(paginacao.getByRole("button", { name: "Página 2" }))
      .toHaveAttribute("aria-current", "page");

    await paginacao.getByRole("button", { name: "Página 3" }).click();

    await expect(
      page.getByRole("heading", { name: "Não foi possível carregar os procedimentos" }),
    ).toBeVisible();
    await expect.soft(page.getByRole("heading", { name: "Drenagem Linfática" })).toHaveCount(0);
    await expect.soft(page.getByText(/Mostrando \d+ a \d+ de/)).toHaveCount(0);
    await expect.soft(page.getByRole("navigation", { name: "Paginação" })).toHaveCount(0);
  });

  test("erro ao carregar exibe a mensagem de falha", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });

    await mockProxy(page, {
      "GET api/v1/procedures": {
        status: 500,
        body: apiError("SERVER_ERROR", "boom"),
      },
    });
    await page.goto("/procedures");

    await expect(
      page.getByRole("heading", { name: "Não foi possível carregar os procedimentos" }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Tentar novamente" })).toBeVisible();
  });
});

test.describe("procedimentos — cadastro", () => {
  test("criar procedimento exibe o toast de sucesso", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/procedures");

    await page.getByRole("button", { name: "Novo procedimento" }).click();
    await page.getByLabel("Nome *").fill("Peeling Químico");
    await page.getByLabel("Duração (min) *").fill("45");
    await page.getByLabel("Preço (R$) *").fill("200");
    await page.getByRole("button", { name: "Criar procedimento" }).click();

    await expect(
      page.getByText("Procedimento criado com sucesso."),
    ).toBeVisible();
  });

  test("o dono da clínica é oferecido entre os profissionais habilitados e vai no cadastro quando marcado", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const payloads: { professional_ids?: string[] }[] = [];
    page.on("request", (req) => {
      if (req.method() !== "POST") return;
      if (new URL(req.url()).pathname !== "/api/proxy/api/v1/procedures") return;
      payloads.push(req.postDataJSON());
    });
    await page.goto("/procedures");

    await page.getByRole("button", { name: "Novo procedimento" }).click();
    const drawer = page.getByRole("dialog");
    await drawer.getByRole("checkbox", { name: USERS.owner.name, exact: true }).check();
    await drawer.getByLabel("Nome *").fill("Peeling Químico");
    await drawer.getByLabel("Duração (min) *").fill("45");
    await drawer.getByLabel("Preço (R$) *").fill("200");
    await drawer.getByRole("button", { name: "Criar procedimento" }).click();

    await expect(page.getByText("Procedimento criado com sucesso.")).toBeVisible();
    expect(payloads.map((payload) => payload.professional_ids)).toEqual([[USERS.owner.id]]);
  });

  test("nome vazio reprova na validação Zod (pt-BR) e não envia", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/procedures");

    await page.getByRole("button", { name: "Novo procedimento" }).click();
    await page.getByRole("button", { name: "Criar procedimento" }).click();

    await expect(page.getByText("Nome é obrigatório")).toBeVisible();
    await expect(
      page.getByText("Procedimento criado com sucesso."),
    ).toHaveCount(0);
  });
});

test.describe("procedimentos — validação do formulário", () => {
  test("duração abaixo do mínimo e fracionária reprovam em pt-BR sem o browser barrar o submit", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const writes = trackWrites(page, "/api/proxy/api/v1/procedures");
    await page.goto("/procedures");

    await page.getByRole("button", { name: "Novo procedimento" }).click();
    await expect(
      page.evaluate(
        () =>
          document.querySelector<HTMLFormElement>("[role=dialog] form")
            ?.noValidate,
      ),
    ).resolves.toBe(true);

    const name = page.getByLabel("Nome *");
    const duration = page.getByLabel("Duração (min) *");

    await name.fill("Peeling Químico");
    await duration.fill("10");
    await page.getByRole("button", { name: "Criar procedimento" }).click();

    await expect(page.getByText("Duração mínima é 15 minutos")).toBeVisible();
    await expect
      .soft(duration)
      .toHaveJSProperty("validity.rangeUnderflow", true);

    await duration.fill("60.5");
    await page.getByRole("button", { name: "Criar procedimento" }).click();

    await expect(
      page.getByText("Duração deve ser em minutos inteiros"),
    ).toBeVisible();
    await expect.soft(duration).toHaveJSProperty("validity.stepMismatch", true);
    await expect
      .soft(page.getByText("Duração mínima é 15 minutos"))
      .toHaveCount(0);

    expect(writes).toEqual([]);
    await expect(page.getByRole("dialog")).toBeVisible();
  });

  test("preço e valor de comissão negativos exibem a mensagem abaixo do campo e o botão volta a salvar depois da correção", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const writes = trackWrites(page, "/api/proxy/api/v1/procedures");
    await page.goto("/procedures");

    await page.getByRole("button", { name: "Novo procedimento" }).click();
    const price = page.getByLabel("Preço (R$) *");
    const commission = page.getByLabel("Valor comissão");

    await page.getByLabel("Nome *").fill("Peeling Químico");
    await page.getByLabel("Duração (min) *").fill("30");
    await price.fill("-1");
    await commission.fill("-1");
    await page.getByRole("button", { name: "Criar procedimento" }).click();

    // Cada mensagem tem de sair no bloco de erro do próprio campo (o <p> irmão
    // do input), não em qualquer canto do drawer.
    await expect
      .soft(page.locator("#proc-price ~ p"))
      .toHaveText("Preço deve ser maior que zero");
    await expect
      .soft(page.locator("#proc-commission-value ~ p"))
      .toHaveText("Valor da comissão não pode ser negativo");
    await expect.soft(price).toHaveJSProperty("validity.rangeUnderflow", true);
    await expect
      .soft(commission)
      .toHaveJSProperty("validity.rangeUnderflow", true);
    expect(writes).toEqual([]);

    await price.fill("150.00");
    await commission.fill("10");
    await page.getByRole("button", { name: "Criar procedimento" }).click();

    await expect(
      page.getByText("Procedimento criado com sucesso."),
    ).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(writes).toEqual(["POST /api/proxy/api/v1/procedures"]);
  });

  test("nome e descrição acima do limite reprovam com a mensagem de tamanho em pt-BR", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const writes = trackWrites(page, "/api/proxy/api/v1/procedures");
    await page.goto("/procedures");

    await page.getByRole("button", { name: "Novo procedimento" }).click();
    await page.getByLabel("Nome *").fill("a".repeat(256));
    await page.getByLabel("Descrição").fill("b".repeat(1001));
    await page.getByLabel("Preço (R$) *").fill("150.00");
    await page.getByRole("button", { name: "Criar procedimento" }).click();

    await expect
      .soft(page.locator("#proc-name ~ p"))
      .toHaveText("Nome deve ter no máximo 255 caracteres");
    await expect
      .soft(page.locator("#proc-desc ~ p"))
      .toHaveText("Descrição deve ter no máximo 1000 caracteres");
    expect(writes).toEqual([]);

    await page.getByLabel("Nome *").fill("a".repeat(255));
    await page.getByLabel("Descrição").fill("b".repeat(1000));
    await page.getByRole("button", { name: "Criar procedimento" }).click();

    await expect(
      page.getByText("Procedimento criado com sucesso."),
    ).toBeVisible();
    expect(writes).toEqual(["POST /api/proxy/api/v1/procedures"]);
  });

  test("preço zero e comissão acima do teto reprovam com as mesmas regras do backend", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const writes = trackWrites(page, "/api/proxy/api/v1/procedures");
    await page.goto("/procedures");

    await page.getByRole("button", { name: "Novo procedimento" }).click();
    const price = page.getByLabel("Preço (R$) *");
    const commission = page.getByLabel("Valor comissão");
    const salvar = page.getByRole("button", { name: "Criar procedimento" });

    await page.getByLabel("Nome *").fill("Peeling Químico");
    await page.getByLabel("Duração (min) *").fill("30");
    await price.fill("0");
    await salvar.click();

    await expect(page.locator("#proc-price ~ p")).toHaveText("Preço deve ser maior que zero");
    expect(writes).toEqual([]);

    await price.fill("200");
    await commission.fill("150");
    await salvar.click();

    await expect(page.locator("#proc-commission-value ~ p")).toHaveText(
      "O valor de comissão percentual não pode ultrapassar 100%.",
    );
    expect(writes).toEqual([]);

    await page.getByLabel("Tipo de comissão").click();
    await page.getByRole("option", { name: "Valor fixo (R$)" }).click();
    await commission.fill("200");
    await salvar.click();

    await expect(page.locator("#proc-commission-value ~ p")).toHaveText(
      "A comissão fixa deve ser menor que o preço do procedimento.",
    );
    expect(writes).toEqual([]);

    await commission.fill("199.99");
    await salvar.click();

    await expect(page.getByText("Procedimento criado com sucesso.")).toBeVisible();
    expect(writes).toEqual(["POST /api/proxy/api/v1/procedures"]);
  });
});

test.describe("procedimentos — cadastro e agenda", () => {
  test("procedimento criado na lista aparece no select do novo agendamento sem derrubar a lista", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const catalog: Record<string, unknown>[] = [...PROCEDURES];

    await page.route(
      (url) => url.pathname === "/api/proxy/api/v1/procedures",
      async (route) => {
        const request = route.request();

        if (request.method() === "GET") {
          return route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({
              data: catalog,
              meta: { current_page: 1, last_page: 1, per_page: 15, total: catalog.length },
            }),
          });
        }
        if (request.method() !== "POST") return route.fallback();

        const body = request.postDataJSON() as { name: string; duration_minutes: number };
        const created = {
          ...PROCEDURES[0],
          id: "22222222-2222-4222-8222-2222222222aa",
          name: body.name,
          description: null,
          duration_minutes: body.duration_minutes,
        };
        catalog.push(created);

        return route.fulfill({
          status: 201,
          contentType: "application/json",
          body: JSON.stringify({ data: created }),
        });
      },
    );

    await page.goto("/appointments");
    await page.getByRole("button", { name: "Novo agendamento" }).click();
    const drawer = page.getByRole("dialog").filter({ hasText: "Novo agendamento" });
    const procedureSelect = drawer
      .getByRole("combobox")
      .filter({ hasText: /^Selecione o procedimento$/ });
    await procedureSelect.click();
    await expect(page.getByRole("option", { name: "Limpeza de Pele (60min)" })).toBeVisible();
    await expect(page.getByRole("option")).toHaveCount(1);
    await page.keyboard.press("Escape");
    await drawer.getByRole("button", { name: "Cancelar" }).click();

    await page.getByRole("link", { name: "Procedimentos" }).click();
    await page.getByRole("button", { name: "Novo procedimento" }).click();
    await page.getByLabel("Nome *").fill("Peeling Químico");
    await page.getByLabel("Duração (min) *").fill("45");
    await page.getByLabel("Preço (R$) *").fill("200");
    await page.getByRole("button", { name: "Criar procedimento" }).click();

    await expect(page.getByRole("heading", { name: "Peeling Químico" })).toBeVisible();
    await expect.soft(page.getByRole("heading", { name: "Limpeza de Pele" })).toBeVisible();

    await page.getByRole("link", { name: "Agenda", exact: true }).click();
    await page.getByRole("button", { name: "Novo agendamento" }).click();
    await procedureSelect.click();

    await expect(page.getByRole("option", { name: "Peeling Químico (45min)" })).toBeVisible();
    await expect(page.getByRole("option", { name: "Limpeza de Pele (60min)" })).toBeVisible();
  });
});

test.describe("procedimentos — chave de ativo e exclusão", () => {
  test("a chave inativa e reativa o procedimento batendo nas rotas de desativação e reativação", async ({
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
      (url) => url.pathname === "/api/proxy/api/v1/procedures",
      async (route) => {
        if (route.request().method() !== "GET") return route.fallback();
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            data: [{ ...PROCEDURES[0], is_active: isActive }],
            meta: { current_page: 1, last_page: 1, per_page: 15, total: 1 },
          }),
        });
      },
    );

    const writes = trackWrites(page, "/api/proxy/api/v1/procedures");
    await page.goto("/procedures");

    const chave = page.getByRole("switch", { name: "Procedimento ativo: Limpeza de Pele" });
    await expect(chave).toHaveAttribute("aria-checked", "true");

    await chave.click();

    await expect(page.getByText("Procedimento inativado com sucesso.")).toBeVisible();
    await expect.soft(chave).toHaveAttribute("aria-checked", "false");
    expect(writes).toEqual([`POST /api/proxy/api/v1/procedures/${IDS.procedure}/deactivate`]);

    await chave.click();

    await expect(page.getByText("Procedimento reativado com sucesso.")).toBeVisible();
    await expect.soft(chave).toHaveAttribute("aria-checked", "true");
    expect(writes).toEqual([
      `POST /api/proxy/api/v1/procedures/${IDS.procedure}/deactivate`,
      `POST /api/proxy/api/v1/procedures/${IDS.procedure}/activate`,
    ]);
  });

  test("a lixeira só exclui depois de confirmar o diálogo", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    const writes = trackWrites(page, "/api/proxy/api/v1/procedures");
    await page.goto("/procedures");

    await page.getByRole("button", { name: "Excluir Limpeza de Pele" }).click();

    const dialogo = page.getByRole("dialog");
    await expect(dialogo.getByRole("heading", { name: "Excluir procedimento" })).toBeVisible();
    await expect
      .soft(dialogo)
      .toContainText("sai do catálogo e não poderá mais ser agendado");

    await dialogo.getByRole("button", { name: "Voltar" }).click();

    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(writes).toEqual([]);

    await page.getByRole("button", { name: "Excluir Limpeza de Pele" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Excluir" }).click();

    await expect(page.getByText("Procedimento excluído com sucesso.")).toBeVisible();
    await expect.soft(page.getByRole("dialog")).toHaveCount(0);
    expect(writes).toEqual([`DELETE /api/proxy/api/v1/procedures/${IDS.procedure}`]);
  });

  test("a chave em andamento trava só o próprio cartão", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    let release = (): void => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    const outro = { ...PROCEDURES[0], id: IDS.procedureSecond, name: "Drenagem Linfática" };

    await page.route(
      (url) => url.pathname === "/api/proxy/api/v1/procedures",
      async (route) => {
        if (route.request().method() !== "GET") return route.fallback();
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            data: [PROCEDURES[0], outro],
            meta: { current_page: 1, last_page: 1, per_page: 15, total: 2 },
          }),
        });
      },
    );
    await page.route(
      (url) => url.pathname === `/api/proxy/api/v1/procedures/${IDS.procedure}/deactivate`,
      async (route) => {
        await held;
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ data: { ...PROCEDURES[0], is_active: false } }),
        });
      },
    );
    await page.goto("/procedures");

    const chaveLimpeza = page.getByRole("switch", { name: "Procedimento ativo: Limpeza de Pele" });
    const chaveDrenagem = page.getByRole("switch", {
      name: "Procedimento ativo: Drenagem Linfática",
    });
    await expect(chaveDrenagem).toBeEnabled();

    await chaveLimpeza.click();

    await expect(chaveLimpeza).toBeDisabled();
    await expect.soft(chaveDrenagem).toBeEnabled();
    await expect
      .soft(page.getByRole("button", { name: "Excluir Drenagem Linfática" }))
      .toBeEnabled();
    await expect.soft(page.getByRole("button", { name: "Excluir Limpeza de Pele" })).toBeDisabled();

    release();

    await expect(page.getByText("Procedimento inativado com sucesso.")).toBeVisible();
    await expect.soft(chaveLimpeza).toBeEnabled();
  });
});


test.describe("procedimentos — edição", () => {
  test("salvar uma alteração de preço mantém os equipamentos e profissionais já vinculados", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const payloads: unknown[] = [];

    page.on("request", (req) => {
      if (req.method() !== "PUT") return;
      if (new URL(req.url()).pathname !== `/api/proxy/api/v1/procedures/${IDS.procedure}`) return;
      payloads.push(req.postDataJSON());
    });
    await page.goto("/procedures");

    await page.getByRole("button", { name: "Editar Limpeza de Pele" }).click();

    const drawer = page.getByRole("dialog");
    await expect(drawer.getByRole("heading", { name: "Editar procedimento" })).toBeVisible();

    await drawer.getByLabel("Preço (R$) *").fill("180");
    await drawer.getByRole("button", { name: "Salvar" }).click();

    await expect(page.getByText("Procedimento salvo com sucesso.")).toBeVisible();
    expect(payloads).toEqual([
      {
        name: "Limpeza de Pele",
        description: "Limpeza de pele profunda",
        category: "facial",
        duration_minutes: 60,
        price: 180,
        commission_type: "percentage",
        commission_value: 10,
        room_required: false,
        available_online: true,
        equipment_ids: [IDS.equipment],
        professional_ids: [IDS.professional],
      },
    ]);
  });
  test("o lápis abre o drawer com os valores do procedimento escolhido e os vínculos marcados", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });

    await page.route(
      (url) => url.pathname === "/api/proxy/api/v1/professionals",
      async (route) =>
        route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ data: [...PROFESSIONALS, PROFESSIONAL_IN_REVIEW] }),
        }),
    );
    await page.goto("/procedures");

    await page.getByRole("button", { name: "Editar Limpeza de Pele" }).click();

    const drawer = page.getByRole("dialog");
    await expect(drawer.getByLabel("Nome *")).toHaveValue("Limpeza de Pele");
    await expect.soft(drawer.getByLabel("Descrição")).toHaveValue("Limpeza de pele profunda");
    await expect.soft(drawer.getByLabel("Duração (min) *")).toHaveValue("60");
    await expect.soft(drawer.getByLabel("Preço (R$) *")).toHaveValue("150");
    await expect.soft(drawer.getByLabel("Tipo de comissão")).toHaveText("Percentual (%)");
    await expect.soft(drawer.getByLabel("Valor comissão")).toHaveValue("10");
    await expect
      .soft(drawer.getByRole("checkbox", { name: "Laser CO2" }))
      .toBeChecked();
    await expect.soft(drawer.getByRole("checkbox", { name: "Dra. E2E" })).toBeChecked();
    await expect
      .soft(drawer.getByRole("checkbox", { name: "Dr. Bento E2E" }))
      .not.toBeChecked();
    await expect
      .soft(drawer.getByRole("checkbox", { name: "Exige sala dedicada" }))
      .not.toBeChecked();
    await expect
      .soft(drawer.getByRole("checkbox", { name: "Disponível para agendamento online" }))
      .toBeChecked();
  });

  test("vínculo com item retirado do catálogo abre marcado, sinalizado, e é reenviado ao salvar", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const retired = { id: "77777777-7777-4777-8777-7777777777fe", name: "Laser Antigo E2E" };
    const payloads: unknown[] = [];

    page.on("request", (req) => {
      if (req.method() !== "PUT") return;
      if (new URL(req.url()).pathname !== `/api/proxy/api/v1/procedures/${IDS.procedure}`) return;
      payloads.push(req.postDataJSON());
    });
    await page.route(
      (url) => url.pathname === "/api/proxy/api/v1/procedures",
      async (route) => {
        if (route.request().method() !== "GET") return route.fallback();
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            data: [{ ...PROCEDURES[0], equipment: [retired] }],
            meta: { current_page: 1, last_page: 1, per_page: 15, total: 1 },
          }),
        });
      },
    );
    await page.goto("/procedures");

    await page.getByRole("button", { name: "Editar Limpeza de Pele" }).click();

    const drawer = page.getByRole("dialog");
    const foraDoCatalogo = drawer.getByRole("checkbox", {
      name: "Laser Antigo E2E (fora do catálogo)",
    });
    await expect(foraDoCatalogo).toBeChecked();
    await expect.soft(drawer.getByText("(fora do catálogo)")).toHaveClass(/\btext-neutral-600\b/);
    await expect
      .soft(drawer.getByRole("checkbox", { name: "Laser CO2", exact: true }))
      .not.toBeChecked();

    await drawer.getByRole("button", { name: "Salvar" }).click();

    await expect(page.getByText("Procedimento salvo com sucesso.")).toBeVisible();
    expect(payloads).toHaveLength(1);
    expect((payloads[0] as { equipment_ids: string[] }).equipment_ids).toEqual([retired.id]);
  });
});

const CATEGORY_OPTIONS = [
  "Sem categoria",
  "Facial",
  "Corporal",
  "Tecnologia",
  "Injetáveis",
  "Avaliação",
  "Outros",
];

type SavedProcedure = Record<string, unknown> & { id: string };

async function serveCatalogFromSaves(page: Page, catalog: SavedProcedure[]): Promise<unknown[]> {
  const payloads: unknown[] = [];

  await page.route(
    (url) => url.pathname.startsWith("/api/proxy/api/v1/procedures"),
    async (route) => {
      const request = route.request();
      const { pathname } = new URL(request.url());

      if (request.method() === "GET" && pathname === "/api/proxy/api/v1/procedures") {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            data: catalog,
            meta: { current_page: 1, last_page: 1, per_page: 15, total: catalog.length },
          }),
        });
      }
      if (request.method() !== "POST" && request.method() !== "PUT") return route.fallback();

      payloads.push(request.postDataJSON());
      const response = await route.fetch();
      const saved = (await response.json()).data as SavedProcedure;
      const index = catalog.findIndex((item) => item.id === saved.id);
      if (index === -1) catalog.push(saved);
      else catalog[index] = saved;

      return route.fulfill({ response });
    },
  );

  return payloads;
}

function cardHeader(page: Page, name: string) {
  return page.getByRole("heading", { name, exact: true }).locator("..");
}

test.describe("procedimentos — categoria", () => {
  test("criar com categoria envia o valor do enum e o cartão novo mostra o rótulo sem recarregar", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const payloads = await serveCatalogFromSaves(page, [{ ...PROCEDURES[0] }]);
    await page.goto("/procedures");

    await page.getByRole("button", { name: "Novo procedimento" }).click();
    const drawer = page.getByRole("dialog");
    await drawer.getByLabel("Nome *").fill("Toxina Botulínica");
    await drawer.getByLabel("Preço (R$) *").fill("900");
    await expect(drawer.getByLabel("Categoria")).toHaveText("Sem categoria");
    await drawer.getByLabel("Categoria").click();
    await expect(page.getByRole("option")).toHaveText(CATEGORY_OPTIONS);
    await page.getByRole("option", { name: "Injetáveis" }).click();
    await drawer.getByRole("button", { name: "Criar procedimento" }).click();

    await expect(page.getByText("Procedimento criado com sucesso.")).toBeVisible();
    expect(payloads).toHaveLength(1);
    expect(payloads[0]).toMatchObject({ name: "Toxina Botulínica", category: "injectable" });
    await expect(cardHeader(page, "Toxina Botulínica")).toContainText("Injetáveis");
  });

  test("trocar a categoria na edição grava a nova e escolher Sem categoria envia null e tira o rótulo", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const payloads = await serveCatalogFromSaves(page, [{ ...PROCEDURES[0] }]);
    await page.goto("/procedures");

    const header = cardHeader(page, "Limpeza de Pele");
    await expect(header).toContainText("Facial");

    await page.getByRole("button", { name: "Editar Limpeza de Pele" }).click();
    const drawer = page.getByRole("dialog");
    await expect(drawer.getByLabel("Categoria")).toHaveText("Facial");
    await drawer.getByLabel("Categoria").click();
    await page.getByRole("option", { name: "Corporal" }).click();
    await drawer.getByRole("button", { name: "Salvar" }).click();

    await expect(header).toContainText("Corporal");
    expect(payloads).toHaveLength(1);
    expect(payloads[0]).toMatchObject({ category: "body" });

    await page.getByRole("button", { name: "Editar Limpeza de Pele" }).click();
    await expect(drawer.getByLabel("Categoria")).toHaveText("Corporal");
    await drawer.getByLabel("Categoria").click();
    await page.getByRole("option", { name: "Sem categoria" }).click();
    await drawer.getByRole("button", { name: "Salvar" }).click();

    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(header).toHaveText("Limpeza de Pele");
    expect(payloads).toHaveLength(2);
    expect(payloads[1]).toHaveProperty("category", null);
  });

  test("categoria fora do enum recusada pelo servidor aparece abaixo do select sem toast e o drawer segue aberto", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const isCollection = (url: URL) => url.pathname === "/api/proxy/api/v1/procedures";
    const sendOutOfEnumCategory = async (route: Route) => {
      const request = route.request();
      if (request.method() !== "POST") return route.fallback();
      return route.continue({
        postData: JSON.stringify({ ...request.postDataJSON(), category: "spa" }),
      });
    };
    await page.route(isCollection, sendOutOfEnumCategory);
    await page.goto("/procedures");

    await page.getByRole("button", { name: "Novo procedimento" }).click();
    const drawer = page.getByRole("dialog");
    await drawer.getByLabel("Nome *").fill("Day Spa");
    await drawer.getByLabel("Preço (R$) *").fill("300");
    await drawer.getByLabel("Categoria").click();
    await page.getByRole("option", { name: "Outros" }).click();
    await drawer.getByRole("button", { name: "Criar procedimento" }).click();

    await expect(drawer.getByLabel("Categoria").locator("xpath=following-sibling::p")).toHaveText(
      "O valor do campo categoria é inválido.",
    );
    await expect.soft(drawer).toBeVisible();

    await page.unroute(isCollection, sendOutOfEnumCategory);
    await drawer.getByRole("button", { name: "Criar procedimento" }).click();

    await expect(page.getByText("Procedimento criado com sucesso.")).toBeVisible();
    await expect(page.locator("[data-sonner-toast]")).toHaveCount(1);
  });

  test("recusa do servidor sem campo de categoria continua virando toast", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.route(
      (url) => url.pathname === `/api/proxy/api/v1/procedures/${IDS.procedure}`,
      async (route) => {
        if (route.request().method() !== "PUT") return route.fallback();
        return route.fulfill({
          status: 422,
          contentType: "application/json",
          body: JSON.stringify(
            apiError("VALIDATION_ERROR", "Os dados fornecidos são inválidos.", {
              name: ["Já existe um procedimento com este nome."],
            }),
          ),
        });
      },
    );
    await page.goto("/procedures");

    await page.getByRole("button", { name: "Editar Limpeza de Pele" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Salvar" }).click();

    await expect(page.getByText("Já existe um procedimento com este nome.")).toBeVisible();
    await expect.soft(page.getByRole("dialog")).toBeVisible();
  });
});
