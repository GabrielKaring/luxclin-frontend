import {
  expect,
  test,
  type APIRequestContext,
  type APIResponse,
  type BrowserContext,
  type Page,
} from "@playwright/test";
import { apiError, mockProxy } from "./fixtures/proxy-mock";
import {
  REVOKED_REFRESH_TOKEN,
  ROOMS,
  accessTokenFor,
  delayedRefreshToken,
  refreshTokenFor,
  refreshTokenWithShape,
  refreshTokenWithStatus,
  taggedRefreshToken,
  type RefreshShape,
} from "./stub/fixtures";


const ACCESS_COOKIE = "access_token";
const REFRESH_COOKIE = "refresh_token";
const SEVEN_DAYS_IN_SECONDS = 7 * 24 * 60 * 60;
const STUB_URL = `http://localhost:${process.env.STUB_PORT ?? 8788}`;
const RETENTION_MS = 2_000;

async function refreshCallsWith(request: APIRequestContext, token: string): Promise<number> {
  const response = await request.get(`${STUB_URL}/__e2e/refresh-calls`);
  const { tokens } = (await response.json()) as { tokens: string[] };
  return tokens.filter((value) => value === token).length;
}

type SeededCookies = { access?: string; refresh?: string };

async function seedCookies(
  context: BrowserContext,
  { access, refresh }: SeededCookies,
): Promise<void> {
  const base = { domain: "localhost", path: "/", httpOnly: false as const };
  const cookies = [
    ...(access ? [{ name: ACCESS_COOKIE, value: access, ...base }] : []),
    ...(refresh ? [{ name: REFRESH_COOKIE, value: refresh, ...base }] : []),
  ];
  await context.addCookies(cookies);
}

async function cookieJar(context: BrowserContext): Promise<Record<string, string>> {
  const cookies = await context.cookies();
  return Object.fromEntries(cookies.map((cookie) => [cookie.name, cookie.value]));
}

function setCookieHeaders(response: APIResponse): string[] {
  return response
    .headersArray()
    .filter((header) => header.name.toLowerCase() === "set-cookie")
    .map((header) => header.value);
}

function setCookieFor(response: APIResponse, name: string): string | undefined {
  return setCookieHeaders(response).find((value) => value.startsWith(`${name}=`));
}

function refreshToken(context: BrowserContext): Promise<APIResponse> {
  return context.request.post("/api/auth/refresh-token");
}

// ---------------------------------------------------------------------------
// Route handler — os quatro desfechos e o cookie que cada um mexe
// ---------------------------------------------------------------------------

test.describe("POST /api/auth/refresh-token", () => {
  test("sem cookie de refresh recusa a renovação e apaga os dois cookies", async ({
    context,
  }) => {
    await seedCookies(context, { access: accessTokenFor("admin") });

    const response = await refreshToken(context);

    expect.soft(response.status()).toBe(401);
    expect.soft(await response.json()).toEqual({ error: "Sem refresh token." });

    for (const name of [ACCESS_COOKIE, REFRESH_COOKIE]) {
      expect
        .soft(setCookieFor(response, name), `Set-Cookie de ${name}`)
        .toMatch(/Max-Age=0|Expires=Thu, 01 Jan 1970/i);
    }

    const jar = await cookieJar(context);
    expect.soft(jar).not.toHaveProperty(ACCESS_COOKIE);
    expect(jar).not.toHaveProperty(REFRESH_COOKIE);
  });

  test("refresh recusado pelo backend expira a sessão e apaga os dois cookies", async ({
    context,
  }) => {
    await seedCookies(context, {
      access: accessTokenFor("admin"),
      refresh: REVOKED_REFRESH_TOKEN,
    });

    const response = await refreshToken(context);

    expect.soft(response.status()).toBe(401);
    expect.soft(await response.json()).toEqual({ error: "Sessão expirada." });

    const jar = await cookieJar(context);
    expect.soft(jar).not.toHaveProperty(ACCESS_COOKIE);
    expect(jar).not.toHaveProperty(REFRESH_COOKIE);
  });

  test("backend indisponível responde 503 e mantém os dois cookies no navegador", async ({
    context,
  }) => {
    const seeded = {
      access: accessTokenFor("admin"),
      refresh: refreshTokenWithStatus(500),
    };
    await seedCookies(context, seeded);

    const response = await refreshToken(context);

    expect.soft(response.status()).toBe(503);
    expect.soft(await response.json()).toEqual({ error: "Serviço indisponível." });
    expect.soft(setCookieHeaders(response)).toHaveLength(0);
    // O ponto da distinção: o refresh token sobrevive ao blip, então a próxima
    // tentativa ainda tem com o que renovar.
    expect(await cookieJar(context)).toMatchObject({
      [ACCESS_COOKIE]: seeded.access,
      [REFRESH_COOKIE]: seeded.refresh,
    });
  });

  test("timeout e throttle do backend são indisponibilidade, não sessão expirada", async ({
    context,
  }) => {
    // 5xx é o caso óbvio; 408 e 429 são transitórios e caem no mesmo lado do corte.
    for (const status of [500, 502, 503, 408, 429]) {
      await context.clearCookies();
      const refresh = refreshTokenWithStatus(status);
      await seedCookies(context, { access: accessTokenFor("admin"), refresh });

      const response = await refreshToken(context);

      expect.soft(response.status(), `backend ${status}`).toBe(503);
      expect
        .soft(await response.json(), `backend ${status}`)
        .toEqual({ error: "Serviço indisponível." });
      expect.soft((await cookieJar(context))[REFRESH_COOKIE], `backend ${status}`).toBe(refresh);
    }
  });

  test("backend pendurado vira indisponibilidade em vez de esperar sem fim", async ({
    context,
  }) => {
    const seeded = {
      access: accessTokenFor("admin"),
      refresh: refreshTokenWithShape("no-response"),
    };
    await seedCookies(context, seeded);

    const response = await refreshToken(context);

    expect.soft(response.status()).toBe(503);
    expect.soft(await response.json()).toEqual({ error: "Serviço indisponível." });
    expect(await cookieJar(context)).toMatchObject({
      [ACCESS_COOKIE]: seeded.access,
      [REFRESH_COOKIE]: seeded.refresh,
    });
  });

  test("recusa do backend em qualquer 4xx não transitório apaga os dois cookies", async ({
    context,
  }) => {
    for (const status of [400, 403, 422]) {
      await context.clearCookies();
      await seedCookies(context, {
        access: accessTokenFor("admin"),
        refresh: refreshTokenWithStatus(status),
      });

      const response = await refreshToken(context);

      expect.soft(response.status(), `backend ${status}`).toBe(401);
      expect
        .soft(await response.json(), `backend ${status}`)
        .toEqual({ error: "Sessão expirada." });

      const jar = await cookieJar(context);
      expect.soft(jar, `backend ${status}`).not.toHaveProperty(ACCESS_COOKIE);
      expect.soft(jar, `backend ${status}`).not.toHaveProperty(REFRESH_COOKIE);
    }
  });

  test("corpo de resposta ilegível é resposta inválida, não erro interno nem sessão renovada", async ({
    context,
  }) => {
    const seeded = {
      access: accessTokenFor("admin"),
      refresh: refreshTokenWithShape("unreadable-body"),
    };
    await seedCookies(context, seeded);

    const response = await refreshToken(context);

    // Ler o payload lança no servidor, e isso cai no mesmo lado do corte que um 2xx
    // sem tokens: resposta inválida, nunca exceção 500.
    expect.soft(response.status()).toBe(502);
    expect.soft(await response.json()).toEqual({ error: "Resposta de autenticação inválida." });
    expect.soft(setCookieHeaders(response)).toHaveLength(0);
    // Nem sessão renovada nem sessão perdida: o jar sai daqui como entrou.
    expect(await cookieJar(context)).toMatchObject({
      [ACCESS_COOKIE]: seeded.access,
      [REFRESH_COOKIE]: seeded.refresh,
    });
  });

  test("resposta de autenticação inválida não é sessão expirada e preserva os cookies", async ({
    context,
  }) => {
    const seeded = {
      access: accessTokenFor("admin"),
      refresh: refreshTokenWithShape("data-array"),
    };
    await seedCookies(context, seeded);

    const response = await refreshToken(context);

    expect.soft(response.status()).toBe(502);
    expect
      .soft(await response.json())
      .toEqual({ error: "Resposta de autenticação inválida." });
    // Contrato quebrado do backend não derruba a sessão do usuário.
    expect.soft(setCookieHeaders(response)).toHaveLength(0);
    expect(await cookieJar(context)).toMatchObject({
      [ACCESS_COOKIE]: seeded.access,
      [REFRESH_COOKIE]: seeded.refresh,
    });
  });

  test("sucesso não expõe token no corpo e regrava os dois cookies com as opções de sessão", async ({
    context,
  }) => {
    await seedCookies(context, {
      access: "stale-access-token",
      refresh: refreshTokenFor("professional"),
    });

    const response = await refreshToken(context);

    expect.soft(response.status()).toBe(200);
    // Os tokens existem só como cookie httpOnly: o corpo não os carrega.
    expect.soft(await response.json()).toEqual({ ok: true });

    for (const name of [ACCESS_COOKIE, REFRESH_COOKIE]) {
      const header = setCookieFor(response, name);
      expect.soft(header, `Set-Cookie de ${name}`).toBeDefined();
      expect.soft(header).toMatch(/HttpOnly/i);
      expect.soft(header).toMatch(/Path=\//i);
      expect.soft(header).toMatch(/SameSite=lax/i);
      expect.soft(header).toMatch(new RegExp(`Max-Age=${SEVEN_DAYS_IN_SECONDS}`, "i"));
    }

    // O navegador ficou com os tokens novos, não com o access token velho.
    expect(await cookieJar(context)).toMatchObject({
      [ACCESS_COOKIE]: accessTokenFor("professional"),
      [REFRESH_COOKIE]: refreshTokenFor("professional"),
    });
  });

  test("duas renovações concorrentes com o mesmo refresh token cobram uma renovação só do backend", async ({
    context,
    request,
  }) => {
    const refresh = delayedRefreshToken("admin", `concorrente-${test.info().testId}`, 500);
    await seedCookies(context, { access: "stale-access-token", refresh });

    const [first, second] = await Promise.all([refreshToken(context), refreshToken(context)]);

    expect.soft(await refreshCallsWith(request, refresh)).toBe(1);

    for (const [label, response] of [
      ["primeira", first],
      ["segunda", second],
    ] as const) {
      expect.soft(response.status(), label).toBe(200);
      expect.soft(await response.json(), label).toEqual({ ok: true });
      expect.soft(setCookieFor(response, ACCESS_COOKIE), label).toContain(
        accessTokenFor("admin"),
      );
    }

    expect(await cookieJar(context)).toMatchObject({
      [ACCESS_COOKIE]: accessTokenFor("admin"),
      [REFRESH_COOKIE]: refresh,
    });
  });

  test("renovar de novo com o mesmo refresh token só volta a cobrar o backend depois da janela de retenção", async ({
    context,
    request,
  }) => {
    const refresh = taggedRefreshToken("admin", `retencao-${test.info().testId}`);
    await seedCookies(context, { access: "stale-access-token", refresh });

    const first = await refreshToken(context);
    const withinWindow = await refreshToken(context);

    expect.soft(first.status(), "primeira").toBe(200);
    expect.soft(withinWindow.status(), "dentro da janela").toBe(200);
    expect
      .soft(setCookieFor(withinWindow, ACCESS_COOKIE), "dentro da janela")
      .toContain(accessTokenFor("admin"));
    expect.soft(await refreshCallsWith(request, refresh), "dentro da janela").toBe(1);

    await new Promise((resolve) => setTimeout(resolve, RETENTION_MS + 500));

    const afterWindow = await refreshToken(context);

    expect.soft(afterWindow.status(), "depois da janela").toBe(200);
    expect(await refreshCallsWith(request, refresh), "depois da janela").toBe(2);
  });

  test("renovação recusada ou indisponível não fica retida, e a tentativa seguinte volta ao backend", async ({
    context,
    request,
  }) => {
    for (const [backendStatus, expectedStatus] of [
      [500, 503],
      [401, 401],
    ] as const) {
      const refresh = refreshTokenWithStatus(
        backendStatus,
        `sem-retencao-${backendStatus}-${test.info().testId}`,
      );

      for (const attempt of ["primeira", "segunda"] as const) {
        await context.clearCookies();
        await seedCookies(context, { access: accessTokenFor("admin"), refresh });

        const response = await refreshToken(context);

        expect
          .soft(response.status(), `backend ${backendStatus} — ${attempt} tentativa`)
          .toBe(expectedStatus);
      }

      expect
        .soft(await refreshCallsWith(request, refresh), `backend ${backendStatus}`)
        .toBe(2);
    }
  });
});

// ---------------------------------------------------------------------------
// Desempacotamento do payload do backend
// ---------------------------------------------------------------------------

test.describe("payload de refresh do backend", () => {
  test("os dois tokens no envelope, na raiz ou com data nulo renovam a sessão", async ({
    context,
  }) => {
    const shapes: RefreshShape[] = ["envelope", "root", "data-null-root"];

    for (const shape of shapes) {
      // Zera o jar para que o access token renovado seja prova desta iteração,
      // e não resíduo da anterior.
      await context.clearCookies();
      await seedCookies(context, { refresh: refreshTokenWithShape(shape) });

      const response = await refreshToken(context);

      expect.soft(response.status(), shape).toBe(200);
      expect.soft(await response.json(), shape).toEqual({ ok: true });
      // A sessão renovada aparece no jar de cookies, nunca no corpo.
      expect.soft(await cookieJar(context), shape).toMatchObject({
        [ACCESS_COOKIE]: accessTokenFor("admin"),
        [REFRESH_COOKIE]: refreshTokenFor("admin"),
      });
    }
  });

  test("resposta sem os dois tokens é inválida, seja o formato que for", async ({
    context,
  }) => {
    const shapes: RefreshShape[] = [
      "data-string",
      "data-array",
      "body-null",
      "scalar",
      "only-access",
      "only-refresh",
    ];

    for (const shape of shapes) {
      const refresh = refreshTokenWithShape(shape);
      await seedCookies(context, { refresh });

      const response = await refreshToken(context);

      expect.soft(response.status(), shape).toBe(502);
      expect
        .soft(await response.json(), shape)
        .toEqual({ error: "Resposta de autenticação inválida." });
      // Nem 500 nem cookie apagado: o refresh token segue disponível.
      expect.soft((await cookieJar(context))[REFRESH_COOKIE], shape).toBe(refresh);
    }
  });
});

// ---------------------------------------------------------------------------
// Middleware — renovação transparente na navegação
// ---------------------------------------------------------------------------

test.describe("middleware — renovação de sessão em rota privada", () => {
  test("access token ausente com refresh válido renova a sessão sem passar pelo login", async ({
    page,
    context,
  }) => {
    await seedCookies(context, { refresh: refreshTokenFor("admin") });

    await page.goto("/dashboard");

    await expect(page).toHaveURL(/\/dashboard$/);
    // O layout server-side já busca o perfil com o access token recém-gravado.
    await expect(page.getByText("Admin E2E")).toBeVisible();

    const jar = await cookieJar(context);
    expect.soft(jar[ACCESS_COOKIE]).toBe(accessTokenFor("admin"));
    expect(jar[REFRESH_COOKIE]).toBe(refreshTokenFor("admin"));
  });

  test("refresh recusado leva ao login com os cookies limpos", async ({ page, context }) => {
    await seedCookies(context, { refresh: REVOKED_REFRESH_TOKEN });

    await page.goto("/dashboard");

    await expect(page).toHaveURL(/\/login$/);
    const jar = await cookieJar(context);
    expect.soft(jar).not.toHaveProperty(ACCESS_COOKIE);
    expect(jar).not.toHaveProperty(REFRESH_COOKIE);
  });

  test("backend indisponível leva ao aviso de acesso não renovado sem descartar o refresh token", async ({
    page,
    context,
    baseURL,
  }) => {
    const refresh = refreshTokenWithStatus(503);
    await seedCookies(context, { refresh });

    await page.goto("/dashboard");

    // O usuário não perdeu a sessão: pedir a senha dele por causa de um blip do
    // servidor cobra dele um problema que não é dele.
    await expect(page).toHaveURL(`${baseURL}/session-unavailable?next=%2Fdashboard`);
    await expect(page.getByRole("button", { name: "Entrar", exact: true })).toHaveCount(0);
    const jar = await cookieJar(context);
    expect.soft(jar).not.toHaveProperty(ACCESS_COOKIE);
    // Quando o backend voltar, a próxima navegação renova sozinha.
    expect(jar[REFRESH_COOKIE]).toBe(refresh);
  });

  test("resposta de refresh sem os tokens leva ao aviso de acesso não renovado sem descartar o refresh token", async ({
    page,
    context,
    baseURL,
  }) => {
    const refresh = refreshTokenWithShape("only-access");
    await seedCookies(context, { refresh });

    await page.goto("/dashboard");

    // 2xx sem os dois tokens é contrato quebrado do backend, não sessão revogada:
    // deslogar aqui puniria o usuário por um defeito que o deploy seguinte conserta.
    await expect(page).toHaveURL(`${baseURL}/session-unavailable?next=%2Fdashboard`);
    await expect(page.getByRole("button", { name: "Entrar", exact: true })).toHaveCount(0);
    const jar = await cookieJar(context);
    expect.soft(jar).not.toHaveProperty(ACCESS_COOKIE);
    expect(jar[REFRESH_COOKIE]).toBe(refresh);
  });

  test("gating sem sessão e redirecionamento de rota de auth seguem valendo", async ({
    page,
    context,
  }) => {
    // Sem cookie algum a rota privada não tem o que renovar.
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login$/);

    await seedCookies(context, {
      access: accessTokenFor("admin"),
      refresh: refreshTokenFor("admin"),
    });

    await page.goto("/login");
    await expect(page).toHaveURL(/\/dashboard$/);
  });
});

// ---------------------------------------------------------------------------
// Cliente api() — 401 no browser dispara o refresh; o desfecho do refresh decide
// se o usuário vai para o login
// ---------------------------------------------------------------------------

test.describe("api() no browser diante de sessão não renovável", () => {
  /** Falha temporária da renovação: o aviso convida a tentar de novo, não a entrar de novo. */
  const RENEWAL_FAILED_NOTICE = /não foi possível renovar sua sessão.*tente novamente/i;
  /** O aviso que só cabe quando a sessão morreu de verdade — e que manda para o login. */
  const SESSION_EXPIRED_NOTICE = /sess[ãa]o expirada/i;

  // O desfecho só existe se o 401 realmente virou uma chamada ao route handler de
  // refresh do app sob teste — daí guardar a URL cheia, e não só a contagem.
  function trackRefreshCalls(page: Page): string[] {
    const calls: string[] = [];
    page.on("request", (request) => {
      if (new URL(request.url()).pathname === "/api/auth/refresh-token") {
        calls.push(request.url());
      }
    });
    return calls;
  }

  const roomsList = {
    data: ROOMS,
    meta: { current_page: 1, last_page: 1, per_page: 15, total: ROOMS.length },
  };

  test("backend indisponível avisa o usuário sem deslogar nem repetir a requisição", async ({
    page,
    context,
    baseURL,
  }) => {
    const refreshCalls = trackRefreshCalls(page);
    const refresh = refreshTokenWithStatus(500);
    await seedCookies(context, { access: accessTokenFor("admin"), refresh });

    const attempts: string[] = [];
    await mockProxy(page, {
      "GET api/v1/rooms": { body: roomsList },
      "POST api/v1/rooms": async (route) => {
        attempts.push(route.request().method());
        await route.fulfill({
          status: 401,
          contentType: "application/json",
          body: JSON.stringify(apiError("UNAUTHENTICATED", "Não autenticado.")),
        });
      },
    });

    await page.goto("/rooms");
    await page.getByRole("button", { name: "Nova sala" }).click();
    await page.getByLabel("Nome *").fill("Sala 2");
    await page.getByLabel("Capacidade *").fill("3");
    await page.getByRole("button", { name: "Criar sala" }).click();

    // O usuário é avisado da falha temporária em vez de ser jogado no login.
    await expect(page.getByText(RENEWAL_FAILED_NOTICE)).toBeVisible();
    await expect.soft(page.getByText(SESSION_EXPIRED_NOTICE)).toHaveCount(0);
    await expect(page).toHaveURL(/\/rooms$/);
    await expect(page.getByText("Sala criada com sucesso.")).toHaveCount(0);
    // Repetir a requisição com a mesma sessão só gastaria outro 401.
    expect.soft(attempts).toHaveLength(1);
    expect.soft(refreshCalls).toEqual([`${baseURL}/api/auth/refresh-token`]);
    expect((await cookieJar(context))[REFRESH_COOKIE]).toBe(refresh);
  });

  test("resposta de renovação inválida avisa na própria rota, sem deslogar nem repetir", async ({
    page,
    context,
    baseURL,
  }) => {
    // Renovação que volta 2xx sem os tokens: defeito de contrato do backend. Se ele
    // custasse a sessão, um deploy torto do backend derrubaria todo mundo do sistema.
    const refreshCalls = trackRefreshCalls(page);
    const refresh = refreshTokenWithShape("data-array");
    await seedCookies(context, { access: accessTokenFor("admin"), refresh });

    const attempts: string[] = [];
    await mockProxy(page, {
      "GET api/v1/rooms": { body: roomsList },
      "POST api/v1/rooms": async (route) => {
        attempts.push(route.request().method());
        await route.fulfill({
          status: 401,
          contentType: "application/json",
          body: JSON.stringify(apiError("UNAUTHENTICATED", "Não autenticado.")),
        });
      },
    });

    await page.goto("/rooms");
    await page.getByRole("button", { name: "Nova sala" }).click();
    await page.getByLabel("Nome *").fill("Sala 2");
    await page.getByLabel("Capacidade *").fill("3");
    await page.getByRole("button", { name: "Criar sala" }).click();

    await expect(page.getByText(RENEWAL_FAILED_NOTICE)).toBeVisible();
    await expect.soft(page.getByText(SESSION_EXPIRED_NOTICE)).toHaveCount(0);
    // O usuário permanece na rota, e o que ele digitou continua na tela para ele
    // reenviar quando o backend voltar ao contrato.
    await expect(page).toHaveURL(/\/rooms$/);
    await expect.soft(page.getByLabel("Nome *")).toHaveValue("Sala 2");
    await expect.soft(page.getByText("Sala criada com sucesso.")).toHaveCount(0);
    // Sem sessão nova, repetir a requisição só gastaria outro 401.
    expect.soft(attempts).toHaveLength(1);
    expect.soft(refreshCalls).toEqual([`${baseURL}/api/auth/refresh-token`]);
    // A sessão continua inteira: quando o backend voltar ao contrato, a próxima
    // renovação funciona sem passar pelo login.
    expect(await cookieJar(context)).toMatchObject({
      [ACCESS_COOKIE]: accessTokenFor("admin"),
      [REFRESH_COOKIE]: refresh,
    });
  });

  test("sessão sem refresh token chega ao formulário de login, e não ao dashboard", async ({
    page,
    context,
    baseURL,
  }) => {
    // Só o access token no jar — o refresh já expirou pelo Max-Age. O 401 dispara a
    // renovação, que não tem com o que renovar.
    const refreshCalls = trackRefreshCalls(page);
    await seedCookies(context, { access: accessTokenFor("admin") });

    const attempts: string[] = [];
    await mockProxy(page, {
      "GET api/v1/rooms": { body: roomsList },
      "POST api/v1/rooms": async (route) => {
        attempts.push(route.request().method());
        await route.fulfill({
          status: 401,
          contentType: "application/json",
          body: JSON.stringify(apiError("UNAUTHENTICATED", "Não autenticado.")),
        });
      },
    });

    await page.goto("/rooms");
    await page.getByRole("button", { name: "Nova sala" }).click();
    await page.getByLabel("Nome *").fill("Sala 2");
    await page.getByLabel("Capacidade *").fill("3");
    await page.getByRole("button", { name: "Criar sala" }).click();

    await expect(page).toHaveURL(`${baseURL}/login`);
    // O formulário é o desfecho que importa: com o access token morto sobrando no
    // jar, o middleware devolveria este /login para o dashboard e o usuário ficaria
    // preso numa área que ele não consegue mais usar.
    await expect(page.getByRole("button", { name: "Entrar" })).toBeVisible();
    await expect.soft(page.getByLabel(/e-mail/i)).toBeVisible();
    // Nem a moldura da área privada: cair no dashboard seria o desfecho errado.
    await expect.soft(page.getByRole("complementary")).toHaveCount(0);
    expect.soft(attempts).toHaveLength(1);
    expect.soft(refreshCalls).toEqual([`${baseURL}/api/auth/refresh-token`]);

    const jar = await cookieJar(context);
    expect.soft(jar).not.toHaveProperty(ACCESS_COOKIE);
    expect(jar).not.toHaveProperty(REFRESH_COOKIE);
  });

  test("sessão recusada pelo backend leva ao login", async ({ page, context, baseURL }) => {
    const refreshCalls = trackRefreshCalls(page);
    await seedCookies(context, {
      access: accessTokenFor("admin"),
      refresh: REVOKED_REFRESH_TOKEN,
    });

    await mockProxy(page, {
      "GET api/v1/rooms": { body: roomsList },
      "POST api/v1/rooms": {
        status: 401,
        body: apiError("UNAUTHENTICATED", "Não autenticado."),
      },
    });

    await page.goto("/rooms");
    await page.getByRole("button", { name: "Nova sala" }).click();
    await page.getByLabel("Nome *").fill("Sala 2");
    await page.getByLabel("Capacidade *").fill("3");
    await page.getByRole("button", { name: "Criar sala" }).click();

    await expect(page).toHaveURL(/\/login$/);
    expect.soft(refreshCalls).toEqual([`${baseURL}/api/auth/refresh-token`]);
    const jar = await cookieJar(context);
    expect.soft(jar).not.toHaveProperty(ACCESS_COOKIE);
    expect(jar).not.toHaveProperty(REFRESH_COOKIE);
  });
});

test.describe("encerramento de sessão diante do par retido", () => {
  test("sair da conta invalida a retenção e a reapresentação do refresh token volta a custar o backend", async ({
    page,
    context,
    request,
  }) => {
    const refresh = taggedRefreshToken("admin", `logout-${test.info().testId}`);
    await seedCookies(context, { access: accessTokenFor("admin"), refresh });
    await page.goto("/dashboard");
    await expect(page.getByRole("complementary").getByRole("button", { name: "Sair" })).toBeVisible();

    const startedAt = Date.now();
    const renewal = await refreshToken(context);

    expect.soft(renewal.status(), "renovação").toBe(200);
    expect.soft(await refreshCallsWith(request, refresh), "renovação").toBe(1);

    const retained = await refreshToken(context);

    expect.soft(retained.status(), "dentro da janela").toBe(200);
    expect.soft(await refreshCallsWith(request, refresh), "dentro da janela").toBe(1);

    await page.getByRole("complementary").getByRole("button", { name: "Sair" }).click();
    await expect(page).toHaveURL(/\/login$/);
    expect.soft(await cookieJar(context)).not.toHaveProperty(REFRESH_COOKIE);

    await seedCookies(context, { access: "stale-access-token", refresh });
    const presentedAt = Date.now();
    const afterSignOut = await refreshToken(context);

    expect.soft(presentedAt - startedAt, "janela de retenção ainda aberta").toBeLessThan(
      RETENTION_MS,
    );
    expect.soft(afterSignOut.status(), "depois de sair").toBe(200);
    expect(await refreshCallsWith(request, refresh), "depois de sair").toBe(2);
  });
});
