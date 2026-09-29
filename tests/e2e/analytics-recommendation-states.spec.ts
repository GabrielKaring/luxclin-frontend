import {
  expect,
  test,
  type BrowserContext,
  type Locator,
  type Page,
  type Route,
} from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { apiError } from "./fixtures/proxy-mock";
import { IDS, type Fault } from "./stub/fixtures";

const PROMPT = "Escolha uma paciente ou uma faixa etária";
const NO_DATA = "Ainda não há dados suficientes para este recorte";
const UNAVAILABLE = "Serviço de análise indisponível";
const ACCESS_DENIED = "Você não tem acesso a esta área.";

const CLIENT_PATH = `/api/proxy/api/v1/clients/${IDS.client}`;
const CLIENT_PROPENSITY_PATH = `/api/proxy/api/v1/analytics/procedure-propensity/clients/${IDS.client}`;
const AGE_BANDS_PATH = "/api/proxy/api/v1/analytics/age-bands";
const AGE_BAND_PROPENSITY_PATH =
  "/api/proxy/api/v1/analytics/procedure-propensity";

const pathIs =
  (pathname: string) =>
  (url: URL): boolean =>
    url.pathname === pathname;

const recommendationItems = (page: Page): Locator =>
  page
    .getByRole("list", { name: "Procedimentos recomendados" })
    .getByRole("listitem");

const retryButton = (page: Page): Locator =>
  page.getByRole("button", { name: "Tentar novamente" });

const resultTitle = (page: Page): Locator =>
  page.getByRole("heading", { level: 3 });

const ageBandSelect = (page: Page): Locator =>
  page.getByRole("combobox", { name: "Faixa etária" });

const ageBandModeButton = (page: Page): Locator =>
  page.getByRole("button", { name: "Por faixa etária" });

const loadingStatus = (page: Page): Locator =>
  page.getByRole("status").filter({ hasText: "Carregando" });

async function openAsAdmin(
  page: Page,
  context: BrowserContext,
  path: string,
  fault?: Fault,
): Promise<void> {
  await seedAuth(context, { role: "admin", fault });
  await page.goto(path);
}

async function pickPatient(page: Page): Promise<void> {
  await page.getByLabel("Buscar paciente").fill("Paciente E");
  await page
    .getByRole("list", { name: "Pacientes encontradas" })
    .getByRole("button", { name: "Paciente E2E" })
    .click();
}

function countRequests(page: Page, pathname: string): () => number {
  let count = 0;
  page.on("request", (req) => {
    if (new URL(req.url()).pathname === pathname) count += 1;
  });
  return () => count;
}

async function holdUntilReleased(
  page: Page,
  pathname: string,
): Promise<() => void> {
  let release: () => void = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route(pathIs(pathname), async (route) => {
    await held;
    await route.fallback();
  });
  return release;
}

async function failUntilRecovered(
  page: Page,
  pathname: string,
  fail: (route: Route) => Promise<void>,
): Promise<{ recover: () => void }> {
  let recovered = false;
  await page.route(pathIs(pathname), (route) =>
    recovered ? route.fallback() : fail(route),
  );
  return { recover: () => (recovered = true) };
}

const respondWith =
  (status: number, code: string, message: string) =>
  (route: Route): Promise<void> =>
    route.fulfill({
      status,
      contentType: "application/json",
      body: JSON.stringify(apiError(code, message)),
    });

const serviceUnavailable = respondWith(
  503,
  "SERVICE_UNAVAILABLE",
  "Serviço indisponível.",
);

test.describe("estados do painel de recomendações", () => {
  test("antes de qualquer escolha os dois modos pedem uma paciente ou uma faixa etária", async ({
    page,
    context,
  }) => {
    await openAsAdmin(page, context, "/analytics");

    await expect(page.getByText(PROMPT)).toBeVisible();

    await ageBandModeButton(page).click();
    await expect(ageBandSelect(page)).toBeVisible();
    await expect(page.getByText(PROMPT)).toBeVisible();
    await expect(recommendationItems(page)).toHaveCount(0);
  });

  const PENDING_CASES: {
    name: string;
    pathname: string;
    entry: string;
    act: (page: Page) => Promise<void>;
    settled: (page: Page) => Locator;
  }[] = [
    {
      name: "a paciente indicada no endereço",
      pathname: CLIENT_PATH,
      entry: `/analytics?client=${IDS.client}`,
      act: async () => {},
      settled: (page) => resultTitle(page).filter({ hasText: "Paciente E2E" }),
    },
    {
      name: "a propensão da paciente escolhida",
      pathname: CLIENT_PROPENSITY_PATH,
      entry: "/analytics",
      act: pickPatient,
      settled: (page) => recommendationItems(page).first(),
    },
    {
      name: "a lista de faixas etárias",
      pathname: AGE_BANDS_PATH,
      entry: "/analytics",
      act: (page) => ageBandModeButton(page).click(),
      settled: ageBandSelect,
    },
  ];

  for (const { name, pathname, entry, act, settled } of PENDING_CASES) {
    test(`enquanto ${name} não responde mostra o carregamento no lugar do conteúdo`, async ({
      page,
      context,
    }) => {
      const release = await holdUntilReleased(page, pathname);
      await openAsAdmin(page, context, entry);

      await act(page);

      await expect(loadingStatus(page)).toBeVisible();
      await expect(settled(page)).toHaveCount(0);
      await expect(page.getByText(PROMPT)).toHaveCount(0);

      release();

      await expect(settled(page)).toBeVisible();
      await expect(loadingStatus(page)).toHaveCount(0);
    });
  }

  const NO_DATA_CASES: { name: string; fault?: Fault; notFound?: boolean }[] = [
    { name: "propensão com lista vazia", fault: "propensity-empty" },
    { name: "404 da propensão", notFound: true },
  ];

  for (const { name, fault, notFound } of NO_DATA_CASES) {
    test(`${name} mostra que ainda não há dados para o recorte`, async ({
      page,
      context,
    }) => {
      if (notFound) {
        await page.route(
          pathIs(CLIENT_PROPENSITY_PATH),
          respondWith(404, "NOT_FOUND", "Recurso não encontrado."),
        );
      }
      await openAsAdmin(
        page,
        context,
        `/analytics?client=${IDS.client}`,
        fault,
      );

      await expect(page.getByText(NO_DATA)).toBeVisible();
      await expect(recommendationItems(page)).toHaveCount(0);
      await expect(page.getByText(UNAVAILABLE)).toHaveCount(0);
    });
  }

  const OUTAGES: { name: string; fail: (route: Route) => Promise<void> }[] = [
    { name: "503", fail: serviceUnavailable },
    { name: "falha de rede", fail: (route) => route.abort("failed") },
  ];

  for (const { name, fail } of OUTAGES) {
    test(`${name} na propensão mostra serviço indisponível e Tentar novamente traz o resultado quando a API volta`, async ({
      page,
      context,
    }) => {
      const outage = await failUntilRecovered(
        page,
        CLIENT_PROPENSITY_PATH,
        fail,
      );
      await openAsAdmin(page, context, "/analytics");

      await pickPatient(page);

      await expect(page.getByText(UNAVAILABLE)).toBeVisible();
      await expect(recommendationItems(page)).toHaveCount(0);

      outage.recover();
      await retryButton(page).click();

      await expect(recommendationItems(page)).toHaveCount(3);
      await expect(page.getByText(UNAVAILABLE)).toHaveCount(0);
    });
  }

  test("403 da API na propensão mostra acesso negado, sem Tentar novamente", async ({
    page,
    context,
  }) => {
    await page.route(
      pathIs(CLIENT_PROPENSITY_PATH),
      respondWith(403, "FORBIDDEN", "Acesso negado."),
    );
    await openAsAdmin(page, context, `/analytics?client=${IDS.client}`);

    await expect(page.getByText(ACCESS_DENIED)).toBeVisible();
    await expect(retryButton(page)).toHaveCount(0);
    await expect(page.getByText(UNAVAILABLE)).toHaveCount(0);
  });

  test("falha ao carregar a paciente do endereço mostra erro com Tentar novamente e recupera", async ({
    page,
    context,
  }) => {
    const outage = await failUntilRecovered(
      page,
      CLIENT_PATH,
      respondWith(500, "SERVER_ERROR", "Erro interno."),
    );
    await openAsAdmin(page, context, `/analytics?client=${IDS.client}`);

    await expect(
      page.getByText("Não foi possível carregar a paciente"),
    ).toBeVisible();

    outage.recover();
    await retryButton(page).click();

    await expect(resultTitle(page)).toHaveText("Paciente E2E");
    await expect(recommendationItems(page)).toHaveCount(3);
  });

  test("falha ao carregar as faixas etárias mostra erro com Tentar novamente e libera o seletor", async ({
    page,
    context,
  }) => {
    const outage = await failUntilRecovered(
      page,
      AGE_BANDS_PATH,
      serviceUnavailable,
    );
    await openAsAdmin(page, context, "/analytics");

    await ageBandModeButton(page).click();

    await expect(page.getByText(UNAVAILABLE)).toBeVisible();
    await expect(ageBandSelect(page)).toHaveCount(0);

    outage.recover();
    await retryButton(page).click();

    await expect(ageBandSelect(page)).toBeVisible();
  });

  const clientSnapshot = (recommendations: unknown) => ({
    client_id: IDS.client,
    feature_date: "2026-09-27",
    feature_version: "v2",
    model_version: "age-band-popularity-0.1.0",
    age_band: "35-44",
    missing_age: false,
    below_minimum_age: false,
    low_confidence: false,
    recommendations,
  });

  const UNREADABLE_RECOMMENDATIONS: {
    name: string;
    data: unknown;
  }[] = [
    {
      name: "pontuação em texto",
      data: clientSnapshot([
        {
          procedure_id: IDS.procedure,
          procedure_name: "Limpeza de Pele",
          propensity_score: "alto",
          evidence: {
            share_percent: 47.1,
            sample_size: 34,
            summary: "47.1% fizeram.",
          },
        },
      ]),
    },
    {
      name: "lista de recomendações em forma de objeto",
      data: clientSnapshot({ procedure_id: IDS.procedure }),
    },
    {
      name: "item nulo na lista de recomendações",
      data: clientSnapshot([null]),
    },
    {
      name: "dados nulos",
      data: null,
    },
  ];

  for (const { name, data } of UNREADABLE_RECOMMENDATIONS) {
    test(`propensão ilegível por ${name} mostra serviço indisponível sem oferecer Tentar novamente`, async ({
      page,
      context,
    }) => {
      await page.route(pathIs(CLIENT_PROPENSITY_PATH), (route) =>
        route.fulfill({
          contentType: "application/json",
          body: JSON.stringify({ data }),
        }),
      );
      await openAsAdmin(page, context, `/analytics?client=${IDS.client}`);

      await expect(page.getByText(UNAVAILABLE)).toBeVisible();
      await expect(retryButton(page)).toHaveCount(0);
      await expect(recommendationItems(page)).toHaveCount(0);
    });
  }

  test("trocar para faixa etária descarta a paciente do endereço e voltar para Por paciente pede nova escolha", async ({
    page,
    context,
  }) => {
    await openAsAdmin(page, context, `/analytics?client=${IDS.client}`);
    await expect(resultTitle(page)).toHaveText("Paciente E2E");

    await ageBandModeButton(page).click();
    await expect(ageBandSelect(page)).toBeVisible();
    await page.getByRole("button", { name: "Por paciente" }).click();

    await expect(page.getByText(PROMPT)).toBeVisible();
    await expect(
      resultTitle(page).filter({ hasText: "Paciente E2E" }),
    ).toHaveCount(0);
    await expect(recommendationItems(page)).toHaveCount(0);
  });
});

async function tabUntilFocused(
  page: Page,
  target: Locator,
  key: "Tab" | "Shift+Tab" = "Tab",
  maxTabs = 40,
): Promise<void> {
  for (let i = 0; i < maxTabs; i += 1) {
    await page.keyboard.press(key);
    if (await target.evaluate((el) => el === document.activeElement)) return;
  }
  throw new Error("o foco não chegou ao controle pelo Tab");
}

async function expectFocusVisible(target: Locator): Promise<void> {
  await expect(target).toBeFocused();
  await expect
    .poll(() =>
      target.evaluate((el) => {
        const style = getComputedStyle(el);
        const hasRing = /0px 0px 0px [1-9]/.test(style.boxShadow);
        const hasOutline =
          style.outlineStyle !== "none" && style.outlineWidth !== "0px";
        return el.matches(":focus-visible") && (hasRing || hasOutline);
      }),
    )
    .toBe(true);
}

async function horizontalOverflow(page: Page): Promise<number> {
  return page.evaluate(() => {
    const doc = document.documentElement;
    const main = document.querySelector("main");
    const mainOverflow = main ? main.scrollWidth - main.clientWidth : 0;
    return Math.max(doc.scrollWidth - doc.clientWidth, mainOverflow);
  });
}

test.describe("teclado e layout do painel de recomendações", () => {
  test.use({ viewport: { width: 1024, height: 768 } });

  test("busca, modo, faixa e Tentar novamente funcionam só pelo teclado com foco visível, sem estouro horizontal no desktop e no tablet", async ({
    page,
    context,
  }) => {
    await page.route(pathIs(AGE_BAND_PROPENSITY_PATH), serviceUnavailable);
    const bandCalls = countRequests(page, AGE_BAND_PROPENSITY_PATH);
    await openAsAdmin(page, context, "/analytics");

    const search = page.getByLabel("Buscar paciente");
    await tabUntilFocused(page, search);
    await expectFocusVisible(search);
    await page.keyboard.type("Paciente E");
    const result = page
      .getByRole("list", { name: "Pacientes encontradas" })
      .getByRole("button", { name: "Paciente E2E" });
    await tabUntilFocused(page, result);
    await expectFocusVisible(result);
    await page.keyboard.press("Enter");
    await expect(resultTitle(page)).toHaveText("Paciente E2E");
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(1);

    const ageBandMode = ageBandModeButton(page);
    await tabUntilFocused(page, ageBandMode, "Shift+Tab");
    await expectFocusVisible(ageBandMode);
    await page.keyboard.press("Enter");
    await expect(ageBandMode).toHaveAttribute("aria-pressed", "true");

    await tabUntilFocused(page, ageBandSelect(page));
    await expectFocusVisible(ageBandSelect(page));
    await page.keyboard.press("Enter");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(ageBandSelect(page)).toHaveText(/ anos$/);

    await expect(page.getByText(UNAVAILABLE)).toBeVisible();
    const callsBeforeRetry = bandCalls();
    await tabUntilFocused(page, retryButton(page));
    await expectFocusVisible(retryButton(page));
    await page.keyboard.press("Enter");
    await expect.poll(bandCalls).toBeGreaterThan(callsBeforeRetry);

    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(1);
    await page.setViewportSize({ width: 768, height: 1024 });
    await expect(page.getByText(UNAVAILABLE)).toBeVisible();
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(1);
  });
});
