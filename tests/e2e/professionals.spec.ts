import { expect, test, type BrowserContext, type Locator, type Page, type Route } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { apiError } from "./fixtures/proxy-mock";
import { IDS, ROSTER_IDS, type Fault, type Role } from "./stub/fixtures";

const PAGE_URL = "/professionals";
const TEAM_ENDPOINT = "/api/proxy/api/v1/professionals";
const METRICS_ENDPOINT = "/api/proxy/api/v1/financial/revenue-by-professional";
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

  test("sem ninguém cadastrado, mostra o estado vazio no lugar da busca e das abas", async ({
    page,
    context,
  }) => {
    await openAs(page, context, { fault: "professionals-empty" });

    await expect(page.getByText("Nenhum profissional cadastrado", { exact: true })).toBeVisible();
    await expect.soft(page.getByText("0 na equipe · 0 ativos", { exact: true })).toBeVisible();
    await expect.soft(searchBox(page)).toHaveCount(0);
    await expect.soft(page.getByRole("tab")).toHaveCount(0);
    await expect.soft(page.getByText("Nenhum profissional encontrado")).toHaveCount(0);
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
