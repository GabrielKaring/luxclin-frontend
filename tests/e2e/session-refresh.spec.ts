import { expect, test, type APIResponse, type BrowserContext } from "@playwright/test";
import {
  REVOKED_REFRESH_TOKEN,
  accessTokenFor,
  refreshTokenFor,
  refreshTokenWithShape,
  type RefreshShape,
} from "./stub/fixtures";

/*
 * Renovação de sessão — contrato coberto aqui:
 *
 * POST /api/auth/refresh-token
 *  - sem cookie `refresh_token`   -> 401 { error: "Sem refresh token." }, cookies intactos;
 *  - refresh recusado / backend fora do ar -> 401 { error: "Sessão expirada." }, os DOIS cookies apagados;
 *  - 2xx sem os dois tokens       -> 502 { error: "Resposta de autenticação inválida." }, cookies intactos;
 *  - sucesso                      -> 200 { ok: true, data: { access_token, refresh_token } } e os dois
 *                                    cookies regravados com as opções de `shared/lib/session.ts`.
 *
 * Middleware: rota privada sem access token mas com refresh válido renova a sessão de forma
 * transparente; refresh recusado ou resposta inválida caem em /login com os cookies limpos.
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

  test("sucesso devolve os tokens e regrava os dois cookies com as opções de sessão", async ({
    context,
  }) => {
    await seedCookies(context, {
      access: "stale-access-token",
      refresh: refreshTokenFor("professional"),
    });

    const response = await refreshToken(context);

    expect.soft(response.status()).toBe(200);
    expect.soft(await response.json()).toEqual({
      ok: true,
      data: {
        access_token: accessTokenFor("professional"),
        refresh_token: refreshTokenFor("professional"),
      },
    });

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
      await seedCookies(context, { refresh: refreshTokenWithShape(shape) });

      const response = await refreshToken(context);

      expect.soft(response.status(), shape).toBe(200);
      expect.soft(await response.json(), shape).toEqual({
        ok: true,
        data: {
          access_token: accessTokenFor("admin"),
          refresh_token: refreshTokenFor("admin"),
        },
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
