import {
  expect,
  test,
  type APIRequestContext,
  type APIResponse,
  type BrowserContext,
} from "@playwright/test";
import {
  REVOKED_REFRESH_TOKEN,
  accessTokenFor,
  refreshTokenFor,
  refreshTokenWithShape,
  refreshTokenWithStatus,
  taggedRefreshToken,
} from "./stub/fixtures";

/*
 * GET /api/auth/session-expired — a saída que um layout server component tem para
 * renovar ou encerrar a sessão, já que ele não pode escrever cookie.
 *
 * O contrato é avaliado nesta ordem, e o que distingue cada desfecho é QUAL cookie
 * sobrevive:
 *  - sem `refresh_token`            -> 307 /login, sessão encerrada (nada sobra);
 *  - com o marcador `session_retry` -> 307 /login SEM tentar renovar, sessão
 *                                      preservada: o refresh token continua no jar;
 *  - renovação aceita               -> 307 para o destino validado, os dois cookies
 *                                      regravados e o marcador gravado por 15s;
 *  - backend indisponível           -> 307 /login, sessão preservada;
 *  - renovação recusada ou resposta
 *    inválida                       -> 307 /login, sessão encerrada.
 *
 * O marcador é o freio do ciclo: com ele no jar a passada seguinte não renova, então
 * duas passadas terminam no login em vez de rotacionar a sessão indefinidamente.
 *
 * O destino vem de `?next=` e só vale se for rota privada conhecida; qualquer outra
 * coisa — inclusive URL absoluta ou pathname com duas barras — cai em /dashboard e
 * nunca sai da origem do app.
 */

const ACCESS_COOKIE = "access_token";
const REFRESH_COOKIE = "refresh_token";
const RETRY_COOKIE = "session_retry";
const STUB_URL = `http://localhost:${process.env.STUB_PORT ?? 8788}`;

type SeededCookies = { access?: string; refresh?: string; retry?: string };

async function seedCookies(
  context: BrowserContext,
  { access, refresh, retry }: SeededCookies,
): Promise<void> {
  const base = { domain: "localhost", path: "/", httpOnly: false as const };
  await context.addCookies([
    ...(access ? [{ name: ACCESS_COOKIE, value: access, ...base }] : []),
    ...(refresh ? [{ name: REFRESH_COOKIE, value: refresh, ...base }] : []),
    ...(retry ? [{ name: RETRY_COOKIE, value: retry, ...base }] : []),
  ]);
}

async function cookieJar(context: BrowserContext): Promise<Record<string, string>> {
  const cookies = await context.cookies();
  return Object.fromEntries(cookies.map((cookie) => [cookie.name, cookie.value]));
}

function setCookieFor(response: APIResponse, name: string): string | undefined {
  return response
    .headersArray()
    .filter((header) => header.name.toLowerCase() === "set-cookie")
    .find((header) => header.value.startsWith(`${name}=`))?.value;
}

function sessionExpiredPath(next?: string): string {
  const query = next === undefined ? "" : `?${new URLSearchParams({ next })}`;
  return `/api/auth/session-expired${query}`;
}

/** A passada do layout: 307 sem seguir o redirect, para ler destino e cookies. */
function passThrough(context: BrowserContext, next?: string): Promise<APIResponse> {
  return context.request.get(sessionExpiredPath(next), { maxRedirects: 0 });
}

/**
 * Quantas renovações o backend recebeu com este token. O registro do stub é
 * cumulativo e compartilhado pelos workers, então o token carimbado é o que torna
 * a contagem atribuível a um caso só.
 */
async function refreshCallsWith(request: APIRequestContext, token: string): Promise<number> {
  const response = await request.get(`${STUB_URL}/__e2e/refresh-calls`);
  const { tokens } = (await response.json()) as { tokens: string[] };
  return tokens.filter((value) => value === token).length;
}

test.describe("GET /api/auth/session-expired", () => {
  test("sem refresh token a sessão é encerrada e não sobra cookie nenhum", async ({
    context,
    baseURL,
  }) => {
    // Marcador residual de uma passada anterior não muda o desfecho: sem refresh
    // token não há o que renovar nem sessão a preservar.
    await seedCookies(context, { access: accessTokenFor("admin"), retry: "1" });

    const response = await passThrough(context, "/financial");

    expect.soft(response.status()).toBe(307);
    // Sessão encerrada ignora o destino pedido.
    expect.soft(response.headers()["location"]).toBe(`${baseURL}/login`);

    const jar = await cookieJar(context);
    expect.soft(jar).not.toHaveProperty(ACCESS_COOKIE);
    expect.soft(jar).not.toHaveProperty(REFRESH_COOKIE);
    expect(jar).not.toHaveProperty(RETRY_COOKIE);
  });

  test("marcador no jar freia a renovação sem chamar o backend e preserva a sessão", async ({
    context,
    request,
    baseURL,
  }) => {
    const refresh = taggedRefreshToken("admin", `brake-${test.info().testId}`);
    await seedCookies(context, { access: accessTokenFor("admin"), refresh, retry: "1" });

    const response = await passThrough(context, "/patients");

    expect.soft(response.status()).toBe(307);
    expect.soft(response.headers()["location"]).toBe(`${baseURL}/login`);
    // O freio é anterior à renovação: o backend não foi consultado nesta passada.
    expect.soft(await refreshCallsWith(request, refresh)).toBe(0);

    const jar = await cookieJar(context);
    // O access token morto tem de sair, senão o middleware devolve o login para
    // dentro da área privada; o refresh token fica, porque outra aba pode ter
    // acabado de renovar e derrubá-lo mataria aquela sessão também.
    expect.soft(jar).not.toHaveProperty(ACCESS_COOKIE);
    expect(jar[REFRESH_COOKIE]).toBe(refresh);
  });

  test("renovação aceita devolve o destino, regrava a sessão e marca a passada por 15s", async ({
    context,
    request,
    baseURL,
  }) => {
    const refresh = taggedRefreshToken("professional", `renew-${test.info().testId}`);
    await seedCookies(context, { access: "stale-access-token", refresh });

    const response = await passThrough(context, "/financial");

    expect.soft(response.status()).toBe(307);
    expect.soft(response.headers()["location"]).toBe(`${baseURL}/financial`);
    // Sem marcador no jar, renovar é o caminho normal.
    expect.soft(await refreshCallsWith(request, refresh)).toBe(1);

    const marker = setCookieFor(response, RETRY_COOKIE);
    expect.soft(marker, `Set-Cookie de ${RETRY_COOKIE}`).toBeDefined();
    expect.soft(marker).toMatch(/HttpOnly/i);
    expect.soft(marker).toMatch(/Max-Age=15\b/i);
    expect.soft(marker).toMatch(/Path=\//i);
    expect.soft(marker).toMatch(/SameSite=lax/i);
    expect.soft(setCookieFor(response, ACCESS_COOKIE)).toMatch(/HttpOnly/i);
    expect.soft(setCookieFor(response, REFRESH_COOKIE)).toMatch(/HttpOnly/i);

    const jar = await cookieJar(context);
    // A sessão renovada substituiu o access token velho, e o marcador ficou de pé
    // para frear a passada seguinte.
    expect.soft(jar[ACCESS_COOKIE]).toBe(accessTokenFor("professional"));
    expect.soft(jar[REFRESH_COOKIE]).toBe(refresh);
    expect(jar[RETRY_COOKIE]).toBe("1");
  });

  test("backend indisponível manda para o login sem descartar o refresh token", async ({
    context,
    baseURL,
  }) => {
    // 5xx é o caso óbvio; 408 e 429 são transitórios, e a conexão derrubada é o
    // backend fora do ar visto de dentro do fetch. Todos preservam a sessão.
    const transient = [
      refreshTokenWithStatus(500),
      refreshTokenWithStatus(502),
      refreshTokenWithStatus(503),
      refreshTokenWithStatus(408),
      refreshTokenWithStatus(429),
      refreshTokenWithShape("aborted-connection"),
    ];

    for (const refresh of transient) {
      await context.clearCookies();
      await seedCookies(context, { access: accessTokenFor("admin"), refresh });

      const response = await passThrough(context, "/appointments");

      expect.soft(response.status(), refresh).toBe(307);
      // O destino pedido não sobrevive: sem access token o usuário para no login.
      expect.soft(response.headers()["location"], refresh).toBe(`${baseURL}/login`);

      const jar = await cookieJar(context);
      expect.soft(jar, refresh).not.toHaveProperty(ACCESS_COOKIE);
      // Quando o backend voltar, a próxima passada ainda tem com o que renovar.
      expect.soft(jar[REFRESH_COOKIE], refresh).toBe(refresh);
    }
  });

  test("renovação recusada ou resposta inválida encerra a sessão", async ({
    context,
    baseURL,
  }) => {
    const unrenewable = [
      REVOKED_REFRESH_TOKEN,
      refreshTokenWithStatus(400),
      refreshTokenWithStatus(403),
      refreshTokenWithStatus(422),
      refreshTokenWithShape("only-access"),
      refreshTokenWithShape("only-refresh"),
      refreshTokenWithShape("data-array"),
      refreshTokenWithShape("unreadable-body"),
    ];

    for (const refresh of unrenewable) {
      await context.clearCookies();
      await seedCookies(context, { access: accessTokenFor("admin"), refresh });

      const response = await passThrough(context, "/settings");

      expect.soft(response.status(), refresh).toBe(307);
      expect.soft(response.headers()["location"], refresh).toBe(`${baseURL}/login`);

      const jar = await cookieJar(context);
      expect.soft(jar, refresh).not.toHaveProperty(ACCESS_COOKIE);
      expect.soft(jar, refresh).not.toHaveProperty(REFRESH_COOKIE);
      expect.soft(jar, refresh).not.toHaveProperty(RETRY_COOKIE);
    }
  });

  test("duas passadas seguidas terminam no login em vez de rotacionar a sessão em ciclo", async ({
    context,
    request,
    baseURL,
  }) => {
    const refresh = taggedRefreshToken("admin", `cycle-${test.info().testId}`);
    await seedCookies(context, { access: accessTokenFor("admin"), refresh });

    // Primeira passada: renova e volta para a rota privada.
    const first = await passThrough(context, "/dashboard");
    expect.soft(first.headers()["location"]).toBe(`${baseURL}/dashboard`);
    expect.soft(await refreshCallsWith(request, refresh)).toBe(1);

    // Segunda passada com a mesma sessão — é o que aconteceria se o backend
    // seguisse recusando o perfil depois da renovação.
    const second = await passThrough(context, "/dashboard");

    expect.soft(second.status()).toBe(307);
    expect.soft(second.headers()["location"]).toBe(`${baseURL}/login`);
    // O freio fechou o ciclo: uma renovação nas duas passadas, não uma por passada.
    expect.soft(await refreshCallsWith(request, refresh)).toBe(1);

    const jar = await cookieJar(context);
    expect.soft(jar).not.toHaveProperty(ACCESS_COOKIE);
    expect(jar[REFRESH_COOKIE]).toBe(refresh);
  });
});

test.describe("destino do redirect de sessão renovada", () => {
  const destinations: { next?: string; expected: string; why: string }[] = [
    { next: "/financial", expected: "/financial", why: "rota privada conhecida" },
    {
      next: "/financial?period=2026-08",
      expected: "/financial?period=2026-08",
      why: "a query do destino sobrevive",
    },
    { next: "/patients/123", expected: "/patients/123", why: "sub-rota privada" },
    { next: "//evil.com", expected: "/dashboard", why: "duas barras viram host, não rota" },
    { next: "/\\evil.com", expected: "/dashboard", why: "barra invertida também é host" },
    { next: "https://evil.com", expected: "/dashboard", why: "URL absoluta" },
    { next: "/naoexiste", expected: "/dashboard", why: "rota fora do allowlist" },
    { next: "/#/dashboard", expected: "/dashboard", why: "rota privada só no fragmento" },
    { next: "", expected: "/dashboard", why: "next vazio" },
    { next: undefined, expected: "/dashboard", why: "next ausente" },
  ];

  test("só rota privada conhecida vira destino; o resto cai no dashboard", async ({
    context,
    baseURL,
  }) => {
    for (const { next, expected, why } of destinations) {
      // Cada iteração precisa de sessão limpa: o marcador gravado na renovação
      // anterior frearia a próxima e o destino não seria mais avaliado.
      await context.clearCookies();
      await seedCookies(context, {
        access: "stale-access-token",
        refresh: refreshTokenFor("admin"),
      });

      const response = await passThrough(context, next);
      const location = response.headers()["location"];

      expect.soft(location, `next=${next} (${why})`).toBe(`${baseURL}${expected}`);
      // Nem o valor mais criativo pode tirar o usuário da origem do app.
      expect.soft(new URL(location).origin, `next=${next} (${why})`).toBe(baseURL);
    }
  });
});
