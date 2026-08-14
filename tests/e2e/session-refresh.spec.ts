import {
  expect,
  test,
  type APIResponse,
  type BrowserContext,
  type Page,
} from "@playwright/test";
import { apiError, mockProxy } from "./fixtures/proxy-mock";
import {
  REVOKED_REFRESH_TOKEN,
  ROOMS,
  accessTokenFor,
  refreshTokenFor,
  refreshTokenWithShape,
  refreshTokenWithStatus,
  type RefreshShape,
} from "./stub/fixtures";

/*
 * Renovação de sessão — contrato coberto aqui. O corte é por quem falhou: sessão que não volta
 * apaga os cookies, backend fora do ar preserva.
 *
 * POST /api/auth/refresh-token
 *  - sem cookie `refresh_token`   -> 401 { error: "Sem refresh token." }, cookies intactos;
 *  - refresh recusado pelo backend (4xx que não seja 408/429) -> 401 { error: "Sessão expirada." },
 *                                    os DOIS cookies apagados;
 *  - backend indisponível (falha de rede, 5xx, 408 ou 429) -> 503 { error: "Serviço indisponível." },
 *                                    os DOIS cookies INTACTOS;
 *  - 2xx sem os dois tokens       -> 502 { error: "Resposta de autenticação inválida." }, cookies intactos;
 *  - sucesso                      -> 200 { ok: true } e nada mais no corpo: os tokens só existem como
 *                                    cookie httpOnly, regravados com as opções de `shared/lib/session.ts`.
 *
 * Middleware: rota privada sem access token mas com refresh válido renova a sessão de forma
 * transparente; refresh recusado ou resposta inválida caem em /login com os cookies limpos, e
 * backend indisponível cai em /login preservando os dois cookies.
 *
 * Cliente `api()`: 503 não manda o usuário para o login e não repete a requisição original —
 * só sessão expirada redireciona.
 *
 * O payload de refresh é aceito tanto no envelope `{ data: { … } }` quanto com os tokens na raiz;
 * qualquer 2xx sem os DOIS tokens é resposta inválida.
 */

const ACCESS_COOKIE = "access_token";
const REFRESH_COOKIE = "refresh_token";
const SEVEN_DAYS_IN_SECONDS = 7 * 24 * 60 * 60;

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
  test("sem cookie de refresh recusa a renovação e não mexe em cookie nenhum", async ({
    context,
  }) => {
    await seedCookies(context, { access: accessTokenFor("admin") });

    const response = await refreshToken(context);

    expect.soft(response.status()).toBe(401);
    expect.soft(await response.json()).toEqual({ error: "Sem refresh token." });
    // Não é sessão expirada: nada foi limpo, o access token segue no navegador.
    expect.soft(setCookieHeaders(response)).toHaveLength(0);
    expect(await cookieJar(context)).toMatchObject({
      [ACCESS_COOKIE]: accessTokenFor("admin"),
    });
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

  test("corpo de resposta ilegível não vira erro interno nem renova a sessão", async ({
    context,
  }) => {
    await seedCookies(context, {
      access: accessTokenFor("admin"),
      refresh: refreshTokenWithShape("unreadable-body"),
    });

    const response = await refreshToken(context);

    // Ler o payload lança no servidor: o contrato admite tratar como sessão
    // encerrada (401) ou como resposta inválida (502) — nunca como exceção 500.
    expect.soft([401, 502], `status ${response.status()}`).toContain(response.status());
    const jar = await cookieJar(context);
    // O que não pode acontecer em nenhuma das duas leituras: sair daqui com uma
    // sessão renovada.
    expect(jar[ACCESS_COOKIE] ?? accessTokenFor("admin")).toBe(accessTokenFor("admin"));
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

  test("backend indisponível leva ao login sem descartar o refresh token", async ({
    page,
    context,
  }) => {
    const refresh = refreshTokenWithStatus(503);
    await seedCookies(context, { refresh });

    await page.goto("/dashboard");

    await expect(page).toHaveURL(/\/login$/);
    const jar = await cookieJar(context);
    // Sem access token o usuário para no login, mas a sessão não foi descartada:
    // quando o backend voltar, a próxima navegação renova sozinha.
    expect.soft(jar).not.toHaveProperty(ACCESS_COOKIE);
    expect(jar[REFRESH_COOKIE]).toBe(refresh);
  });

  test("resposta de refresh inválida leva ao login com os cookies limpos", async ({
    page,
    context,
  }) => {
    await seedCookies(context, { refresh: refreshTokenWithShape("only-access") });

    await page.goto("/dashboard");

    await expect(page).toHaveURL(/\/login$/);
    const jar = await cookieJar(context);
    expect.soft(jar).not.toHaveProperty(ACCESS_COOKIE);
    expect(jar).not.toHaveProperty(REFRESH_COOKIE);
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
    await page.getByRole("button", { name: "Nova Sala" }).click();
    await page.getByLabel("Nome *").fill("Sala 2");
    await page.getByLabel("Capacidade *").fill("3");
    await page.getByRole("button", { name: "Criar Sala" }).click();

    // O usuário é avisado da indisponibilidade em vez de ser jogado no login.
    await expect(page.getByText(/indisponível/i)).toBeVisible();
    await expect(page).toHaveURL(/\/rooms$/);
    await expect(page.getByText("Sala criada com sucesso.")).toHaveCount(0);
    // Repetir a requisição com a mesma sessão só gastaria outro 401.
    expect.soft(attempts).toHaveLength(1);
    expect.soft(refreshCalls).toEqual([`${baseURL}/api/auth/refresh-token`]);
    expect((await cookieJar(context))[REFRESH_COOKIE]).toBe(refresh);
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
    await page.getByRole("button", { name: "Nova Sala" }).click();
    await page.getByLabel("Nome *").fill("Sala 2");
    await page.getByLabel("Capacidade *").fill("3");
    await page.getByRole("button", { name: "Criar Sala" }).click();

    await expect(page).toHaveURL(/\/login$/);
    expect.soft(refreshCalls).toEqual([`${baseURL}/api/auth/refresh-token`]);
    const jar = await cookieJar(context);
    expect.soft(jar).not.toHaveProperty(ACCESS_COOKIE);
    expect(jar).not.toHaveProperty(REFRESH_COOKIE);
  });
});
