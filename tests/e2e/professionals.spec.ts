import { expect, test, type BrowserContext, type Locator, type Page, type Route } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { apiError } from "./fixtures/proxy-mock";
import { CATALOG_IDS, FUTURE_ABSENCE, IDS, ROSTER_IDS, USERS, type Fault, type Role } from "./stub/fixtures";

const PAGE_URL = "/professionals";
const TEAM_ENDPOINT = "/api/proxy/api/v1/professionals";
const METRICS_ENDPOINT = "/api/proxy/api/v1/financial/revenue-by-professional";
const PROCEDURES_ENDPOINT = "/api/proxy/api/v1/procedures";
const AVAILABILITY_ENDPOINT = "/api/proxy/api/v1/appointments/availability";
const ROSTER_BY_NAME = ["Ana Ausente", "Bruno Convidado", "Carla Inativa", "Dra. E2E", "Owner E2E"];
const MID_AUGUST = new Date("2026-08-15T15:00:00Z");
const LAST_EVENING_OF_AUGUST_AT_CLINIC = new Date("2026-08-31T23:00:00-03:00");
const PREVIOUS_CLINIC_MONTH = "2026-07";
const LOAD_FAILED = "Não foi possível carregar os profissionais";
const UNCONFIRMED = "Não conseguimos confirmar seu acesso";
const MONTH_INDICATORS = ["Sessões no mês", "Receita gerada", "Repasse no mês", "Ticket médio"];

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

const cardBehindDrawer = (page: Page, name: string): Locator =>
  page
    .getByRole("link", { name: `Ver agenda de ${name}`, exact: true, includeHidden: true })
    .locator(`xpath=${CARD_OF_AGENDA_LINK}`);

const figure = (scope: Locator, label: string): Locator =>
  scope.locator("dt", { hasText: label }).locator("xpath=following-sibling::dd[1]");

const indicator = (page: Page, label: string): Locator =>
  page.getByText(label, { exact: true }).locator("..");

const searchBox = (page: Page): Locator => page.getByRole("searchbox", { name: "Buscar profissional" });

const sidebarLink = (page: Page, name: string): Locator =>
  page.getByRole("complementary").getByRole("link", { name, exact: true });

const field = (scope: Locator, label: RegExp): Locator =>
  scope.getByLabel(label).locator("xpath=ancestor::div[.//label][1]");

const proceduresGroup = (scope: Locator): Locator =>
  scope.getByRole("group", { name: "Procedimentos que realiza" });

function onEndpoint(path: string) {
  return (url: URL) => url.pathname === path;
}

function requestTo(page: Page, method: "POST" | "PUT", path: string) {
  return page.waitForRequest((request) => request.method() === method && new URL(request.url()).pathname === path);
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

async function openActions(page: Page, name: string): Promise<Locator> {
  await page.getByRole("button", { name: `Ações de ${name}`, exact: true }).click();
  return page.getByRole("menu");
}

async function openEditDrawer(page: Page, name: string): Promise<Locator> {
  await (await openActions(page, name)).getByRole("menuitem", { name: "Editar" }).click();
  return page.getByRole("dialog", { name: "Editar profissional" });
}

async function markSameDocument(page: Page): Promise<void> {
  await page.evaluate(() => Object.assign(window, { sameDocument: true }));
}

async function stillSameDocument(page: Page): Promise<boolean | undefined> {
  return page.evaluate(() => (window as { sameDocument?: boolean }).sameDocument);
}

type SavedProfessional = { id: string; name: string; email: string; is_active: boolean };

async function reflectSavesInTeam(
  page: Page,
  adjust: (person: SavedProfessional) => SavedProfessional = (person) => person,
): Promise<Map<string, SavedProfessional>> {
  const saved = new Map<string, SavedProfessional>();
  await page.route(
    (url) => url.pathname.startsWith(TEAM_ENDPOINT),
    async (route) => {
      const request = route.request();
      const response = await route.fetch();
      if (request.method() !== "GET") {
        const body = await response.json();
        if (response.ok()) saved.set(body.data.id, body.data);
        return route.fulfill({ response, json: body });
      }
      if (new URL(request.url()).pathname !== TEAM_ENDPOINT) return route.fulfill({ response });
      const { data } = (await response.json()) as { data: SavedProfessional[] };
      const team = [...data.map(adjust).filter((person) => !saved.has(person.id)), ...saved.values()].sort(
        (a, b) => a.name.localeCompare(b.name, "pt-BR"),
      );
      return route.fulfill({ response, json: { data: team } });
    },
  );
  return saved;
}

test.describe("listagem da equipe", () => {
  test("mostra a equipe em duas colunas com status, função, registro, especialidades, números e indicadores do mês, e as abas, a busca e os atalhos funcionam", async ({
    page,
    context,
  }) => {
    await page.clock.setFixedTime(MID_AUGUST);
    await openAs(page, context, { fault: "professionals-roster" });

    await expect(page.getByText("5 na equipe · 4 ativos", { exact: true })).toBeVisible();
    await expect(cardNames(page)).toHaveText(ROSTER_BY_NAME);

    const onLeave = card(page, "Ana Ausente");
    await expect.soft(onLeave.getByText("Em ausência até 05/10", { exact: true })).toBeVisible();
    await expect.soft(onLeave.getByText("Convite pendente")).toHaveCount(0);
    await expect.soft(onLeave.getByText("Esteticista", { exact: true })).toBeVisible();

    const invited = card(page, "Bruno Convidado");
    await expect.soft(invited.getByText("Convite pendente", { exact: true })).toBeVisible();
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
    await expect.soft(owner.getByText("·", { exact: true })).toHaveCount(0);
    for (const label of ["Sessões · mês", "Receita · mês", "Repasse · mês"]) {
      await expect.soft(figure(owner, label), label).toHaveText("—");
    }

    const first = await card(page, "Ana Ausente").boundingBox();
    const second = await card(page, "Bruno Convidado").boundingBox();
    expect.soft(Math.abs((second?.y ?? 0) - (first?.y ?? Infinity))).toBeLessThan(2);
    expect.soft(second?.x).toBeGreaterThan(first?.x ?? Infinity);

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

    await expect.soft(page.getByRole("tab", { name: /^Todos/ })).toHaveText("Todos5");
    await expect.soft(page.getByRole("tab", { name: /^Ativos/ })).toHaveText("Ativos4");
    await expect.soft(page.getByRole("tab", { name: /^Inativos/ })).toHaveText("Inativos1");
    await page.getByRole("tab", { name: /^Ativos/ }).click();
    await expect.soft(cardNames(page)).toHaveText(["Ana Ausente", "Bruno Convidado", "Dra. E2E", "Owner E2E"]);
    await page.getByRole("tab", { name: /^Inativos/ }).click();
    await expect.soft(cardNames(page)).toHaveText(["Carla Inativa"]);
    await page.getByRole("tab", { name: /^Todos/ }).click();
    await expect(cardNames(page)).toHaveText(ROSTER_BY_NAME);

    const searches: [string, string[]][] = [
      ["bruno", ["Bruno Convidado"]],
      ["esteticista", ["Ana Ausente"]],
      ["crefito", ["Carla Inativa"]],
      ["facial", ["Ana Ausente", "Dra. E2E"]],
    ];
    for (const [term, found] of searches) {
      await searchBox(page).fill(term);
      await expect.soft(cardNames(page), term).toHaveText(found);
    }
    await searchBox(page).fill("zzz");
    await expect(page.getByText("Nenhum profissional encontrado", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Limpar busca" }).click();
    await expect(cardNames(page)).toHaveText(ROSTER_BY_NAME);
    await expect.soft(searchBox(page)).toHaveValue("");

    await page.getByRole("link", { name: "Ver agenda de Dra. E2E", exact: true }).click();
    await expect.soft(page).toHaveURL(`/appointments?professional=${IDS.professional}`, { timeout: 15_000 });
    await page.goto(PAGE_URL);
    await page.getByRole("link", { name: "Financeiro de Bruno Convidado", exact: true }).click();
    await expect(page).toHaveURL(`/financial?professional=${ROSTER_IDS.invited}`, { timeout: 15_000 });
  });
});

test.describe("indicadores do mês", () => {
  test("sem comissão, nada de repasse aparece nem na faixa nem nos cards", async ({ page, context }) => {
    await openAs(page, context, { fault: "clinic-without-commission" });

    await expect(figure(card(page, "Dra. E2E"), "Receita · mês")).toHaveText("R$ 2.150,00");
    await expect.soft(indicator(page, "Ticket médio")).toBeVisible();
    await expect.soft(page.getByText("Repasse no mês")).toHaveCount(0);
    await expect.soft(page.getByText("Repasse · mês")).toHaveCount(0);
  });

  test("num mês sem atendimento, o ticket mostra traço e nenhuma variação aparece", async ({ page, context }) => {
    await openAs(page, context, { fault: "revenue-by-professional-empty" });

    await expect(indicator(page, "Ticket médio").getByText("—", { exact: true })).toBeVisible();
    for (const label of MONTH_INDICATORS) {
      await expect.soft(indicator(page, label).getByText(/%/), label).toHaveCount(0);
    }
  });

  test("com receita no mês e nada no mês anterior, os números aparecem sem variação", async ({ page, context }) => {
    await page.clock.setFixedTime(MID_AUGUST);
    await page.route(onEndpoint(METRICS_ENDPOINT), (route) => {
      if (new URL(route.request().url()).searchParams.get("period") !== PREVIOUS_CLINIC_MONTH) return route.fallback();
      return route.fulfill({ json: { data: [] } });
    });
    await openAs(page, context);

    await expect(indicator(page, "Sessões no mês").getByText("25", { exact: true })).toBeVisible();
    await expect.soft(indicator(page, "Receita gerada").getByText("R$ 4.200,00", { exact: true })).toBeVisible();
    for (const label of MONTH_INDICATORS) {
      await expect.soft(indicator(page, label).getByText(/%/), label).toHaveCount(0);
    }
  });

  test.describe("com o aparelho num fuso já no mês seguinte", () => {
    test.use({ timezoneId: "Asia/Tokyo" });

    test("na virada do mês, os indicadores pedem o mês que ainda corre no fuso da clínica e o anterior a ele", async ({
      page,
      context,
    }) => {
      await page.clock.setFixedTime(LAST_EVENING_OF_AUGUST_AT_CLINIC);
      const periods = new Set<string>();
      page.on("request", (request) => {
        const url = new URL(request.url());
        if (url.pathname === METRICS_ENDPOINT) periods.add(url.searchParams.get("period") ?? "");
      });
      await openAs(page, context);

      await expect(indicator(page, "Sessões no mês").getByText("25", { exact: true })).toBeVisible();
      expect([...periods].sort()).toEqual([PREVIOUS_CLINIC_MONTH, "2026-08"]);
    });
  });

  test("se só as métricas falham, os cards continuam com traço e um aviso de indicadores indisponíveis", async ({
    page,
    context,
  }) => {
    await openAs(page, context, { fault: "revenue-by-professional-unavailable" });

    const unavailable = page.getByRole("status").filter({ hasText: "Indicadores indisponíveis" });
    await expect(unavailable).toBeVisible({
      timeout: 10_000,
    });
    for (const label of MONTH_INDICATORS) {
      await expect.soft(indicator(page, label).getByText("—", { exact: true }), label).toBeVisible();
    }
    await expect.soft(figure(card(page, "Dra. E2E"), "Receita · mês")).toHaveText("—");
    await expect.soft(page.getByText(LOAD_FAILED)).toHaveCount(0);

    const refetch = page.waitForRequest((req) => onEndpoint(METRICS_ENDPOINT)(new URL(req.url())));
    await unavailable.getByRole("button", { name: "Tentar novamente" }).click();
    await refetch;
  });
});

test.describe("estados da listagem", () => {
  test("mostra skeletons enquanto carrega, se a listagem falha o Tentar novamente traz os cards, e se a releitura depois de salvar falha só o erro fica no lugar dos cards", async ({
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

    failing = true;
    const drawer = await openEditDrawer(page, "Dra. E2E");
    await drawer.getByLabel(/^Função/).fill("Dermatologista");
    await drawer.getByRole("button", { name: "Salvar" }).click();
    await expect(drawer).toBeHidden();

    await expect(page.getByText(LOAD_FAILED)).toBeVisible({ timeout: 10_000 });
    await expect.soft(cardNames(page)).toHaveCount(0);
  });

  test("a listagem recusada com 403 mostra acesso não confirmado, sem erro genérico e sem pedir de novo", async ({
    page,
    context,
  }) => {
    let requests = 0;
    await page.route(onEndpoint(TEAM_ENDPOINT), (route) => {
      requests += 1;
      return route.fulfill({ status: 403, json: apiError("FORBIDDEN", "Acesso negado.") });
    });
    await openAs(page, context);

    await expect(page.getByRole("heading", { name: UNCONFIRMED, exact: true })).toBeVisible({
      timeout: 10_000,
    });
    await expect.soft(page.getByText(LOAD_FAILED)).toHaveCount(0);
    await expect.soft(cardNames(page)).toHaveCount(0);
    expect.soft(requests).toBe(1);
  });

  test("sem ninguém cadastrado, mostra o estado vazio no lugar da busca e das abas, com o atalho para cadastrar, e se a releitura depois do cadastro falha só o erro aparece", async ({
    page,
    context,
  }) => {
    let failing = false;
    await page.route(onEndpoint(TEAM_ENDPOINT), (route) => {
      if (!failing || route.request().method() !== "GET") return route.fallback();
      return route.fulfill({ status: 500, json: apiError("SERVER_ERROR", "Falha ao carregar os profissionais.") });
    });
    await openAs(page, context, { fault: "professionals-empty" });

    const empty = page.getByRole("heading", { name: "Nenhum profissional cadastrado", exact: true });
    await expect(empty).toBeVisible();
    await expect.soft(page.getByText("0 na equipe · 0 ativos", { exact: true })).toBeVisible();
    await expect.soft(searchBox(page)).toHaveCount(0);
    await expect.soft(page.getByRole("tab")).toHaveCount(0);

    await empty.locator("..").getByRole("button", { name: "Novo profissional", exact: true }).click();
    const drawer = page.getByRole("dialog", { name: "Novo profissional" });
    await expect(drawer).toBeVisible();

    failing = true;
    await drawer.getByLabel(/^Nome completo/).fill("Helena Nova");
    await drawer.getByLabel(/^E-mail/).fill("helena.nova@luxclin.app.br");
    await drawer.getByLabel(/^Função/).fill("Podóloga");
    await drawer.getByRole("button", { name: "Cadastrar" }).click();
    await expect(drawer).toBeHidden();

    await expect(page.getByText(LOAD_FAILED)).toBeVisible({ timeout: 10_000 });
    await expect.soft(empty).toHaveCount(0);
  });
});

test("a recepção abre a equipe só com Ver agenda, sem gestão, indicadores nem financeiro; o profissional recebe acesso negado; e o admin cujo perfil é recusado vê acesso não confirmado", async ({
  page,
  context,
}) => {
  const metricsRequests: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === METRICS_ENDPOINT) metricsRequests.push(request.url());
  });

  await openAs(page, context, { role: "receptionist" });
  await expect(cardNames(page).first()).toBeVisible();
  await expect.soft(page.getByText(/na equipe/)).toBeVisible();
  await expect.soft(page.getByRole("button", { name: "Novo profissional" })).toHaveCount(0);
  await expect.soft(page.getByRole("button", { name: /^Ações de / })).toHaveCount(0);
  await expect.soft(page.getByRole("link", { name: /^Financeiro de / })).toHaveCount(0);
  await expect.soft(page.getByText("Carregando indicadores")).toHaveCount(0);
  for (const label of MONTH_INDICATORS) {
    await expect.soft(page.getByText(label, { exact: true }), label).toHaveCount(0);
  }
  await expect.soft(page.getByRole("heading", { name: "Sem permissão de acesso" })).toHaveCount(0);
  expect.soft(metricsRequests).toEqual([]);

  await openAs(page, context, { role: "professional" });
  await expect(page.getByRole("heading", { name: "Sem permissão de acesso", exact: true })).toBeVisible();
  await expect
    .soft(page.getByText("Seu perfil não tem acesso à gestão de profissionais.", { exact: false }))
    .toBeVisible();
  await expect.soft(page.getByText(/na equipe/)).toHaveCount(0);
  await expect.soft(cardNames(page)).toHaveCount(0);

  await seedAuth(context, { role: "admin" });
  await page.goto("/dashboard");
  const menuItem = sidebarLink(page, "Profissionais");
  await expect(menuItem).toBeVisible();

  await seedAuth(context, { role: "admin", fault: "me-forbidden" });
  await menuItem.click();

  await expect(page).toHaveURL(PAGE_URL, { timeout: 15_000 });
  await expect(page.getByRole("heading", { name: UNCONFIRMED, exact: true })).toBeVisible();
  await expect.soft(page.getByRole("heading", { name: "Sem permissão de acesso" })).toHaveCount(0);
  await expect.soft(cardNames(page)).toHaveCount(0);
});

const MICRONEEDLING = { id: "22222222-2222-4222-8222-2222222222c3", name: "Microagulhamento", is_active: true };

test.describe("cadastro e edição", () => {
  test("o cadastro recupera a falha dos procedimentos, exige a função, devolve os erros do servidor nos campos e, corrigido, envia, avisa o convite e mostra o card", async ({
    page,
    context,
  }) => {
    let proceduresFailing = true;
    await page.route(onEndpoint(PROCEDURES_ENDPOINT), async (route) => {
      if (proceduresFailing) {
        return route.fulfill({ status: 500, json: apiError("SERVER_ERROR", "Falha ao carregar os procedimentos.") });
      }
      if (new URL(route.request().url()).searchParams.get("page") === "2") {
        return route.fulfill({
          json: { data: [MICRONEEDLING], meta: { current_page: 2, last_page: 2, per_page: 15, total: 4 } },
        });
      }
      const response = await route.fetch();
      const body = await response.json();
      const deactivatedMeanwhile = { ...body.data[0], id: CATALOG_IDS.cryolipolysis, name: "Criolipólise" };
      return route.fulfill({
        response,
        json: { data: [...body.data, deactivatedMeanwhile], meta: { ...body.meta, last_page: 2 } },
      });
    });
    await reflectSavesInTeam(page);
    const posts = recordTeamPosts(page);
    await openAs(page, context, { fault: "professionals-roster" });
    await expect(cardNames(page)).toHaveCount(ROSTER_BY_NAME.length);
    await page.getByRole("button", { name: "Novo profissional", exact: true }).click();
    const drawer = page.getByRole("dialog", { name: "Novo profissional" });

    await expect(drawer.getByText("Não foi possível carregar os procedimentos.")).toBeVisible({ timeout: 10_000 });
    proceduresFailing = false;
    await drawer.getByRole("button", { name: "Tentar novamente" }).click();
    await expect(proceduresGroup(drawer).locator("label")).toHaveText([
      "Limpeza de Pele",
      "Drenagem Linfática",
      "Criolipólise",
      "Microagulhamento",
    ]);
    await expect.soft(drawer.getByLabel(/^E-mail/)).toBeEditable();
    await expect
      .soft(drawer.getByLabel(/^Registro profissional/))
      .toHaveAttribute("placeholder", "CRM / CRBM / CREFITO");

    await drawer.getByLabel(/^Nome completo/).fill("Helena Nova");
    await drawer.getByLabel(/^E-mail/).fill("ana.ausente@luxclin.app.br");
    await drawer.getByRole("button", { name: "Cadastrar" }).click();
    const jobTitle = drawer.getByLabel(/^Função/);
    await expect(jobTitle).toHaveAttribute("aria-invalid", "true");
    expect.soft(posts).toHaveLength(0);

    await jobTitle.fill("fisio");
    await drawer.getByRole("option", { name: "Fisioterapeuta", exact: true }).click();
    await expect.soft(jobTitle).toHaveValue("Fisioterapeuta");
    await jobTitle.fill("Podóloga");
    await drawer.getByLabel(/^Registro profissional/).fill("CRM 4321");
    await proceduresGroup(drawer).getByRole("checkbox", { name: "Limpeza de Pele" }).check();
    await proceduresGroup(drawer).getByRole("checkbox", { name: "Criolipólise" }).check();
    await drawer.getByRole("button", { name: "Cadastrar" }).click();

    await expect(field(drawer, /^E-mail/)).toContainText("E-mail já está em uso.");
    await expect.soft(proceduresGroup(drawer)).toContainText("Procedimento não encontrado ou inativo.");
    await expect.soft(page.getByText(/Convite enviado/)).toHaveCount(0);

    await drawer.getByLabel(/^E-mail/).fill("helena.nova@luxclin.app.br");
    await proceduresGroup(drawer).getByRole("checkbox", { name: "Criolipólise" }).uncheck();
    await proceduresGroup(drawer).getByRole("checkbox", { name: "Drenagem Linfática" }).check();
    const posted = requestTo(page, "POST", TEAM_ENDPOINT);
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
    await page.unrouteAll({ behavior: "wait" });
  });

  test("editar quem tem e-mail gravado fora do formato abre o drawer preenchido e somente leitura, salva sem enviar o e-mail e atualiza o card sem recarregar, e o cadastro com esse e-mail segue barrado", async ({
    page,
    context,
  }) => {
    const legacyEmail = "dra e2e@legado";
    await reflectSavesInTeam(page, (person) =>
      person.id === IDS.professional ? { ...person, email: legacyEmail } : person,
    );
    await openAs(page, context, { fault: "professionals-roster" });

    const drawer = await openEditDrawer(page, "Dra. E2E");
    const procedures = proceduresGroup(drawer);
    await expect(drawer.getByLabel(/^Nome completo/)).toHaveValue("Dra. E2E");
    await expect.soft(drawer.getByLabel(/^E-mail/)).toHaveValue(legacyEmail);
    await expect.soft(drawer.getByLabel(/^E-mail/)).not.toBeEditable();
    await expect.soft(drawer.getByLabel(/^Função/)).toHaveValue("Biomédica esteta");
    await expect.soft(drawer.getByLabel(/^Registro profissional/)).toHaveValue("CRBM 12345");
    await expect(procedures.getByRole("checkbox", { name: "Limpeza de Pele" })).toBeChecked();
    await expect.soft(procedures.getByRole("checkbox", { name: "Drenagem Linfática" })).not.toBeChecked();

    await drawer.getByLabel(/^Função/).fill("Dermatologista");
    await drawer.getByLabel(/^Registro profissional/).fill("CRBM 54321");
    await procedures.getByRole("checkbox", { name: "Limpeza de Pele" }).uncheck();
    await procedures.getByRole("checkbox", { name: "Drenagem Linfática" }).check();

    await markSameDocument(page);
    const put = requestTo(page, "PUT", `${TEAM_ENDPOINT}/${IDS.professional}`);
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
    expect.soft(await stillSameDocument(page)).toBe(true);

    const posts = recordTeamPosts(page);
    await page.getByRole("button", { name: "Novo profissional", exact: true }).click();
    const createDrawer = page.getByRole("dialog", { name: "Novo profissional" });
    await createDrawer.getByLabel(/^Nome completo/).fill("Dra. Legado");
    await createDrawer.getByLabel(/^E-mail/).fill(legacyEmail);
    await createDrawer.getByLabel(/^Função/).fill("Dermatologista");
    await createDrawer.getByRole("button", { name: "Cadastrar" }).click();

    await expect(createDrawer.getByLabel(/^E-mail/)).toHaveAttribute("aria-invalid", "true");
    expect(posts).toHaveLength(0);
    await page.unrouteAll({ behavior: "wait" });
  });
});

type LinkedProfessional = { id: string; name: string; procedure_ids: string[] };
type ListedProcedure = { id: string; professionals?: { id: string; name: string }[] };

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

test("o vínculo salvo no profissional aparece no drawer do procedimento, e o salvo no procedimento aparece no drawer do profissional, sem recarregar", async ({
  page,
  context,
}) => {
  await reflectProfessionalInProcedures(page);
  await reflectProcedureInTeam(page);
  await seedAuth(context, { role: "admin", fault: "professionals-roster" });
  await page.goto("/procedures");
  await expect(page.getByRole("button", { name: "Editar Drenagem Linfática" })).toBeVisible();
  await markSameDocument(page);

  await sidebarLink(page, "Profissionais").click();
  const professionalDrawer = await openEditDrawer(page, "Dra. E2E");
  await proceduresGroup(professionalDrawer).getByRole("checkbox", { name: "Drenagem Linfática" }).check();
  const catalogRefetched = listRefetched(page, PROCEDURES_ENDPOINT);
  await professionalDrawer.getByRole("button", { name: "Salvar" }).click();
  await expect(professionalDrawer).toBeHidden();

  await sidebarLink(page, "Procedimentos").click();
  await catalogRefetched;
  await page.getByRole("button", { name: "Editar Drenagem Linfática" }).click();
  const procedureDrawer = page.getByRole("dialog");
  await expect(procedureDrawer.getByRole("checkbox", { name: "Dra. E2E" })).toBeChecked();

  await procedureDrawer.getByRole("checkbox", { name: "Owner E2E" }).check();
  const teamRefetched = listRefetched(page, TEAM_ENDPOINT);
  await procedureDrawer.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Procedimento salvo com sucesso.")).toBeVisible();

  await sidebarLink(page, "Profissionais").click();
  await teamRefetched;
  const ownerDrawer = await openEditDrawer(page, "Owner E2E");
  await expect(proceduresGroup(ownerDrawer).getByRole("checkbox", { name: "Drenagem Linfática" })).toBeChecked();
  expect(await stillSameDocument(page)).toBe(true);
  await page.unrouteAll({ behavior: "wait" });
});

function slotPicker(page: Page, placeholder: string): Locator {
  return page.getByRole("dialog").getByRole("combobox").filter({ hasText: new RegExp(`^${placeholder}$`) });
}

async function reflectProcedureInScheduling(page: Page): Promise<void> {
  const names = new Map<string, string>();
  const linked = new Map<string, string[]>();
  await page.route(onEndpoint(TEAM_ENDPOINT), async (route) => {
    const response = await route.fetch();
    const body = (await response.json()) as { data: { id: string; name: string }[] };
    for (const person of body.data) names.set(person.id, person.name);
    return route.fulfill({ response, json: body });
  });
  await page.route(
    (url) => url.pathname.startsWith(`${PROCEDURES_ENDPOINT}/`),
    async (route) => {
      const request = route.request();
      const segments = new URL(request.url()).pathname.slice(PROCEDURES_ENDPOINT.length + 1).split("/");
      if (request.method() === "PUT" && segments.length === 1) {
        const response = await route.fetch();
        const { professional_ids } = request.postDataJSON() as { professional_ids: string[] };
        if (response.ok()) linked.set(segments[0], professional_ids);
        return route.fulfill({ response });
      }
      const ids = linked.get(segments[0]);
      if (request.method() !== "GET" || segments[1] !== "professionals" || !ids) return route.fallback();
      return route.fulfill({ json: { data: ids.map((id) => ({ id, name: names.get(id) ?? id })) } });
    },
  );
}

async function professionalsOfferedForSkinCleansing(page: Page): Promise<Locator> {
  await sidebarLink(page, "Agenda").click();
  await page.getByRole("button", { name: "Novo agendamento" }).click();
  await slotPicker(page, "Selecione o procedimento").click();
  await page.getByRole("option", { name: "Limpeza de Pele (60min)" }).click();
  await page.getByLabel("Data *").fill("2026-08-03");
  await slotPicker(page, "Selecione o profissional").click();
  return page.getByRole("option");
}

test("vincular o owner a um procedimento pelo formulário passa a oferecê-lo na agenda para esse procedimento, sem recarregar", async ({
  page,
  context,
}) => {
  await reflectProcedureInScheduling(page);
  await seedAuth(context, { role: "admin" });
  await page.goto("/procedures");
  await expect(page.getByRole("button", { name: "Editar Limpeza de Pele" })).toBeVisible();
  await markSameDocument(page);

  await expect(await professionalsOfferedForSkinCleansing(page)).toHaveText(["Dra. E2E"]);
  await page.keyboard.press("Escape");
  await closeAppointmentDrawer(page);

  await sidebarLink(page, "Procedimentos").click();
  await page.getByRole("button", { name: "Editar Limpeza de Pele" }).click();
  const procedureDrawer = page.getByRole("dialog");
  await procedureDrawer.getByRole("checkbox", { name: USERS.owner.name, exact: true }).check();
  await procedureDrawer.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Procedimento salvo com sucesso.")).toBeVisible();

  await expect(await professionalsOfferedForSkinCleansing(page)).toHaveText(["Dra. E2E", USERS.owner.name]);
  expect(await stillSameDocument(page)).toBe(true);
  await page.unrouteAll({ behavior: "wait" });
});

async function querySlotsOfDraE2E(page: Page): Promise<void> {
  await sidebarLink(page, "Agenda").click();
  await page.getByRole("button", { name: "Novo agendamento" }).click();
  await slotPicker(page, "Selecione o procedimento").click();
  await page.getByRole("option", { name: "Limpeza de Pele (60min)" }).click();
  await page.getByLabel("Data *").fill("2026-08-03");
  await slotPicker(page, "Selecione o profissional").click();
  await page.getByRole("option", { name: "Dra. E2E" }).click();
}

async function closeAppointmentDrawer(page: Page): Promise<void> {
  await page.getByRole("dialog").getByRole("button", { name: "Cancelar" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

test.describe("desativação e reativação", () => {
  test("desativar confirma com os agendamentos que vão para revisão e reativar confirma sem aviso, enviando só is_active, trocando o badge e relendo os horários livres da agenda", async ({
    page,
    context,
  }) => {
    const saved = await reflectSavesInTeam(page);
    await page.route(onEndpoint(AVAILABILITY_ENDPOINT), (route) => {
      const professionalId = new URL(route.request().url()).searchParams.get("professional_id") ?? "";
      if (saved.get(professionalId)?.is_active === false) return route.fulfill({ json: { data: [] } });
      return route.fallback();
    });
    await openAs(page, context, { fault: "professionals-roster" });

    await querySlotsOfDraE2E(page);
    await page.getByLabel("Horário *").click();
    await expect(page.getByRole("option", { name: "10:00" })).toBeVisible();
    await page.keyboard.press("Escape");
    await closeAppointmentDrawer(page);

    await sidebarLink(page, "Profissionais").click();
    await (await openActions(page, "Bruno Convidado")).getByRole("menuitem", { name: "Desativar" }).click();
    const deactivation = page.getByRole("dialog", { name: "Desativar profissional" });
    await expect(
      deactivation.getByText("2 agendamentos futuros irão para revisão. Reativar o profissional não os devolve.", {
        exact: true,
      }),
    ).toBeVisible();
    const put = requestTo(page, "PUT", `${TEAM_ENDPOINT}/${ROSTER_IDS.invited}`);
    await deactivation.getByRole("button", { name: "Desativar" }).click();
    expect((await put).postDataJSON()).toEqual({ is_active: false });
    await expect(card(page, "Bruno Convidado").getByText("Inativo", { exact: true })).toBeVisible();
    await expect
      .soft(page.getByText("Profissional desativado. 2 agendamentos foram marcados para revisão.", { exact: true }))
      .toBeVisible();

    await (await openActions(page, "Bruno Convidado")).getByRole("menuitem", { name: "Reativar" }).click();
    const reactivation = page.getByRole("dialog", { name: "Reativar profissional" });
    await expect(reactivation).toBeVisible();
    await expect.soft(reactivation).not.toContainText("agendamento");
    await page.keyboard.press("Escape");
    await expect(reactivation).toBeHidden();

    await (await openActions(page, "Dra. E2E")).getByRole("menuitem", { name: "Desativar" }).click();
    await page.getByRole("dialog", { name: "Desativar profissional" }).getByRole("button", { name: "Desativar" }).click();
    await expect(card(page, "Dra. E2E").getByText("Inativo", { exact: true })).toBeVisible();

    await querySlotsOfDraE2E(page);
    await expect(page.getByText("Nenhum horário livre neste dia.")).toBeVisible();
    await closeAppointmentDrawer(page);

    await sidebarLink(page, "Profissionais").click();
    await (await openActions(page, "Dra. E2E")).getByRole("menuitem", { name: "Reativar" }).click();
    const reactivated = requestTo(page, "PUT", `${TEAM_ENDPOINT}/${IDS.professional}`);
    await reactivation.getByRole("button", { name: "Reativar" }).click();
    expect((await reactivated).postDataJSON()).toEqual({ is_active: true });
    await expect(card(page, "Dra. E2E").getByText("Ativo", { exact: true })).toBeVisible();

    await querySlotsOfDraE2E(page);
    await page.getByLabel("Horário *").click();
    await expect(page.getByRole("option", { name: "10:00" })).toBeVisible();
    await page.unrouteAll({ behavior: "wait" });
  });

  test("desativar e reativar não aparecem no card do owner nem no de quem está logado", async ({ page, context }) => {
    await openAs(page, context, { fault: "me-in-team" });

    for (const name of ["Dra. E2E", "Owner E2E"]) {
      const menu = await openActions(page, name);
      await expect.soft(menu.getByRole("menuitem"), name).toHaveText(["Editar", "Ausências"]);
      await page.keyboard.press("Escape");
      await expect(menu).toBeHidden();
    }
  });
});

type Absence = { id: string; starts_at: string; ends_at: string; reason: string | null };

async function reflectAbsenceInTeam(page: Page, professionalId: string): Promise<void> {
  const absencesPath = `${TEAM_ENDPOINT}/${professionalId}/absences`;
  let saved: Absence | null = null;
  await page.route(
    (url) => url.pathname.startsWith(TEAM_ENDPOINT),
    async (route) => {
      const request = route.request();
      const { pathname } = new URL(request.url());
      const response = await route.fetch();
      if (request.method() === "POST" && pathname === absencesPath && response.ok()) {
        const body = await response.json();
        saved = body.data;
        return route.fulfill({ response, json: body });
      }
      if (request.method() === "DELETE" && pathname.startsWith(`${absencesPath}/`) && response.ok()) {
        saved = null;
      }
      const current = saved;
      if (request.method() !== "GET") return route.fulfill({ response });
      if (pathname === absencesPath) {
        const { data } = (await response.json()) as { data: Absence[] };
        return route.fulfill({ response, json: { data: current ? [...data, current] : data } });
      }
      if (pathname !== TEAM_ENDPOINT) return route.fulfill({ response });
      const { data } = (await response.json()) as { data: { id: string }[] };
      const team = data.map((person) => (person.id === professionalId ? { ...person, current_absence: current } : person));
      return route.fulfill({ response, json: { data: team } });
    },
  );
}

async function openAbsences(page: Page, name: string): Promise<Locator> {
  await (await openActions(page, name)).getByRole("menuitem", { name: "Ausências" }).click();
  const drawer = page.getByRole("dialog", { name: "Ausências" });
  await expect(drawer).toBeVisible();
  return drawer;
}

test.describe("ausências", () => {
  test("registrar ausência de dia inteiro envia do primeiro dia à meia-noite depois do último, lista e marca o card, e excluir volta a Ativo", async ({
    page,
    context,
  }) => {
    await page.clock.setFixedTime(new Date("2026-10-14T15:00:00Z"));
    await reflectAbsenceInTeam(page, IDS.professional);
    await openAs(page, context, { fault: "professionals-roster" });
    await expect(card(page, "Dra. E2E").getByText("Ativo", { exact: true })).toBeVisible();

    const drawer = await openAbsences(page, "Dra. E2E");
    await expect(drawer.getByText("Nenhuma ausência registrada", { exact: true })).toBeVisible();
    await drawer.getByRole("button", { name: "Registrar ausência" }).click();
    const form = page.getByRole("dialog", { name: "Registrar ausência" });

    await expect(form.getByRole("switch", { name: "Dia inteiro" })).toBeChecked();
    await expect.soft(form.getByLabel("Horário de início")).toHaveCount(0);
    await form.getByLabel(/^Primeiro dia/).fill("2026-10-14");
    await form.getByLabel(/^Último dia/).fill("2026-10-16");
    await form.getByLabel("Motivo").fill("Congresso");

    const posted = requestTo(page, "POST", `${TEAM_ENDPOINT}/${IDS.professional}/absences`);
    await form.getByRole("button", { name: "Salvar" }).click();
    expect((await posted).postDataJSON()).toEqual({
      starts_at: "2026-10-14 00:00:00",
      ends_at: "2026-10-17 00:00:00",
      reason: "Congresso",
    });

    const list = drawer.getByRole("list", { name: "Ausências" });
    await expect(list.getByText("14/10/2026 a 16/10/2026", { exact: true })).toBeVisible();
    await expect.soft(list.getByText("Congresso", { exact: true })).toBeVisible();
    const onLeave = cardBehindDrawer(page, "Dra. E2E");
    await expect(onLeave.getByText("Em ausência até 16/10", { exact: true })).toBeVisible();

    await list.getByRole("button", { name: "Excluir ausência de 14/10/2026 a 16/10/2026" }).click();
    await page.getByRole("dialog", { name: "Excluir ausência" }).getByRole("button", { name: "Excluir" }).click();

    await expect(onLeave.getByText("Ativo", { exact: true })).toBeVisible();
    await expect.soft(drawer.getByText("Nenhuma ausência registrada", { exact: true })).toBeVisible();
    await page.unrouteAll({ behavior: "wait" });
  });

  test("editar abre a ausência no fuso da clínica e envia o horário escolhido, e registrar sobre outra ausência ou sobre agendamentos volta com o erro no início ou com a contagem e o Ver na agenda no primeiro dia, que some ao mudar o período", async ({
    page,
    context,
  }) => {
    await openAs(page, context, { fault: "professionals-roster" });
    const drawer = await openAbsences(page, "Bruno Convidado");

    await drawer.getByRole("button", { name: "Editar ausência de 02/11/2026 a 04/11/2026" }).click();
    const editForm = page.getByRole("dialog", { name: "Editar ausência" });
    await expect(editForm.getByRole("switch", { name: "Dia inteiro" })).toBeChecked();
    await expect.soft(editForm.getByLabel(/^Primeiro dia/)).toHaveValue("2026-11-02");
    await expect.soft(editForm.getByLabel(/^Último dia/)).toHaveValue("2026-11-04");

    await editForm.getByRole("switch", { name: "Dia inteiro" }).click();
    await editForm.getByLabel(/^Fim/).fill("2026-11-02");
    await editForm.getByLabel("Horário de início").fill("14:00");
    await editForm.getByLabel("Horário de fim").fill("18:00");
    const put = requestTo(page, "PUT", `${TEAM_ENDPOINT}/${ROSTER_IDS.invited}/absences/${FUTURE_ABSENCE.id}`);
    await editForm.getByRole("button", { name: "Salvar" }).click();
    expect((await put).postDataJSON()).toEqual({
      starts_at: "2026-11-02 14:00:00",
      ends_at: "2026-11-02 18:00:00",
      reason: null,
    });
    await expect(editForm).toBeHidden();

    await drawer.getByRole("button", { name: "Registrar ausência" }).click();
    const form = page.getByRole("dialog", { name: "Registrar ausência" });
    await form.getByLabel(/^Primeiro dia/).fill("2026-11-03");
    await form.getByLabel(/^Último dia/).fill("2026-11-03");
    await form.getByRole("button", { name: "Salvar" }).click();
    await expect(field(form, /^Primeiro dia/)).toContainText("O profissional já tem uma ausência nesse período.");
    await expect.soft(form.getByLabel(/^Primeiro dia/)).toHaveAttribute("aria-invalid", "true");

    let release: () => void = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route(onEndpoint(`${TEAM_ENDPOINT}/${ROSTER_IDS.invited}/absences`), async (route) => {
      await held;
      return route.fallback();
    });
    await form.getByLabel(/^Primeiro dia/).fill("2026-10-13");
    await form.getByLabel(/^Último dia/).fill("2026-10-14");
    await form.getByRole("button", { name: "Salvar" }).click();
    await expect.soft(form.getByRole("switch", { name: "Dia inteiro" })).toBeDisabled();
    release();
    const conflict = form.getByText(
      "Existem 2 agendamentos deste profissional no período. Remarque-os antes de registrar a ausência.",
      { exact: true },
    );
    await expect(conflict).toBeVisible();

    await form.getByLabel("Motivo").fill("Congresso");
    await expect.soft(conflict).toBeVisible();
    await form.getByLabel(/^Último dia/).fill("2026-10-15");
    await expect.soft(conflict).toHaveCount(0);

    await form.getByLabel(/^Último dia/).fill("2026-10-14");
    await form.getByRole("button", { name: "Salvar" }).click();
    await form.getByRole("button", { name: "Ver na agenda" }).click();
    await expect(page).toHaveURL(`/appointments?professional=${ROSTER_IDS.invited}&date=2026-10-13`, {
      timeout: 15_000,
    });
  });
});
