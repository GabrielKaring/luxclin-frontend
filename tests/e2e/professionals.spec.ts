import { expect, test, type BrowserContext, type Locator, type Page, type Route } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { apiError } from "./fixtures/proxy-mock";
import { CATALOG_IDS, IDS, ROSTER_IDS, type Fault, type Role } from "./stub/fixtures";

const PAGE_URL = "/professionals";
const TEAM_ENDPOINT = "/api/proxy/api/v1/professionals";
const METRICS_ENDPOINT = "/api/proxy/api/v1/financial/revenue-by-professional";
const PROCEDURES_ENDPOINT = "/api/proxy/api/v1/procedures";
const ROSTER_BY_NAME = ["Ana Ausente", "Bruno Convidado", "Carla Inativa", "Dra. E2E", "Owner E2E"];
const MID_AUGUST = new Date("2026-08-15T15:00:00Z");
const LOAD_FAILED = "Não foi possível carregar os profissionais";
const UNCONFIRMED = "Não conseguimos confirmar seu acesso";

async function openAs(
  page: Page,
  context: BrowserContext,
  opts: { role?: Role; fault?: Fault } = {},
): Promise<void> {
  await seedAuth(context, { role: opts.role ?? "admin", fault: opts.fault });
  await page.goto(PAGE_URL);
}

const CARD_OF_AGENDA_LINK = "ancestor::div[.//h3][1]";

const cardNames = (page: Page): Locator =>
  page.locator(`xpath=//a[starts-with(@aria-label, 'Ver agenda de ')]/${CARD_OF_AGENDA_LINK}//h3`);

const card = (page: Page, name: string): Locator =>
  page
    .getByRole("link", { name: `Ver agenda de ${name}`, exact: true })
    .locator(`xpath=${CARD_OF_AGENDA_LINK}`);

const figure = (scope: Locator, label: string): Locator =>
  scope.locator("dt", { hasText: label }).locator("xpath=following-sibling::dd[1]");

const indicator = (page: Page, label: string): Locator =>
  page.getByText(label, { exact: true }).locator("..");

const searchBox = (page: Page): Locator => page.getByRole("searchbox", { name: "Buscar profissional" });

function onEndpoint(path: string) {
  return (url: URL) => url.pathname === path;
}

test.describe("listagem da equipe", () => {
  test("mostra a equipe por nome em duas colunas, com status, função, registro, especialidades e números do mês", async ({
    page,
    context,
  }) => {
    await openAs(page, context, { fault: "professionals-roster" });

    await expect(page.getByText("5 na equipe · 4 ativos", { exact: true })).toBeVisible();
    await expect(cardNames(page)).toHaveText(ROSTER_BY_NAME);

    const onLeave = card(page, "Ana Ausente");
    await expect.soft(onLeave.getByText("Em ausência até 05/10", { exact: true })).toBeVisible();
    await expect.soft(onLeave.getByText("Convite pendente")).toHaveCount(0);
    await expect.soft(onLeave.getByText("Esteticista", { exact: true })).toBeVisible();

    const invited = card(page, "Bruno Convidado");
    await expect.soft(invited.getByText("Convite pendente", { exact: true })).toBeVisible();
    await expect.soft(invited.getByText(/Em ausência/)).toHaveCount(0);
    await expect.soft(invited.getByText("CRM 999", { exact: true })).toBeVisible();

    const inactive = card(page, "Carla Inativa");
    await expect.soft(inactive.getByText("Inativo", { exact: true })).toBeVisible();
    await expect.soft(inactive.getByText(/Em ausência|Convite pendente/)).toHaveCount(0);
    await expect.soft(inactive.getByText("Fisioterapeuta · CREFITO 777", { exact: true })).toBeVisible();
    await expect
      .soft(inactive.getByRole("list", { name: "Especialidades" }).getByRole("listitem"))
      .toHaveText(["Corporal", "Tecnologia"]);

    const attending = card(page, "Dra. E2E");
    await expect.soft(attending.getByText("Ativo", { exact: true })).toBeVisible();
    await expect.soft(figure(attending, "Sessões · mês")).toHaveText("10");
    await expect.soft(figure(attending, "Receita · mês")).toHaveText("R$ 2.150,00");
    await expect.soft(figure(attending, "Repasse · mês")).toHaveText("R$ 295,00");

    const owner = card(page, "Owner E2E");
    await expect.soft(owner.getByText("Ativo", { exact: true })).toBeVisible();
    await expect.soft(owner.getByText("·", { exact: true })).toHaveCount(0);
    for (const label of ["Sessões · mês", "Receita · mês", "Repasse · mês"]) {
      await expect.soft(figure(owner, label), label).toHaveText("—");
    }

    const first = await card(page, "Ana Ausente").boundingBox();
    const second = await card(page, "Bruno Convidado").boundingBox();
    expect(Math.abs((second?.y ?? 0) - (first?.y ?? Infinity))).toBeLessThan(2);
    expect(second?.x).toBeGreaterThan(first?.x ?? Infinity);
  });

  test("as abas mostram a contagem e filtram, com quem está em ausência ou convidado entre os ativos", async ({
    page,
    context,
  }) => {
    await openAs(page, context, { fault: "professionals-roster" });

    await expect.soft(page.getByRole("tab", { name: /^Todos/ })).toHaveText("Todos5");
    await expect.soft(page.getByRole("tab", { name: /^Ativos/ })).toHaveText("Ativos4");
    await expect.soft(page.getByRole("tab", { name: /^Inativos/ })).toHaveText("Inativos1");

    await page.getByRole("tab", { name: /^Ativos/ }).click();
    await expect(cardNames(page)).toHaveText(["Ana Ausente", "Bruno Convidado", "Dra. E2E", "Owner E2E"]);

    await page.getByRole("tab", { name: /^Inativos/ }).click();
    await expect(cardNames(page)).toHaveText(["Carla Inativa"]);

    await page.getByRole("tab", { name: /^Todos/ }).click();
    await expect(cardNames(page)).toHaveText(ROSTER_BY_NAME);
  });

  test("a busca encontra por nome, função, registro e especialidade, e sem resultado oferece limpar", async ({
    page,
    context,
  }) => {
    await openAs(page, context, { fault: "professionals-roster" });
    await expect(cardNames(page)).toHaveCount(ROSTER_BY_NAME.length);

    const cases: [string, string[]][] = [
      ["bruno", ["Bruno Convidado"]],
      ["esteticista", ["Ana Ausente"]],
      ["crefito", ["Carla Inativa"]],
      ["facial", ["Ana Ausente", "Dra. E2E"]],
    ];
    for (const [term, expected] of cases) {
      await searchBox(page).fill(term);
      await expect.soft(cardNames(page), term).toHaveText(expected);
    }

    await searchBox(page).fill("zzz");
    await expect(page.getByText("Nenhum profissional encontrado", { exact: true })).toBeVisible();
    await expect(cardNames(page)).toHaveCount(0);

    await page.getByRole("button", { name: "Limpar busca" }).click();
    await expect(cardNames(page)).toHaveText(ROSTER_BY_NAME);
    await expect(searchBox(page)).toHaveValue("");
  });

  test("os atalhos abrem a agenda e o financeiro filtrados pelo profissional do card", async ({
    page,
    context,
  }) => {
    await openAs(page, context, { fault: "professionals-roster" });

    await page.getByRole("link", { name: "Ver agenda de Dra. E2E", exact: true }).click();
    await expect(page).toHaveURL(`/appointments?professional=${IDS.professional}`, { timeout: 15_000 });

    await page.goto(PAGE_URL);
    await page.getByRole("link", { name: "Financeiro de Bruno Convidado", exact: true }).click();
    await expect(page).toHaveURL(`/financial?professional=${ROSTER_IDS.invited}`, { timeout: 15_000 });
  });
});

test.describe("indicadores do mês", () => {
  test("com comissão, mostram os quatro números do mês com a variação sobre o mês anterior", async ({
    page,
    context,
  }) => {
    await page.clock.setFixedTime(MID_AUGUST);
    await openAs(page, context);

    const expected = [
      { label: "Sessões no mês", value: "25", delta: "+56%" },
      { label: "Receita gerada", value: "R$ 4.200,00", delta: "+5%" },
      { label: "Repasse no mês", value: "R$ 575,00", delta: "+858%" },
      { label: "Ticket médio", value: "R$ 168,00", delta: "−33%" },
    ];
    for (const { label, value, delta } of expected) {
      const stat = indicator(page, label);
      await expect.soft(stat.getByText(value, { exact: true }), label).toBeVisible();
      await expect.soft(stat.getByText(delta, { exact: true }), label).toBeVisible();
    }
    await expect.soft(page.getByText(/Indicadores indisponíveis/)).toHaveCount(0);
  });

  test("sem comissão, nada de repasse aparece nem na faixa nem nos cards", async ({ page, context }) => {
    await openAs(page, context, { fault: "clinic-without-commission" });

    await expect(figure(card(page, "Dra. E2E"), "Receita · mês")).toHaveText("R$ 2.150,00");
    await expect.soft(indicator(page, "Sessões no mês")).toBeVisible();
    await expect.soft(indicator(page, "Receita gerada")).toBeVisible();
    await expect.soft(indicator(page, "Ticket médio")).toBeVisible();
    await expect.soft(page.getByText("Repasse no mês")).toHaveCount(0);
    await expect.soft(page.getByText("Repasse · mês")).toHaveCount(0);
  });

  test("num mês sem atendimento, o ticket e os cards mostram traço e nenhuma variação aparece", async ({
    page,
    context,
  }) => {
    await openAs(page, context, { fault: "revenue-by-professional-empty" });

    await expect(indicator(page, "Ticket médio").getByText("—", { exact: true })).toBeVisible();
    for (const label of ["Sessões no mês", "Receita gerada", "Repasse no mês", "Ticket médio"]) {
      await expect.soft(indicator(page, label).getByText(/%/), label).toHaveCount(0);
    }
    const attending = card(page, "Dra. E2E");
    await expect.soft(figure(attending, "Sessões · mês")).toHaveText("—");
    await expect.soft(figure(attending, "Receita · mês")).toHaveText("—");
  });

  test("se só as métricas falham, os cards continuam com traço e um aviso de indicadores indisponíveis", async ({
    page,
    context,
  }) => {
    await openAs(page, context, { fault: "revenue-by-professional-unavailable" });

    await expect(page.getByRole("status").filter({ hasText: "Indicadores indisponíveis" })).toBeVisible({
      timeout: 10_000,
    });
    for (const label of ["Sessões no mês", "Receita gerada", "Repasse no mês", "Ticket médio"]) {
      await expect.soft(indicator(page, label).getByText("—", { exact: true }), label).toBeVisible();
    }
    await expect.soft(cardNames(page)).toHaveText(["Dra. E2E", "Owner E2E"]);
    await expect.soft(figure(card(page, "Dra. E2E"), "Receita · mês")).toHaveText("—");
    await expect.soft(page.getByText(LOAD_FAILED)).toHaveCount(0);
  });
});

test.describe("estados da listagem", () => {
  test("mostra skeletons enquanto carrega e, se a listagem falha, o Tentar novamente traz os cards", async ({
    page,
    context,
  }) => {
    let failing = true;
    let release: () => void = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    const hold = async (route: Route) => {
      await held;
      return route.fallback();
    };
    await page.route(onEndpoint(METRICS_ENDPOINT), hold);
    await page.route(onEndpoint(TEAM_ENDPOINT), async (route) => {
      await held;
      if (!failing) return route.fallback();
      return route.fulfill({
        status: 500,
        json: apiError("SERVER_ERROR", "Falha ao carregar os profissionais."),
      });
    });

    await openAs(page, context);

    await expect.soft(page.getByRole("status").filter({ hasText: "Carregando indicadores" })).toBeVisible();
    await expect.soft(page.getByRole("status").filter({ hasText: "Carregando profissionais" })).toBeVisible();
    release();

    await expect(page.getByText(LOAD_FAILED)).toBeVisible({ timeout: 10_000 });
    await expect.soft(page.getByText(UNCONFIRMED)).toHaveCount(0);

    failing = false;
    await page.getByRole("button", { name: "Tentar novamente" }).click();
    await expect(cardNames(page)).toHaveText(["Dra. E2E", "Owner E2E"]);
    await expect.soft(page.getByText(LOAD_FAILED)).toHaveCount(0);
  });

  test("a listagem recusada com 403 mostra acesso não confirmado, e não o erro genérico", async ({
    page,
    context,
  }) => {
    await page.route(onEndpoint(TEAM_ENDPOINT), (route) =>
      route.fulfill({ status: 403, json: apiError("FORBIDDEN", "Acesso negado.") }),
    );
    await openAs(page, context);

    await expect(page.getByRole("heading", { name: UNCONFIRMED, exact: true })).toBeVisible({
      timeout: 10_000,
    });
    await expect.soft(page.getByText(LOAD_FAILED)).toHaveCount(0);
    await expect.soft(page.getByRole("button", { name: "Tentar novamente" })).toHaveCount(0);
    await expect.soft(cardNames(page)).toHaveCount(0);
  });

  test("sem ninguém cadastrado, mostra o estado vazio no lugar da busca e das abas, com o atalho para cadastrar", async ({
    page,
    context,
  }) => {
    await openAs(page, context, { fault: "professionals-empty" });

    const empty = page.getByRole("heading", { name: "Nenhum profissional cadastrado", exact: true });
    await expect(empty).toBeVisible();
    await expect.soft(page.getByText("0 na equipe · 0 ativos", { exact: true })).toBeVisible();
    await expect.soft(searchBox(page)).toHaveCount(0);
    await expect.soft(page.getByRole("tab")).toHaveCount(0);
    await expect.soft(page.getByText("Nenhum profissional encontrado")).toHaveCount(0);

    await empty.locator("..").getByRole("button", { name: "Novo profissional", exact: true }).click();
    await expect(page.getByRole("dialog", { name: "Novo profissional" })).toBeVisible();
  });
});

test.describe("acesso por papel", () => {
  for (const role of ["receptionist", "professional"] as const) {
    test(`${role} que abre a URL direto recebe acesso negado, sem dado da equipe`, async ({
      page,
      context,
    }) => {
      await openAs(page, context, { role });

      await expect(page.getByRole("heading", { name: "Sem permissão de acesso", exact: true })).toBeVisible();
      await expect
        .soft(page.getByText("Seu perfil não tem acesso à gestão de profissionais.", { exact: false }))
        .toBeVisible();
      await expect.soft(page.getByText(/na equipe/)).toHaveCount(0);
      await expect.soft(page.getByText("Carregando profissionais")).toHaveCount(0);
      await expect.soft(cardNames(page)).toHaveCount(0);
    });
  }

  test("o perfil recusado ao clicar no menu mostra acesso não confirmado, e não acesso negado", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/dashboard");
    const menuItem = page.getByRole("complementary").getByRole("link", { name: "Profissionais", exact: true });
    await expect(menuItem).toBeVisible();

    await seedAuth(context, { role: "admin", fault: "me-forbidden" });
    await menuItem.click();

    await expect(page).toHaveURL(PAGE_URL, { timeout: 15_000 });
    await expect(page.getByRole("heading", { name: UNCONFIRMED, exact: true })).toBeVisible();
    await expect.soft(page.getByRole("complementary")).toBeVisible();
    await expect.soft(page.getByRole("heading", { name: "Sem permissão de acesso" })).toHaveCount(0);
    await expect.soft(cardNames(page)).toHaveCount(0);
  });
});

type SavedProfessional = { id: string; name: string };

async function reflectSavedInTeam(page: Page): Promise<void> {
  let saved: SavedProfessional | null = null;
  await page.route(
    (url) => url.pathname.startsWith(TEAM_ENDPOINT),
    async (route) => {
      const request = route.request();
      const response = await route.fetch();
      if (request.method() !== "GET") {
        const body = await response.json();
        if (response.ok()) saved = body.data;
        return route.fulfill({ response, json: body });
      }
      const current = saved;
      if (!current || new URL(request.url()).pathname !== TEAM_ENDPOINT) return route.fulfill({ response });
      const { data } = (await response.json()) as { data: SavedProfessional[] };
      const team = [...data.filter((person) => person.id !== current.id), current].sort((a, b) =>
        a.name.localeCompare(b.name, "pt-BR"),
      );
      return route.fulfill({ response, json: { data: team } });
    },
  );
}

function recordTeamPosts(page: Page): string[] {
  const posts: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && new URL(request.url()).pathname === TEAM_ENDPOINT) {
      posts.push(request.url());
    }
  });
  return posts;
}

function teamRequest(page: Page, method: "POST" | "PUT", path = TEAM_ENDPOINT) {
  return page.waitForRequest(
    (request) => request.method() === method && new URL(request.url()).pathname === path,
  );
}

const field = (scope: Locator, label: RegExp): Locator =>
  scope.getByLabel(label).locator("xpath=ancestor::div[.//label][1]");

const proceduresGroup = (scope: Locator): Locator =>
  scope.getByRole("group", { name: "Procedimentos que realiza" });

async function openCreateDrawer(page: Page, context: BrowserContext): Promise<Locator> {
  await openAs(page, context, { fault: "professionals-roster" });
  await expect(cardNames(page)).toHaveCount(ROSTER_BY_NAME.length);
  await page.getByRole("button", { name: "Novo profissional", exact: true }).click();
  const drawer = page.getByRole("dialog", { name: "Novo profissional" });
  await expect(drawer).toBeVisible();
  return drawer;
}

test.describe("cadastro e edição", () => {
  test("o cadastro pede nome, e-mail, função com sugestões, registro e os procedimentos ativos de todas as páginas", async ({
    page,
    context,
  }) => {
    await page.route(onEndpoint(PROCEDURES_ENDPOINT), async (route) => {
      const url = new URL(route.request().url());
      if (url.searchParams.get("page") === "2") {
        return route.fulfill({
          json: {
            data: [{ id: "22222222-2222-4222-8222-2222222222c3", name: "Microagulhamento", is_active: true }],
            meta: { current_page: 2, last_page: 2, per_page: 15, total: 3 },
          },
        });
      }
      const response = await route.fetch();
      const body = await response.json();
      return route.fulfill({ response, json: { ...body, meta: { ...body.meta, last_page: 2 } } });
    });
    const drawer = await openCreateDrawer(page, context);

    await expect.soft(drawer.getByLabel(/^Nome completo/)).toBeVisible();
    await expect.soft(drawer.getByLabel(/^E-mail/)).toBeEditable();
    await expect
      .soft(drawer.getByLabel(/^Registro profissional/))
      .toHaveAttribute("placeholder", "CRM / CRBM / CREFITO");
    await expect(proceduresGroup(drawer).locator("label")).toHaveText([
      "Limpeza de Pele",
      "Drenagem Linfática",
      "Microagulhamento",
    ]);

    const jobTitle = drawer.getByLabel(/^Função/);
    await jobTitle.fill("fisio");
    await drawer.getByRole("option", { name: "Fisioterapeuta", exact: true }).click();
    await expect(jobTitle).toHaveValue("Fisioterapeuta");
  });

  test("cadastrar envia o formulário, fecha o drawer, avisa o convite pelo e-mail e mostra o card novo", async ({
    page,
    context,
  }) => {
    await reflectSavedInTeam(page);
    const drawer = await openCreateDrawer(page, context);

    await drawer.getByLabel(/^Nome completo/).fill("Helena Nova");
    await drawer.getByLabel(/^E-mail/).fill("helena.nova@luxclin.app.br");
    await drawer.getByLabel(/^Função/).fill("Podóloga");
    await drawer.getByLabel(/^Registro profissional/).fill("CRM 4321");
    await proceduresGroup(drawer).getByRole("checkbox", { name: "Limpeza de Pele" }).check();
    await proceduresGroup(drawer).getByRole("checkbox", { name: "Drenagem Linfática" }).check();

    const posted = teamRequest(page, "POST");
    await drawer.getByRole("button", { name: "Cadastrar" }).click();
    const body = (await posted).postDataJSON() as { procedure_ids: string[] };

    expect({ ...body, procedure_ids: [...body.procedure_ids].sort() }).toEqual({
      name: "Helena Nova",
      email: "helena.nova@luxclin.app.br",
      job_title: "Podóloga",
      council_registration: "CRM 4321",
      procedure_ids: [IDS.procedure, CATALOG_IDS.drainage].sort(),
    });
    await expect(drawer).toBeHidden();
    await expect.soft(page.getByText("Convite enviado para helena.nova@luxclin.app.br", { exact: true })).toBeVisible();

    const created = card(page, "Helena Nova");
    await expect(created).toBeVisible();
    await expect.soft(created.getByText("Convite pendente", { exact: true })).toBeVisible();
    await expect.soft(created.getByText("Podóloga · CRM 4321", { exact: true })).toBeVisible();
    await expect
      .soft(created.getByRole("list", { name: "Especialidades" }).getByRole("listitem"))
      .toHaveText(["Facial", "Corporal"]);
    await expect.soft(page.getByText("6 na equipe · 5 ativos", { exact: true })).toBeVisible();
  });

  test("e-mail já usado e procedimento desativado com o drawer aberto voltam nos próprios campos, sem fechar o drawer", async ({
    page,
    context,
  }) => {
    await page.route(onEndpoint(PROCEDURES_ENDPOINT), async (route) => {
      const response = await route.fetch();
      const body = await response.json();
      const deactivatedMeanwhile = { ...body.data[0], id: CATALOG_IDS.cryolipolysis, name: "Criolipólise" };
      return route.fulfill({ response, json: { ...body, data: [...body.data, deactivatedMeanwhile] } });
    });
    const drawer = await openCreateDrawer(page, context);

    await drawer.getByLabel(/^Nome completo/).fill("Ana Repetida");
    await drawer.getByLabel(/^E-mail/).fill("ana.ausente@luxclin.app.br");
    await drawer.getByLabel(/^Função/).fill("Esteticista");
    await proceduresGroup(drawer).getByRole("checkbox", { name: "Limpeza de Pele" }).check();
    await proceduresGroup(drawer).getByRole("checkbox", { name: "Criolipólise" }).check();
    await drawer.getByRole("button", { name: "Cadastrar" }).click();

    await expect(field(drawer, /^E-mail/)).toContainText("E-mail já está em uso.");
    await expect.soft(proceduresGroup(drawer)).toContainText("Procedimento não encontrado ou inativo.");
    await expect.soft(drawer).toBeVisible();
    await expect.soft(page.getByText(/Convite enviado/)).toHaveCount(0);
  });

  test("com a função vazia o cadastro não é enviado e o campo fica marcado", async ({ page, context }) => {
    const posts = recordTeamPosts(page);
    const drawer = await openCreateDrawer(page, context);

    await drawer.getByLabel(/^Nome completo/).fill("Helena Nova");
    await drawer.getByLabel(/^E-mail/).fill("helena.nova@luxclin.app.br");
    await drawer.getByRole("button", { name: "Cadastrar" }).click();

    const jobTitle = drawer.getByLabel(/^Função/);
    await expect(jobTitle).toHaveAttribute("aria-invalid", "true");
    await expect.soft(field(drawer, /^Função/).locator("p")).toHaveText(/\S/);

    await jobTitle.fill("Esteticista");
    const posted = teamRequest(page, "POST");
    await drawer.getByRole("button", { name: "Cadastrar" }).click();
    await posted;
    expect(posts).toHaveLength(1);
  });

  test("editar abre o drawer preenchido com o e-mail somente leitura e salvar atualiza o card sem recarregar", async ({
    page,
    context,
  }) => {
    await reflectSavedInTeam(page);
    await openAs(page, context, { fault: "professionals-roster" });

    await page.getByRole("button", { name: "Ações de Dra. E2E", exact: true }).click();
    await page.getByRole("menuitem", { name: "Editar" }).click();
    const drawer = page.getByRole("dialog", { name: "Editar profissional" });
    const procedures = proceduresGroup(drawer);

    await expect(drawer.getByLabel(/^Nome completo/)).toHaveValue("Dra. E2E");
    await expect.soft(drawer.getByLabel(/^E-mail/)).toHaveValue("dra.e2e@luxclin.app.br");
    await expect.soft(drawer.getByLabel(/^E-mail/)).not.toBeEditable();
    await expect.soft(drawer.getByLabel(/^Função/)).toHaveValue("Biomédica esteta");
    await expect.soft(drawer.getByLabel(/^Registro profissional/)).toHaveValue("CRBM 12345");
    await expect(procedures.getByRole("checkbox", { name: "Limpeza de Pele" })).toBeChecked();
    await expect.soft(procedures.getByRole("checkbox", { name: "Drenagem Linfática" })).not.toBeChecked();

    await drawer.getByLabel(/^Função/).fill("Dermatologista");
    await drawer.getByLabel(/^Registro profissional/).fill("CRBM 54321");
    await procedures.getByRole("checkbox", { name: "Limpeza de Pele" }).uncheck();
    await procedures.getByRole("checkbox", { name: "Drenagem Linfática" }).check();

    await page.evaluate(() => Object.assign(window, { sameDocument: true }));
    const put = teamRequest(page, "PUT", `${TEAM_ENDPOINT}/${IDS.professional}`);
    await drawer.getByRole("button", { name: "Salvar" }).click();

    expect((await put).postDataJSON()).toEqual({
      name: "Dra. E2E",
      job_title: "Dermatologista",
      council_registration: "CRBM 54321",
      procedure_ids: [CATALOG_IDS.drainage],
    });
    await expect(drawer).toBeHidden();
    const edited = card(page, "Dra. E2E");
    await expect(edited.getByText("Dermatologista · CRBM 54321", { exact: true })).toBeVisible();
    await expect
      .soft(edited.getByRole("list", { name: "Especialidades" }).getByRole("listitem"))
      .toHaveText(["Corporal"]);
    expect(await page.evaluate(() => (window as { sameDocument?: boolean }).sameDocument)).toBe(true);
  });

  test("se os procedimentos não carregam no drawer, o Tentar novamente traz as opções sem fechar o drawer", async ({
    page,
    context,
  }) => {
    let failing = true;
    await page.route(onEndpoint(PROCEDURES_ENDPOINT), (route) =>
      failing
        ? route.fulfill({ status: 500, json: apiError("SERVER_ERROR", "Falha ao carregar os procedimentos.") })
        : route.fallback(),
    );
    const posts = recordTeamPosts(page);
    const drawer = await openCreateDrawer(page, context);

    await expect(drawer.getByText("Não foi possível carregar os procedimentos.")).toBeVisible({ timeout: 10_000 });
    failing = false;
    await drawer.getByRole("button", { name: "Tentar novamente" }).click();

    await expect(proceduresGroup(drawer).locator("label")).toHaveText(["Limpeza de Pele", "Drenagem Linfática"]);
    await expect.soft(drawer).toBeVisible();
    await expect.soft(drawer.getByText("Não foi possível carregar os procedimentos.")).toHaveCount(0);
    expect(posts).toHaveLength(0);
  });

  test("editar quem tem e-mail gravado fora do formato salva sem enviar o e-mail, e o cadastro com esse e-mail segue barrado", async ({
    page,
    context,
  }) => {
    const legacyEmail = "dra e2e@legado";
    await page.route(onEndpoint(TEAM_ENDPOINT), async (route) => {
      if (route.request().method() !== "GET") return route.fallback();
      const response = await route.fetch();
      const { data } = (await response.json()) as { data: { id: string; email: string }[] };
      const team = data.map((person) => (person.id === IDS.professional ? { ...person, email: legacyEmail } : person));
      return route.fulfill({ response, json: { data: team } });
    });
    await openAs(page, context, { fault: "professionals-roster" });

    await page.getByRole("button", { name: "Ações de Dra. E2E", exact: true }).click();
    await page.getByRole("menuitem", { name: "Editar" }).click();
    const drawer = page.getByRole("dialog", { name: "Editar profissional" });
    await expect(drawer.getByLabel(/^E-mail/)).toHaveValue(legacyEmail);

    await drawer.getByLabel(/^Função/).fill("Dermatologista");
    const put = teamRequest(page, "PUT", `${TEAM_ENDPOINT}/${IDS.professional}`);
    await drawer.getByRole("button", { name: "Salvar" }).click();

    const sent = (await put).postDataJSON() as Record<string, unknown>;
    expect(sent).toMatchObject({ job_title: "Dermatologista" });
    expect.soft(sent).not.toHaveProperty("email");
    await expect(drawer).toBeHidden();

    const posts = recordTeamPosts(page);
    await page.getByRole("button", { name: "Novo profissional", exact: true }).click();
    const createDrawer = page.getByRole("dialog", { name: "Novo profissional" });
    await createDrawer.getByLabel(/^Nome completo/).fill("Dra. Legado");
    await createDrawer.getByLabel(/^E-mail/).fill(legacyEmail);
    await createDrawer.getByLabel(/^Função/).fill("Dermatologista");
    await createDrawer.getByRole("button", { name: "Cadastrar" }).click();

    await expect(createDrawer.getByLabel(/^E-mail/)).toHaveAttribute("aria-invalid", "true");
    await expect.soft(createDrawer).toBeVisible();
    expect(posts).toHaveLength(0);
  });
});

type LinkedProfessional = { id: string; name: string; procedure_ids: string[] };
type ListedProcedure = { id: string; professionals?: { id: string; name: string }[] };

const sidebarLink = (page: Page, name: string): Locator =>
  page.getByRole("complementary").getByRole("link", { name, exact: true });

async function reflectProfessionalInProcedures(page: Page): Promise<void> {
  let saved: LinkedProfessional | null = null;
  await page.route(
    (url) => url.pathname.startsWith(`${TEAM_ENDPOINT}/`),
    async (route) => {
      const response = await route.fetch();
      const body = await response.json();
      if (route.request().method() === "PUT" && response.ok()) saved = body.data;
      return route.fulfill({ response, json: body });
    },
  );
  await page.route(onEndpoint(PROCEDURES_ENDPOINT), async (route) => {
    const response = await route.fetch();
    const current = saved;
    if (!current || route.request().method() !== "GET") return route.fulfill({ response });
    const body = (await response.json()) as { data: ListedProcedure[] };
    const data = body.data.map((procedure) => {
      const others = (procedure.professionals ?? []).filter((person) => person.id !== current.id);
      const linked = current.procedure_ids.includes(procedure.id);
      return { ...procedure, professionals: linked ? [...others, { id: current.id, name: current.name }] : others };
    });
    return route.fulfill({ response, json: { ...body, data } });
  });
}

async function reflectProcedureInTeam(page: Page): Promise<void> {
  let saved: { id: string; professional_ids: string[] } | null = null;
  await page.route(
    (url) => url.pathname.startsWith(`${PROCEDURES_ENDPOINT}/`),
    async (route) => {
      const request = route.request();
      if (request.method() !== "PUT") return route.fallback();
      const response = await route.fetch();
      if (response.ok()) {
        const id = new URL(request.url()).pathname.split("/").pop() ?? "";
        saved = { id, professional_ids: (request.postDataJSON() as { professional_ids: string[] }).professional_ids };
      }
      return route.fulfill({ response });
    },
  );
  await page.route(onEndpoint(TEAM_ENDPOINT), async (route) => {
    const response = await route.fetch();
    const current = saved;
    if (!current || route.request().method() !== "GET") return route.fulfill({ response });
    const { data } = (await response.json()) as { data: LinkedProfessional[] };
    const team = data.map((person) => {
      const others = person.procedure_ids.filter((id) => id !== current.id);
      const linked = current.professional_ids.includes(person.id);
      return { ...person, procedure_ids: linked ? [...others, current.id] : others };
    });
    return route.fulfill({ response, json: { data: team } });
  });
}

function listRefetched(page: Page, path: string) {
  return page.waitForResponse(
    (response) => {
      const url = new URL(response.url());
      return response.request().method() === "GET" && url.pathname === path && !url.searchParams.has("active");
    },
    { timeout: 10_000 },
  );
}

test.describe("vínculo entre profissionais e procedimentos", () => {
  test("o procedimento dado ao profissional aparece no drawer do procedimento sem recarregar", async ({
    page,
    context,
  }) => {
    await reflectProfessionalInProcedures(page);
    await seedAuth(context, { role: "admin", fault: "professionals-roster" });
    await page.goto("/procedures");
    await expect(page.getByRole("button", { name: "Editar Drenagem Linfática" })).toBeVisible();

    await sidebarLink(page, "Profissionais").click();
    await page.getByRole("button", { name: "Ações de Dra. E2E", exact: true }).click();
    await page.getByRole("menuitem", { name: "Editar" }).click();
    const professionalDrawer = page.getByRole("dialog", { name: "Editar profissional" });
    await proceduresGroup(professionalDrawer).getByRole("checkbox", { name: "Drenagem Linfática" }).check();
    const catalogRefetched = listRefetched(page, PROCEDURES_ENDPOINT);
    await professionalDrawer.getByRole("button", { name: "Salvar" }).click();
    await expect(professionalDrawer).toBeHidden();

    await page.evaluate(() => Object.assign(window, { sameDocument: true }));
    await sidebarLink(page, "Procedimentos").click();
    await catalogRefetched;
    await page.getByRole("button", { name: "Editar Drenagem Linfática" }).click();

    await expect(page.getByRole("dialog").getByRole("checkbox", { name: "Dra. E2E" })).toBeChecked();
    expect(await page.evaluate(() => (window as { sameDocument?: boolean }).sameDocument)).toBe(true);
  });

  test("o profissional habilitado pelo procedimento abre o próprio drawer com o procedimento marcado sem recarregar", async ({
    page,
    context,
  }) => {
    await reflectProcedureInTeam(page);
    await openAs(page, context, { fault: "professionals-roster" });
    await expect(cardNames(page)).toHaveCount(ROSTER_BY_NAME.length);

    await sidebarLink(page, "Procedimentos").click();
    await page.getByRole("button", { name: "Editar Drenagem Linfática" }).click();
    const procedureDrawer = page.getByRole("dialog");
    await procedureDrawer.getByRole("checkbox", { name: "Dra. E2E" }).check();
    const teamRefetched = listRefetched(page, TEAM_ENDPOINT);
    await procedureDrawer.getByRole("button", { name: "Salvar" }).click();
    await expect(page.getByText("Procedimento salvo com sucesso.")).toBeVisible();

    await page.evaluate(() => Object.assign(window, { sameDocument: true }));
    await sidebarLink(page, "Profissionais").click();
    await teamRefetched;
    await page.getByRole("button", { name: "Ações de Dra. E2E", exact: true }).click();
    await page.getByRole("menuitem", { name: "Editar" }).click();
    const professionalDrawer = page.getByRole("dialog", { name: "Editar profissional" });

    await expect(
      proceduresGroup(professionalDrawer).getByRole("checkbox", { name: "Drenagem Linfática" }),
    ).toBeChecked();
    expect(await page.evaluate(() => (window as { sameDocument?: boolean }).sameDocument)).toBe(true);
  });
});
