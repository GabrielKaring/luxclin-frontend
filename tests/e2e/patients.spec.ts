import { expect, test } from "@playwright/test";
import { seedAuth, switchAuth } from "./fixtures/auth";
import { apiError, mockProxy } from "./fixtures/proxy-mock";
import { IDS } from "./stub/fixtures";

const VALID_CPF = "529.982.247-25";

const DEVICE_AHEAD = "America/Sao_Paulo";

const LIST_COLUMNS = ["Paciente", "Contato", "Sessões", "Última visita", "Ações"];

const PAGE_SIZE = 8;
const TOTAL_CLIENTS = 27;

function clientPage(pageNumber: number) {
  const items = Array.from({ length: TOTAL_CLIENTS }, (_, index) => ({
    id: `client-${index + 1}`,
    full_name: `Paciente ${index + 1}`,
    cpf: `000.000.000-${String(index + 1).padStart(2, "0")}`,
    phone: "(48) 90000-0000",
    email: null,
    birth_date: null,
    age: null,
    gender: null,
    notes: null,
    guardian_name: null,
    guardian_cpf: null,
    is_active: true,
    is_vip: false,
    created_at: "2026-08-01T12:00:00",
    updated_at: "2026-08-01T12:00:00",
    completed_sessions: 0,
    last_visit: null,
    is_new: true,
  }));

  const start = (pageNumber - 1) * PAGE_SIZE;

  return {
    data: items.slice(start, start + PAGE_SIZE),
    meta: {
      current_page: pageNumber,
      last_page: Math.ceil(TOTAL_CLIENTS / PAGE_SIZE),
      per_page: PAGE_SIZE,
      total: TOTAL_CLIENTS,
    },
  };
}

function gate(): { held: Promise<void>; release: () => void } {
  let release = (): void => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { held, release: () => release() };
}

async function routeClientList(
  page: import("@playwright/test").Page,
  respond: (pageNumber: number) => unknown,
): Promise<void> {
  await page.route(
    (url) => url.pathname === "/api/proxy/api/v1/clients",
    async (route) => {
      if (route.request().method() !== "GET") return route.fallback();
      const requested = Number(new URL(route.request().url()).searchParams.get("page") ?? 1);
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(respond(requested)),
      });
    },
  );
}

test.describe("clientes — lista", () => {
  test("lista carrega os clientes do stub (ativo e inativo)", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/patients");

    await expect(
      page.getByRole("heading", { name: "Pacientes" }),
    ).toBeVisible();
    await expect(page.getByText("Paciente E2E", { exact: true })).toBeVisible();
    await expect(page.getByText("Paciente Inativo E2E")).toBeVisible();
    await expect(page.getByText("Inativo", { exact: true })).toBeVisible();

    await expect(page.getByText("Mostrando 1 a 2 de 2 pacientes")).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Paginação" })).toHaveCount(0);
  });

  test("clicar em qualquer célula da linha abre o perfil do paciente, mantendo a cor do avatar do paciente", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/patients");

    await expect(page.getByText("Mostrando 1 a 2 de 2 pacientes")).toBeVisible();

    const listColor = await page
      .getByRole("row", { name: /Paciente E2E/ })
      .getByText("PE", { exact: true })
      .evaluate((element) => getComputedStyle(element).backgroundColor);

    expect(listColor).not.toBe("rgba(0, 0, 0, 0)");
    expect(listColor).toMatch(/^rgba?\(/);

    const lastVisitCell = page
      .getByRole("row", { name: /Paciente E2E/ })
      .getByRole("cell", { name: "15/08/2026" });
    await expect(lastVisitCell).toBeVisible();
    const box = await lastVisitCell.boundingBox();
    expect(box).not.toBeNull();
    await page.mouse.click(box!.x + box!.width / 2, box!.y + box!.height / 2);

    await expect(page).toHaveURL(new RegExp(`/patients/${IDS.client}$`));
    await expect(page.getByRole("heading", { name: "Paciente E2E" })).toBeVisible();

    const profileColor = await page
      .getByText("PE", { exact: true })
      .evaluate((element) => getComputedStyle(element).backgroundColor);

    expect(profileColor).toBe(listColor);
  });

  test("sem cadastro o vazio convida a criar, e a busca sem resultado cita o termo e pode ser limpa, sempre com o cabeçalho de colunas na tela", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const state = { empty: true };
    await page.route(
      (url) => url.pathname === "/api/proxy/api/v1/clients",
      async (route) => {
        if (route.request().method() !== "GET") return route.fallback();
        const url = new URL(route.request().url());
        const term = url.searchParams.get("search") ?? "";
        if (!state.empty && !term) return route.fallback();
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            data: [],
            meta: { current_page: 1, last_page: 1, per_page: 8, total: 0 },
          }),
        });
      },
    );
    await page.goto("/patients");

    const convite = page.getByRole("heading", { name: "Nenhum paciente encontrado" }).locator("..");
    await expect(convite).toContainText(
      "O cadastro do paciente é o que liga agenda, prontuário e histórico de atendimento.",
    );
    await expect
      .soft(page.getByRole("columnheader"))
      .toHaveText(["Paciente", "Contato", "Sessões", "Última visita", "Ações"]);
    await expect.soft(page.getByText(/Mostrando \d+ a \d+ de/)).toHaveCount(0);

    await convite.getByRole("button", { name: "Cadastrar paciente" }).click();
    await expect(
      page.getByRole("dialog").getByRole("heading", { name: "Novo paciente" }),
    ).toBeVisible();
    await page.keyboard.press("Escape");

    state.empty = false;
    await page.reload();
    await expect(page.getByText("Paciente E2E", { exact: true })).toBeVisible();

    const busca = page.getByPlaceholder("Buscar por nome, CPF ou telefone...");
    await busca.fill("zezinho");

    const semResultado = page
      .getByRole("heading", { name: "Nenhum paciente encontrado" })
      .locator("..");
    await expect(semResultado).toContainText("Nenhum paciente corresponde a “zezinho”.");
    await expect
      .soft(semResultado.getByRole("button", { name: "Cadastrar paciente" }))
      .toHaveCount(0);
    await expect.soft(page.getByRole("columnheader", { name: "Paciente" })).toBeVisible();
    await expect.soft(page.getByText("Paciente E2E", { exact: true })).toHaveCount(0);

    await semResultado.getByRole("button", { name: "Limpar busca" }).click();

    await expect.soft(busca).toHaveValue("");
    await expect(page.getByText("Paciente E2E", { exact: true })).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Nenhum paciente encontrado" }),
    ).toHaveCount(0);
  });

  test("falha ao carregar a lista mostra o erro com nova tentativa, que traz os pacientes", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    let failing = true;
    await page.route(
      (url) => url.pathname === "/api/proxy/api/v1/clients",
      async (route) => {
        if (route.request().method() !== "GET" || !failing) return route.fallback();
        await route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify(apiError("SERVER_ERROR", "boom")),
        });
      },
    );
    await page.goto("/patients");

    await expect(
      page.getByRole("heading", { name: "Não foi possível carregar os pacientes" }),
    ).toBeVisible();
    await expect.soft(page.getByRole("table", { name: "Pacientes" })).toHaveCount(0);

    failing = false;
    await page.getByRole("button", { name: "Tentar novamente" }).click();

    await expect(page.getByText("Paciente E2E", { exact: true })).toBeVisible();
    await expect
      .soft(page.getByRole("heading", { name: "Não foi possível carregar os pacientes" }))
      .toHaveCount(0);
  });

  test("filtro 'Ativos' esconde o cliente inativo", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/patients");

    // active=true no stub -> só "Paciente E2E". Exato para não casar "Inativos".
    await page.getByRole("button", { name: "Ativos", exact: true }).click();

    await expect(page.getByText("Paciente E2E", { exact: true })).toBeVisible();
    await expect(page.getByText("Paciente Inativo E2E")).toHaveCount(0);
  });

  test("filtro 'Inativos' mostra apenas o cliente inativo", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/patients");

    await page.getByRole("button", { name: "Inativos", exact: true }).click();

    await expect(page.getByText("Paciente Inativo E2E")).toBeVisible();
    await expect(page.getByText("Paciente E2E", { exact: true })).toHaveCount(0);
  });

  test("a situação escolhida fica marcada como pressionada, e só ela", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/patients");

    const grupo = page.getByRole("group", { name: "Filtrar pacientes por situação" });
    const todos = grupo.getByRole("button", { name: "Todos", exact: true });
    const ativos = grupo.getByRole("button", { name: "Ativos", exact: true });
    const inativos = grupo.getByRole("button", { name: "Inativos", exact: true });

    await expect.soft(todos).toHaveAttribute("aria-pressed", "true");
    await expect.soft(ativos).toHaveAttribute("aria-pressed", "false");
    await expect.soft(inativos).toHaveAttribute("aria-pressed", "false");

    await inativos.click();

    await expect(inativos).toHaveAttribute("aria-pressed", "true");
    await expect.soft(todos).toHaveAttribute("aria-pressed", "false");
    await expect.soft(ativos).toHaveAttribute("aria-pressed", "false");

    await ativos.click();

    await expect(ativos).toHaveAttribute("aria-pressed", "true");
    await expect.soft(inativos).toHaveAttribute("aria-pressed", "false");
  });

  test("a tira numerada anda entre as páginas e a frase acompanha o intervalo", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await routeClientList(page, clientPage);
    await page.goto("/patients");

    const paginacao = page.getByRole("navigation", { name: "Paginação" });

    await expect(page.getByText("Mostrando 1 a 8 de 27 pacientes")).toBeVisible();
    await expect.soft(page.getByRole("link", { name: "Paciente 1", exact: true })).toBeVisible();
    await expect
      .soft(paginacao.getByRole("button", { name: "Página 1" }))
      .toHaveAttribute("aria-current", "page");
    await expect.soft(paginacao.getByRole("button", { name: "Página anterior" })).toBeDisabled();
    await expect.soft(paginacao.getByRole("button", { name: "Página 3" })).toHaveCount(0);
    await expect.soft(paginacao.getByRole("button", { name: "Página 4" })).toBeVisible();

    await paginacao.getByRole("button", { name: "Página 2" }).click();

    await expect(page.getByText("Mostrando 9 a 16 de 27 pacientes")).toBeVisible();
    await expect.soft(page.getByRole("link", { name: "Paciente 9", exact: true })).toBeVisible();
    await expect
      .soft(paginacao.getByRole("button", { name: "Página 2" }))
      .toHaveAttribute("aria-current", "page");
    await expect
      .soft(paginacao.getByRole("button", { name: "Página 1" }))
      .not.toHaveAttribute("aria-current", "page");

    await paginacao.getByRole("button", { name: "Página 4" }).click();

    await expect(page.getByText("Mostrando 25 a 27 de 27 pacientes")).toBeVisible();
    await expect.soft(page.getByRole("link", { name: "Paciente 25", exact: true })).toBeVisible();
    await expect.soft(page.getByRole("link", { name: "Paciente 24", exact: true })).toHaveCount(0);
    await expect.soft(paginacao.getByRole("button", { name: "Próxima página" })).toBeDisabled();

    await paginacao.getByRole("button", { name: "Página anterior" }).click();

    await expect(page.getByText("Mostrando 17 a 24 de 27 pacientes")).toBeVisible();
  });

  test("trocar de página mantém as linhas até a nova chegar, mas trocar a situação limpa a lista antiga", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const gates = { page2: gate(), ativos: gate() };

    await page.route(
      (url) => url.pathname === "/api/proxy/api/v1/clients",
      async (route) => {
        if (route.request().method() !== "GET") return route.fallback();
        const params = new URL(route.request().url()).searchParams;
        if (params.get("active") === "true") await gates.ativos.held;
        else if (params.get("page") === "2") await gates.page2.held;
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(clientPage(Number(params.get("page") ?? 1))),
        });
      },
    );
    await page.goto("/patients");

    const paginacao = page.getByRole("navigation", { name: "Paginação" });
    await expect(page.getByText("Mostrando 1 a 8 de 27 pacientes")).toBeVisible();

    await paginacao.getByRole("button", { name: "Página 2" }).click();

    await expect(paginacao.getByRole("button", { name: "Página 2" })).toBeDisabled();
    await expect.soft(paginacao.getByRole("button", { name: "Próxima página" })).toBeDisabled();
    await expect.soft(page.getByRole("link", { name: "Paciente 1", exact: true })).toBeVisible();
    await expect.soft(page.getByText("Carregando pacientes")).toHaveCount(0);
    await expect.soft(page.getByText("Mostrando 1 a 8 de 27 pacientes")).toBeVisible();

    gates.page2.release();

    await expect(page.getByRole("link", { name: "Paciente 9", exact: true })).toBeVisible();
    await expect.soft(page.getByText("Mostrando 9 a 16 de 27 pacientes")).toBeVisible();

    await page.getByRole("button", { name: "Ativos", exact: true }).click();

    await expect(page.getByText("Carregando pacientes")).toBeVisible();
    await expect.soft(page.getByRole("link", { name: "Paciente 9", exact: true })).toHaveCount(0);
    await expect.soft(page.getByText(/Mostrando \d+ a \d+ de/)).toHaveCount(0);

    gates.ativos.release();

    await expect(page.getByRole("link", { name: "Paciente 1", exact: true })).toBeVisible();
    await expect(page.getByText("Mostrando 1 a 8 de 27 pacientes")).toBeVisible();
  });
});

test.describe("clientes — colunas da lista com o dispositivo à frente da clínica", () => {
  test.use({ timezoneId: DEVICE_AHEAD });

  test("cada linha traz contato, sessões concluídas e a última visita no dia da clínica, ou 'Nenhuma ainda', e o CPF não aparece", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/patients");

    const regular = page.getByRole("row", { name: /Paciente E2E/ });
    const inactive = page.getByRole("row", { name: /Paciente Inativo E2E/ });

    await expect(page.getByRole("columnheader")).toHaveText(LIST_COLUMNS);
    await expect(regular.getByRole("cell")).toHaveText([
      /Paciente E2E/,
      "(48) 90000-0000paciente@luxclin.app.br",
      "7",
      "15/08/2026",
      "",
    ]);
    await expect(inactive.getByRole("cell")).toHaveText([
      /Paciente Inativo E2E/,
      "(48) 91111-1111inativo@luxclin.app.br",
      "0",
      "Nenhuma ainda",
      "",
    ]);
    await expect.soft(page.getByText("000.000.000-00")).toHaveCount(0);
    await expect.soft(inactive.getByText("Nova", { exact: true })).toBeVisible();
    await expect.soft(regular.getByText("VIP", { exact: true })).toBeVisible();
    await expect.soft(regular.getByText("Nova", { exact: true })).toHaveCount(0);
  });

  test("paciente VIP e nova mostra os dois selos ao lado do nome", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await page.route(
      (url) => url.pathname === "/api/proxy/api/v1/clients",
      async (route) => {
        if (route.request().method() !== "GET") return route.fallback();
        const response = await route.fetch();
        const json = await response.json();
        const data = json.data.map((client: { id: string }) =>
          client.id === IDS.client ? { ...client, is_new: true } : client,
        );
        await route.fulfill({ response, json: { ...json, data } });
      },
    );
    await page.goto("/patients");

    const regular = page.getByRole("row", { name: /Paciente E2E/ });
    await expect(regular.getByText("VIP", { exact: true })).toBeVisible();
    await expect(regular.getByText("Nova", { exact: true })).toBeVisible();
  });
});

test.describe("clientes — perfil", () => {
  test("abrir um cliente carrega o perfil com as abas", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto(`/patients/${IDS.client}`);

    await expect(page.getByRole("heading", { name: "Paciente E2E" })).toBeVisible();
    await expect(page.getByRole("tab")).toHaveText([/^Dados cadastrais$/, /^Agendamentos/]);
  });

  test("o botão Editar do perfil aparece para dono, admin e recepção, e não para o profissional", async ({
    page,
    context,
  }) => {
    const expected = { owner: 1, admin: 1, receptionist: 1, professional: 0 } as const;

    for (const [role, count] of Object.entries(expected)) {
      await switchAuth(context, { role: role as keyof typeof expected });
      await page.goto(`/patients/${IDS.client}`);

      await expect(page.getByRole("heading", { level: 1, name: "Paciente E2E" })).toBeVisible();
      await expect(page.getByRole("button", { name: "Editar", exact: true }), role).toHaveCount(count);
    }
  });

  test("atendimento em andamento é listado na aba com o rótulo do seu status", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto(`/patients/${IDS.client}`);
    await page.getByRole("tab", { name: /Agendamentos/ }).click();

    const inProgress = page
      .getByRole("tabpanel")
      .getByRole("listitem")
      .filter({ hasText: "Massagem Relaxante" });

    await expect(inProgress).toHaveCount(1);
    await expect.soft(inProgress).toContainText("Em andamento");
    await expect.soft(page.getByRole("tabpanel").getByRole("listitem")).toHaveCount(3);
  });

  test("o nascimento é exibido no dia informado, acompanhado da idade", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    // O backend entrega `birth_date` como data pura (sem hora). Interpretá-la em
    // UTC recuaria um dia em America/Sao_Paulo: 05/03 viraria 04/03.
    await page.route(
      (url) => url.pathname === `/api/proxy/api/v1/clients/${IDS.client}`,
      async (route) => {
        if (route.request().method() !== "GET") return route.fallback();
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            data: {
              id: IDS.client,
              full_name: "Paciente E2E",
              cpf: "000.000.000-00",
              phone: "(48) 90000-0000",
              email: "paciente@luxclin.app.br",
              birth_date: "1990-03-05",
              age: 36,
              gender: null,
              notes: null,
              guardian_name: null,
              guardian_cpf: null,
              is_active: true,
              created_at: "2026-08-01T12:00:00",
              updated_at: "2026-08-01T12:00:00",
            },
          }),
        });
      },
    );
    await page.goto(`/patients/${IDS.client}`);

    await expect(page.getByText("05/03/1990 · 36 anos")).toBeVisible();
    await expect(page.getByText("04/03/1990")).toHaveCount(0);
  });

  test("id inexistente mostra o vazio de paciente não encontrado sem insistir no servidor", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    let calls = 0;
    await page.route(
      (url) => url.pathname === "/api/proxy/api/v1/clients/nao-existe",
      async (route) => {
        if (route.request().method() !== "GET") return route.fallback();
        calls += 1;
        await route.fulfill({
          status: 404,
          contentType: "application/json",
          body: JSON.stringify(apiError("NOT_FOUND", "Cliente não encontrado.")),
        });
      },
    );
    await page.goto("/patients/nao-existe");

    await expect(
      page.getByRole("heading", { name: "Paciente não encontrado" }),
    ).toBeVisible();
    await expect
      .soft(page.getByRole("heading", { name: "Não foi possível carregar o paciente" }))
      .toHaveCount(0);
    await expect.soft(page.getByRole("button", { name: "Tentar novamente" })).toHaveCount(0);
    await expect
      .soft(page.getByRole("heading", { level: 1, name: "Paciente", exact: true }))
      .toBeVisible();
    await expect.soft(page.getByRole("link", { name: "Voltar para pacientes" })).toBeVisible();

    expect(calls, "requisições ao perfil do paciente").toBe(1);
  });

  test("falha de carga oferece nova tentativa, que traz o perfil", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    let failing = true;
    await page.route(
      (url) => url.pathname === `/api/proxy/api/v1/clients/${IDS.client}`,
      async (route) => {
        if (route.request().method() !== "GET" || !failing) return route.fallback();
        await route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify(apiError("SERVER_ERROR", "boom")),
        });
      },
    );
    await page.goto(`/patients/${IDS.client}`);

    await expect(
      page.getByRole("heading", { name: "Não foi possível carregar o paciente" }),
    ).toBeVisible();
    await expect.soft(page.getByRole("heading", { name: "Paciente não encontrado" })).toHaveCount(0);
    await expect
      .soft(page.getByRole("heading", { level: 1, name: "Paciente", exact: true }))
      .toBeVisible();
    await expect.soft(page.getByRole("link", { name: "Voltar para pacientes" })).toBeVisible();

    failing = false;
    await page.getByRole("button", { name: "Tentar novamente" }).click();

    await expect(page.getByRole("heading", { name: "Paciente E2E" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "Dados cadastrais" })).toBeVisible();
    await expect(page.getByRole("tablist", { name: "Dados e agendamentos do paciente" })).toBeVisible();
  });
});

test.describe("clientes — cadastro", () => {
  async function fillClientForm(page: import("@playwright/test").Page): Promise<void> {
    await page.getByRole("button", { name: "Novo paciente" }).first().click();

    await page.getByLabel("Nome completo *").fill("Paciente Novo E2E");
    await page.getByLabel("CPF *").fill(VALID_CPF);
    await page.getByLabel("Data de nascimento *").fill("1990-01-01");
    await page.getByLabel("Telefone *").fill("(48) 99999-9999");

    // Gênero é um Radix Select (trigger id="gender" associado ao Label).
    await page.getByLabel("Gênero *").click();
    await page.getByRole("option", { name: "Feminino" }).click();
  }

  test("preencher e cadastrar exibe o toast de sucesso", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/patients");

    await fillClientForm(page);
    await page.getByRole("button", { name: "Cadastrar paciente" }).click();

    await expect(page.getByText("Paciente cadastrado com sucesso.")).toBeVisible();
  });

  test("CPF inválido reprova na validação Zod (pt-BR) e não envia", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/patients");

    await page.getByRole("button", { name: "Novo paciente" }).first().click();
    await page.getByLabel("Nome completo *").fill("Paciente Novo E2E");
    await page.getByLabel("CPF *").fill("111.111.111-11");
    await page.getByLabel("Data de nascimento *").fill("1990-01-01");
    await page.getByLabel("Telefone *").fill("(48) 99999-9999");
    await page.getByLabel("Gênero *").click();
    await page.getByRole("option", { name: "Feminino" }).click();
    await page.getByRole("button", { name: "Cadastrar paciente" }).click();

    await expect(page.getByText("CPF inválido (dígito verificador)")).toBeVisible();
    await expect(page.getByText("Paciente cadastrado com sucesso.")).toHaveCount(0);
  });

  test("CPF já cadastrado (409 RESOURCE_CONFLICT) exibe a mensagem do backend", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/patients");

    await fillClientForm(page);

    await mockProxy(page, {
      "POST api/v1/clients": {
        status: 409,
        body: {
          error: true,
          code: "RESOURCE_CONFLICT",
          message: "Já existe um cliente com este CPF.",
        },
      },
    });
    await page.getByRole("button", { name: "Cadastrar paciente" }).click();

    await expect(page.getByText("Já existe um cliente com este CPF.")).toBeVisible();
  });

  test("paciente menor de idade exige o responsável, e o cadastro envia o nome e o CPF dele", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const posts: Record<string, unknown>[] = [];
    page.on("request", (request) => {
      if (request.method() === "POST" && new URL(request.url()).pathname === "/api/proxy/api/v1/clients") {
        posts.push(request.postDataJSON());
      }
    });
    await page.goto("/patients");

    await fillClientForm(page);
    await page.getByLabel("Data de nascimento *").fill("2015-06-10");
    await page.getByRole("button", { name: "Cadastrar paciente" }).click();

    await expect(page.getByText("Obrigatório para menores de 18 anos")).toHaveCount(2);
    expect(posts).toHaveLength(0);

    await page.getByLabel("Nome do responsável *").fill("João Silva");
    await page.getByLabel("CPF do responsável *").fill("11144477735");
    await page.getByRole("button", { name: "Cadastrar paciente" }).click();

    await expect(page.getByText("Paciente cadastrado com sucesso.")).toBeVisible();
    expect(posts).toHaveLength(1);
    expect(posts[0]).toMatchObject({ guardian_name: "João Silva", guardian_cpf: "11144477735" });
  });
});
