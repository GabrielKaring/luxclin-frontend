import {
  expect,
  test,
  type APIRequestContext,
  type BrowserContext,
  type Page,
} from "@playwright/test";
import { accessTokenFor, refreshTokenFor, taggedRefreshToken } from "./stub/fixtures";

const ACCESS_COOKIE = "access_token";
const REFRESH_COOKIE = "refresh_token";
const RETRY_COOKIE = "session_retry";
const STUB_URL = `http://localhost:${process.env.STUB_PORT ?? 8788}`;

const TITLE = "Não foi possível retomar seu acesso agora";
const SESSION_KEPT = /não foi encerrada/i;

function pageUrl(next?: string): string {
  const query = next === undefined ? "" : `?${new URLSearchParams({ next })}`;
  return `/session-unavailable${query}`;
}

const title = (page: Page) => page.getByRole("heading", { name: TITLE, exact: true });
const retryLink = (page: Page) =>
  page.getByRole("link", { name: "Tentar novamente", exact: true });
const signOutButton = (page: Page) => page.getByRole("button", { name: "Sair", exact: true });

async function seedCookies(
  context: BrowserContext,
  { access, refresh, retry }: { access?: string; refresh?: string; retry?: string },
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

/**
 * Quantas renovações o backend recebeu com este refresh token. O registro do stub é
 * cumulativo e compartilhado pelos workers, então só o token carimbado torna a
 * contagem atribuível a um caso.
 */
async function refreshCallsWith(request: APIRequestContext, token: string): Promise<number> {
  const response = await request.get(`${STUB_URL}/__e2e/refresh-calls`);
  const { tokens } = (await response.json()) as { tokens: string[] };
  return tokens.filter((value) => value === token).length;
}

/** Caminhos das navegações de documento, na ordem em que saíram do browser. */
function documentPaths(page: Page): () => string[] {
  const paths: string[] = [];
  page.on("request", (request) => {
    if (request.resourceType() === "document") paths.push(new URL(request.url()).pathname);
  });
  return () => paths;
}

test.describe("tela de renovação indisponível", () => {
  test("com só o refresh token no jar a tela abre, nada é renovado antes do clique e a nova tentativa entrega o destino pedido", async ({
    page,
    context,
    request,
    baseURL,
  }) => {
    // Este é o estado real de quem chega aqui: o access token já saiu e o refresh
    // token ficou, porque a sessão não foi encerrada.
    const refresh = taggedRefreshToken("admin", `retry-${test.info().testId}`);
    await seedCookies(context, { refresh });
    const visited = documentPaths(page);

    await page.goto(pageUrl("/financial?period=2026-08"));

    await expect(title(page)).toBeVisible();
    await expect.soft(page.getByText(SESSION_KEPT)).toBeVisible();
    // Quem cai aqui não foi deslogado: nem a tela de login, nem a rota dela.
    await expect(page).toHaveURL(`${baseURL}${pageUrl("/financial?period=2026-08")}`);
    await expect.soft(page.getByRole("button", { name: "Entrar", exact: true })).toHaveCount(0);
    await expect
      .soft(retryLink(page), "destino da nova tentativa")
      .toHaveAttribute("href", "/financial?period=2026-08");
    await expect.soft(signOutButton(page)).toBeVisible();

    // O que o prefetch desligado protege: renovar a sessão é decisão da pessoa. Se
    // o destino fosse buscado só por a tela ter aberto, o middleware rotacionaria a
    // sessão sem clique nenhum — e um insucesso aí gastaria a tentativa dela.
    expect.soft(visited(), "navegações antes do clique").toEqual(["/session-unavailable"]);
    expect.soft(await refreshCallsWith(request, refresh), "renovações antes do clique").toBe(0);

    await retryLink(page).click();

    // O destino pedido sobrevive à tentativa, com a query: cair no dashboard já
    // seria perder o lugar onde a pessoa estava trabalhando.
    await expect(page).toHaveURL(`${baseURL}/financial?period=2026-08`);
    await expect(page.getByRole("heading", { name: "Comissões" })).toBeVisible();
    await expect.soft(title(page)).toHaveCount(0);
    // A tela abriu com o perfil de verdade, e não com um papel vazio.
    await expect.soft(page.getByRole("complementary").getByText("Admin E2E")).toBeVisible();

    expect.soft(await refreshCallsWith(request, refresh), "renovações após o clique").toBe(1);

    const jar = await cookieJar(context);
    expect.soft(jar[ACCESS_COOKIE]).toBe(accessTokenFor("admin"));
    expect(jar[REFRESH_COOKIE]).toBe(refresh);
  });

  test("a rota abre sem cookie nenhum e também com a sessão inteira, sem desviar para o login nem para o dashboard", async ({
    page,
    context,
    baseURL,
  }) => {
    // O middleware decide por cookie, e aqui as duas pontas do espectro têm de
    // terminar na mesma tela: sem sessão, ela não pode ser gateada como rota
    // privada; com sessão, não pode ser desviada como rota de autenticação.
    await page.goto(pageUrl("/appointments"));

    await expect(title(page)).toBeVisible();
    await expect(page).toHaveURL(`${baseURL}${pageUrl("/appointments")}`);
    await expect.soft(page.getByText(SESSION_KEPT)).toBeVisible();
    await expect.soft(retryLink(page)).toHaveAttribute("href", "/appointments");
    await expect.soft(signOutButton(page)).toBeVisible();

    await seedCookies(context, {
      access: accessTokenFor("admin"),
      refresh: refreshTokenFor("admin"),
    });
    await page.goto(pageUrl("/appointments"));

    await expect(title(page)).toBeVisible();
    await expect(page).toHaveURL(`${baseURL}${pageUrl("/appointments")}`);
    await expect.soft(retryLink(page)).toHaveAttribute("href", "/appointments");

    // Abrir a tela não é evento de sessão: a que estava no jar continua inteira.
    const jar = await cookieJar(context);
    expect.soft(jar[ACCESS_COOKIE]).toBe(accessTokenFor("admin"));
    expect(jar[REFRESH_COOKIE]).toBe(refreshTokenFor("admin"));
  });

  test("o Sair encerra a sessão de verdade e termina no login sem deixar cookie de sessão", async ({
    page,
    context,
    baseURL,
  }) => {
    // O marcador de renovação entra no jar porque é o que sobra de uma passada que
    // não conseguiu renovar: deixá-lo para trás frearia a primeira renovação da
    // sessão seguinte.
    await seedCookies(context, {
      access: accessTokenFor("admin"),
      refresh: refreshTokenFor("admin"),
      retry: "1",
    });

    await page.goto(pageUrl("/financial"));
    await expect(title(page)).toBeVisible();

    await signOutButton(page).click();

    await expect(page).toHaveURL(`${baseURL}/login`);
    await expect(page.getByRole("button", { name: "Entrar", exact: true })).toBeVisible();

    const jar = await cookieJar(context);
    expect.soft(jar).not.toHaveProperty(ACCESS_COOKIE);
    expect.soft(jar).not.toHaveProperty(REFRESH_COOKIE);
    expect.soft(jar).not.toHaveProperty(RETRY_COOKIE);

    // A sessão foi encerrada, e não só a tela trocada: a rota privada volta a ser
    // barrada em vez de abrir com o que sobrou no jar.
    await page.goto("/financial");
    await expect(page).toHaveURL(/\/login/);
    await expect.soft(page.getByRole("heading", { name: "Comissões" })).toHaveCount(0);
  });
});

test.describe("destino da nova tentativa", () => {
  const destinations: { next?: string; expected: string; why: string }[] = [
    { next: "/appointments", expected: "/appointments", why: "rota privada conhecida" },
    { next: "/patients/123", expected: "/patients/123", why: "sub-rota privada" },
    {
      next: "/financial?period=2026-08",
      expected: "/financial?period=2026-08",
      why: "a query do destino sobrevive",
    },
    { next: "//evil.com", expected: "/dashboard", why: "duas barras viram host, não rota" },
    { next: "/\\evil.com", expected: "/dashboard", why: "barra invertida também é host" },
    { next: "https://evil.com", expected: "/dashboard", why: "URL absoluta" },
    { next: "/naoexiste", expected: "/dashboard", why: "rota fora do allowlist" },
    { next: "/login", expected: "/dashboard", why: "rota que não é privada" },
    { next: "/#/dashboard", expected: "/dashboard", why: "rota privada só no fragmento" },
    { next: "", expected: "/dashboard", why: "next vazio" },
    { next: undefined, expected: "/dashboard", why: "next ausente" },
  ];

  test("só rota privada conhecida vira destino; o resto cai no dashboard e não tira a pessoa do app", async ({
    page,
    context,
    baseURL,
  }) => {
    await seedCookies(context, {
      access: accessTokenFor("admin"),
      refresh: refreshTokenFor("admin"),
    });

    for (const { next, expected, why } of destinations) {
      await page.goto(pageUrl(next));

      await expect(title(page), `next=${next} (${why})`).toBeVisible();
      await expect
        .soft(retryLink(page), `next=${next} (${why})`)
        .toHaveAttribute("href", expected);
    }

    // O destino forjado não é só reescrito no atributo: seguir o link termina dentro
    // do app, e não no host que o `next` tentou colar.
    await page.goto(pageUrl("//evil.com"));
    await retryLink(page).click();

    await expect(page).toHaveURL(`${baseURL}/dashboard`);
    await expect(page.getByRole("heading", { name: /, Admin$/, level: 1 })).toBeVisible();
  });
});
