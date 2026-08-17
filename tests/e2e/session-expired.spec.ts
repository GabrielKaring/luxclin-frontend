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

function unavailableUrl(baseURL: string | undefined, next: string): string {
  return `${baseURL}/session-unavailable?next=${encodeURIComponent(next)}`;
}

function sessionExpiredPath(next?: string): string {
  const query = next === undefined ? "" : `?${new URLSearchParams({ next })}`;
  return `/api/auth/session-expired${query}`;
}

/** A passada do layout: 307 sem seguir o redirect, para ler destino e cookies. */
function passThrough(
  context: BrowserContext,
  next?: string,
  fetchSite?: string,
): Promise<APIResponse> {
  return context.request.get(sessionExpiredPath(next), {
    maxRedirects: 0,
    headers: fetchSite ? { "Sec-Fetch-Site": fetchSite } : {},
  });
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
    expect.soft(jar[REFRESH_COOKIE]).toBe(refresh);
    // O freio sobrevive à passada que ele freou: apagá-lo devolveria à navegação
    // seguinte o direito de renovar, e a cadeia voltaria a custar duas rotações.
    expect(jar[RETRY_COOKIE]).toBe("1");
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

  test("backend indisponível guarda o destino no aviso de acesso não renovado, sem descartar o refresh token", async ({
    context,
    baseURL,
  }) => {
    // 5xx é o caso óbvio; 408 e 429 são transitórios, e a conexão derrubada é o
    // backend fora do ar visto de dentro do fetch. Em nenhum deles o backend disse
    // que a sessão acabou, então nenhum deles termina na tela de senha.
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
      // O destino pedido sobrevive na tela do aviso, para a nova tentativa devolver
      // a pessoa onde ela estava.
      expect
        .soft(response.headers()["location"], refresh)
        .toBe(unavailableUrl(baseURL, "/appointments"));

      // Preservar a sessão inclui preservar o freio: a resposta não pode mexer no
      // marcador — nem plantar, nem apagar um que já estivesse no jar.
      expect.soft(setCookieFor(response, RETRY_COOKIE), refresh).toBeUndefined();

      const jar = await cookieJar(context);
      expect.soft(jar, refresh).not.toHaveProperty(ACCESS_COOKIE);
      // Quando o backend voltar, a próxima passada ainda tem com o que renovar.
      expect.soft(jar[REFRESH_COOKIE], refresh).toBe(refresh);
    }
  });

  test("resposta de renovação sem os tokens também guarda o destino no aviso, sem descartar o refresh token", async ({
    context,
    baseURL,
  }) => {
    // 2xx sem os dois tokens é contrato quebrado do backend, não sessão revogada:
    // ele não disse que a sessão acabou, respondeu o que não dá para usar.
    const malformed = [
      refreshTokenWithShape("only-access"),
      refreshTokenWithShape("only-refresh"),
      refreshTokenWithShape("data-array"),
      refreshTokenWithShape("unreadable-body"),
    ];

    for (const refresh of malformed) {
      await context.clearCookies();
      await seedCookies(context, { access: accessTokenFor("admin"), refresh });

      const response = await passThrough(context, "/settings");

      expect.soft(response.status(), refresh).toBe(307);
      expect
        .soft(response.headers()["location"], refresh)
        .toBe(unavailableUrl(baseURL, "/settings"));
      // Preservar a sessão inclui preservar o freio: nem plantar, nem apagar.
      expect.soft(setCookieFor(response, RETRY_COOKIE), refresh).toBeUndefined();

      const jar = await cookieJar(context);
      expect.soft(jar, refresh).not.toHaveProperty(ACCESS_COOKIE);
      // Quando o backend voltar ao contrato, a próxima passada renova sozinha.
      expect.soft(jar[REFRESH_COOKIE], refresh).toBe(refresh);
    }
  });

  test("o destino levado ao aviso passa pelo mesmo filtro do destino da renovação", async ({
    context,
    baseURL,
  }) => {
    // O `next` do aviso alimenta o link "Tentar novamente". Se um valor forjado
    // atravessasse a indisponibilidade sem filtro, a tela ofereceria à pessoa um
    // botão que a tira do app — e a falha de renovação viraria o vetor.
    const destinations: { next?: string; expected: string; why: string }[] = [
      { next: "/patients/123", expected: "/patients/123", why: "sub-rota privada" },
      {
        next: "/financial?period=2026-08",
        expected: "/financial?period=2026-08",
        why: "a query do destino sobrevive",
      },
      { next: "//evil.com", expected: "/dashboard", why: "duas barras viram host" },
      { next: "https://evil.com", expected: "/dashboard", why: "URL absoluta" },
      { next: "/naoexiste", expected: "/dashboard", why: "rota fora do allowlist" },
      { next: undefined, expected: "/dashboard", why: "next ausente" },
    ];

    for (const { next, expected, why } of destinations) {
      await context.clearCookies();
      await seedCookies(context, {
        access: accessTokenFor("admin"),
        refresh: refreshTokenWithStatus(503),
      });

      const response = await passThrough(context, next);
      const location = response.headers()["location"];

      expect.soft(location, `next=${next} (${why})`).toBe(unavailableUrl(baseURL, expected));
      expect.soft(new URL(location).origin, `next=${next} (${why})`).toBe(baseURL);
    }
  });

  test("renovação recusada pelo backend encerra a sessão", async ({
    context,
    baseURL,
  }) => {
    const unrenewable = [
      REVOKED_REFRESH_TOKEN,
      refreshTokenWithStatus(400),
      refreshTokenWithStatus(403),
      refreshTokenWithStatus(422),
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
      // Encerrar leva o freio junto, senão o próximo login herdaria um marcador que
      // frearia a primeira renovação legítima da sessão nova.
      expect
        .soft(setCookieFor(response, RETRY_COOKIE), refresh)
        .toMatch(/Max-Age=0|Expires=Thu, 01 Jan 1970/i);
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

    // Terceira passada dentro da janela do marcador: ele sobreviveu à passada que
    // freou, então nem esta renova. Sem essa sobrevivência a cadeia rotacionaria a
    // sessão a cada duas passadas em vez de parar de vez.
    const third = await passThrough(context, "/dashboard");
    expect.soft(third.headers()["location"]).toBe(`${baseURL}/login`);
    expect.soft(await refreshCallsWith(request, refresh)).toBe(1);

    const jar = await cookieJar(context);
    expect.soft(jar).not.toHaveProperty(ACCESS_COOKIE);
    expect.soft(jar[REFRESH_COOKIE]).toBe(refresh);
    expect(jar[RETRY_COOKIE]).toBe("1");
  });
});

test.describe("origem da requisição", () => {
  test("vinda de outra origem não renova, não planta o freio e preserva o refresh token", async ({
    context,
    request,
    baseURL,
  }) => {
    const refresh = taggedRefreshToken("admin", `crossite-${test.info().testId}`);
    await seedCookies(context, { access: "stale-access-token", refresh });

    const response = await passThrough(context, "/financial", "cross-site");

    expect.soft(response.status()).toBe(307);
    // Nem o destino pedido: quem chega de fora para no login.
    expect.soft(response.headers()["location"]).toBe(`${baseURL}/login`);
    // A propriedade inteira do guard: o backend não foi consultado. Se esta contagem
    // não for zero, um terceiro rotaciona a sessão da vítima por link.
    expect.soft(await refreshCallsWith(request, refresh)).toBe(0);
    // E não pode plantar o freio de fora: com o marcador no jar, a próxima expiração
    // legítima do usuário deixaria de renovar e ele cairia no login.
    expect.soft(setCookieFor(response, RETRY_COOKIE)).toBeUndefined();

    const jar = await cookieJar(context);
    expect.soft(jar).not.toHaveProperty(ACCESS_COOKIE);
    expect.soft(jar).not.toHaveProperty(RETRY_COOKIE);
    // A sessão não é encerrada: a navegação seguinte, já da própria origem, renova.
    expect(jar[REFRESH_COOKIE]).toBe(refresh);
  });

  test("navegação da própria origem, digitada ou entre sites do mesmo domínio, renova", async ({
    context,
    request,
    baseURL,
  }) => {
    // Só `cross-site` é recusado. `none` é URL digitada na barra e `same-site` é
    // subdomínio do próprio app — barrar qualquer um deles seria bloqueio geral, não
    // guard, e o teste acima passaria do mesmo jeito.
    const allowed = ["same-origin", "none", "same-site"];

    for (const site of allowed) {
      const refresh = taggedRefreshToken("admin", `site-${site}-${test.info().testId}`);
      await context.clearCookies();
      await seedCookies(context, { access: "stale-access-token", refresh });

      const response = await passThrough(context, "/patients", site);

      expect.soft(response.status(), site).toBe(307);
      expect.soft(response.headers()["location"], site).toBe(`${baseURL}/patients`);
      expect.soft(await refreshCallsWith(request, refresh), site).toBe(1);

      const jar = await cookieJar(context);
      expect.soft(jar[ACCESS_COOKIE], site).toBe(accessTokenFor("admin"));
      expect.soft(jar[RETRY_COOKIE], site).toBe("1");
    }
  });

  test("de outra origem sem refresh token a sessão não é encerrada e o freio fica de pé", async ({
    context,
    baseURL,
  }) => {
    // A origem é avaliada antes de ler cookie: se fosse depois, este jar (sem refresh
    // token) cairia no encerramento e um link externo apagaria o freio de quem já
    // estava no meio de uma renovação.
    await seedCookies(context, { access: accessTokenFor("admin"), retry: "1" });

    const response = await passThrough(context, "/dashboard", "cross-site");

    expect.soft(response.status()).toBe(307);
    expect.soft(response.headers()["location"]).toBe(`${baseURL}/login`);

    const jar = await cookieJar(context);
    expect.soft(jar).not.toHaveProperty(ACCESS_COOKIE);
    expect(jar[RETRY_COOKIE]).toBe("1");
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

/*
 * O conjunto de rotas privadas é o mesmo que o middleware usa para gatear e que esta
 * rota usa para validar `?next=`. Um prefixo que saia do conjunto deixa de ser gateado
 * em silêncio — a página abre sem sessão em vez de mandar para o login.
 */
test.describe("allowlist de rotas privadas", () => {
  const PRIVATE_ROUTES = [
    "/dashboard",
    "/appointments",
    "/patients",
    "/patients/123",
    "/professionals",
    "/rooms",
    "/equipment",
    "/procedures",
    "/financial",
    "/settings",
    "/portal",
  ];

  test("toda rota privada é gateada sem sessão e o que está fora do conjunto não é", async ({
    request,
    baseURL,
  }) => {
    for (const route of PRIVATE_ROUTES) {
      const response = await request.get(route, { maxRedirects: 0 });

      expect.soft(response.status(), route).toBe(307);
      // O middleware responde com Location relativo; resolver contra a origem do app
      // mantém a asserção sensível a um redirect que saísse dela.
      expect
        .soft(new URL(response.headers()["location"], baseURL).href, route)
        .toBe(`${baseURL}/login`);
    }

    // Rota inexistente não é privada: o middleware a deixa passar e ela morre em 404,
    // em vez de virar um redirect que esconderia o erro.
    const unknown = await request.get("/naoexiste", { maxRedirects: 0 });
    expect(unknown.status()).toBe(404);
  });

  test("usuário com sessão é tirado das rotas de autenticação", async ({
    context,
    baseURL,
  }) => {
    await seedCookies(context, { access: accessTokenFor("admin") });

    for (const route of ["/login", "/register", "/set-password"]) {
      const response = await context.request.get(route, { maxRedirects: 0 });

      expect.soft(response.status(), route).toBe(307);
      expect
        .soft(new URL(response.headers()["location"], baseURL).href, route)
        .toBe(`${baseURL}/dashboard`);
    }
  });
});
