import {
  expect,
  test,
  type APIRequestContext,
  type BrowserContext,
  type Page,
} from "@playwright/test";
import {
  REVOKED_REFRESH_TOKEN,
  accessTokenFor,
  refreshTokenWithShape,
  refreshTokenWithStatus,
  taggedRefreshToken,
} from "./stub/fixtures";

const ACCESS_COOKIE = "access_token";
const REFRESH_COOKIE = "refresh_token";
const RETRY_COOKIE = "session_retry";
/** Access token que o backend não reconhece: `GET /me` responde 401 com ele. */
const STALE_ACCESS = "stale-access-token";

const UNAVAILABLE_TITLE = "Não foi possível retomar seu acesso agora";

const title = (page: Page) =>
  page.getByRole("heading", { name: UNAVAILABLE_TITLE, exact: true });
const retryLink = (page: Page) =>
  page.getByRole("link", { name: "Tentar novamente", exact: true });
const signIn = (page: Page) => page.getByRole("button", { name: "Entrar", exact: true });

async function seedCookies(
  context: BrowserContext,
  { access, refresh }: { access?: string; refresh?: string },
): Promise<void> {
  const base = { domain: "localhost", path: "/", httpOnly: false as const };
  await context.addCookies([
    ...(access ? [{ name: ACCESS_COOKIE, value: access, ...base }] : []),
    ...(refresh ? [{ name: REFRESH_COOKIE, value: refresh, ...base }] : []),
  ]);
}

async function cookieJar(context: BrowserContext): Promise<Record<string, string>> {
  const cookies = await context.cookies();
  return Object.fromEntries(cookies.map((cookie) => [cookie.name, cookie.value]));
}

/**
 * Caminhos de todas as navegações de documento, incluindo cada salto de redirect.
 * É o que distingue "terminou no lugar certo" de "passou pelo login no caminho" —
 * a URL final não conta a sequência.
 */
function documentPaths(page: Page): () => string[] {
  const paths: string[] = [];
  page.on("request", (request) => {
    if (request.resourceType() === "document") paths.push(new URL(request.url()).pathname);
  });
  return () => paths;
}

/**
 * Quantas renovações o backend recebeu com este refresh token. O registro do stub é
 * cumulativo e compartilhado pelos workers, então só o token carimbado torna a
 * contagem atribuível a um caso.
 */
async function refreshCallsWith(request: APIRequestContext, token: string): Promise<number> {
  const response = await request.get(
    `http://localhost:${process.env.STUB_PORT ?? 8788}/__e2e/refresh-calls`,
  );
  const { tokens } = (await response.json()) as { tokens: string[] };
  return tokens.filter((value) => value === token).length;
}

function unavailableUrl(baseURL: string | undefined, next: string): string {
  return `${baseURL}/session-unavailable?next=${encodeURIComponent(next)}`;
}

test.describe("renovação indisponível durante a navegação", () => {
  test("o backend fora do ar para na tela de acesso não renovado, e não na tela de senha", async ({
    page,
    context,
    baseURL,
  }) => {
    const refresh = refreshTokenWithStatus(503);
    await seedCookies(context, { refresh });
    const visited = documentPaths(page);

    await page.goto("/financial?period=2026-08");

    // Quem tem refresh token válido e só encontrou o servidor fora do ar não perdeu
    // a sessão — mandá-lo digitar a senha cobra dele um defeito de infraestrutura.
    await expect(title(page)).toBeVisible();
    await expect(page).toHaveURL(unavailableUrl(baseURL, "/financial?period=2026-08"));
    await expect.soft(signIn(page)).toHaveCount(0);
    expect.soft(visited(), "navegações até o aviso").not.toContain("/login");
    // O lugar onde a pessoa estava trabalhando sobrevive à falha, com a query.
    await expect
      .soft(retryLink(page))
      .toHaveAttribute("href", "/financial?period=2026-08");

    const jar = await cookieJar(context);
    // Sem sessão renovada não há access token a guardar; o refresh token fica, senão
    // a próxima tentativa não teria com o que renovar quando o backend voltar.
    expect.soft(jar).not.toHaveProperty(ACCESS_COOKIE);
    expect.soft(jar[REFRESH_COOKIE]).toBe(refresh);
    // O freio de renovação não é plantado aqui: ele frearia a tentativa da pessoa.
    expect(jar).not.toHaveProperty(RETRY_COOKIE);
  });

  test("o access token recusado no perfil termina no mesmo aviso, com o mesmo destino", async ({
    page,
    context,
    baseURL,
  }) => {
    // O mesmo desfecho tem de valer pelos dois caminhos que decidem sobre a sessão:
    // a navegação sem access token cai no middleware, e a que tem um access token
    // recusado cai na validação da rota privada. Divergir aqui significa que o
    // usuário vê a tela de senha ou o aviso dependendo de qual cookie sobrou.
    const refresh = refreshTokenWithStatus(503);
    await seedCookies(context, { access: STALE_ACCESS, refresh });
    const visited = documentPaths(page);

    await page.goto("/financial?period=2026-08");

    await expect(title(page)).toBeVisible();
    await expect(page).toHaveURL(unavailableUrl(baseURL, "/financial?period=2026-08"));
    await expect.soft(signIn(page)).toHaveCount(0);
    expect.soft(visited(), "navegações até o aviso").not.toContain("/login");
    await expect
      .soft(retryLink(page))
      .toHaveAttribute("href", "/financial?period=2026-08");

    const jar = await cookieJar(context);
    // O access token morto tem de sair: mantido no jar, o middleware trataria a
    // sessão como viva e devolveria a tela vazia em vez do aviso.
    expect.soft(jar).not.toHaveProperty(ACCESS_COOKIE);
    expect.soft(jar[REFRESH_COOKIE]).toBe(refresh);
    expect(jar).not.toHaveProperty(RETRY_COOKIE);
  });

  test("5xx, timeout, throttle e conexão derrubada terminam no aviso, preservando o refresh token", async ({
    context,
    baseURL,
  }) => {
    // O servidor não respondeu — nem para dizer que a sessão acabou. Nenhuma dessas
    // falhas é informação sobre o refresh token, então nenhuma justifica pedir senha.
    const unavailable = [
      refreshTokenWithStatus(500),
      refreshTokenWithStatus(502),
      refreshTokenWithStatus(503),
      refreshTokenWithStatus(408),
      refreshTokenWithStatus(429),
      refreshTokenWithShape("aborted-connection"),
    ];

    for (const refresh of unavailable) {
      await context.clearCookies();
      await seedCookies(context, { refresh });

      const response = await context.request.get("/patients", { maxRedirects: 0 });

      expect.soft(response.status(), refresh).toBe(307);
      expect
        .soft(new URL(response.headers()["location"], baseURL).href, refresh)
        .toBe(unavailableUrl(baseURL, "/patients"));

      const jar = await cookieJar(context);
      expect.soft(jar, refresh).not.toHaveProperty(ACCESS_COOKIE);
      expect.soft(jar[REFRESH_COOKIE], refresh).toBe(refresh);
    }
  });

  test("renovação que volta 2xx sem os tokens também termina no aviso", async ({
    page,
    context,
    baseURL,
  }) => {
    // 2xx sem os dois tokens é contrato quebrado do backend, não sessão revogada: o
    // servidor não disse que a sessão acabou, ele respondeu o que não dá para usar.
    // Deslogar aqui cobraria do usuário um defeito que o deploy seguinte conserta.
    const malformed = [
      refreshTokenWithShape("only-access"),
      refreshTokenWithShape("only-refresh"),
      refreshTokenWithShape("data-array"),
      refreshTokenWithShape("unreadable-body"),
    ];

    for (const refresh of malformed) {
      await context.clearCookies();
      await seedCookies(context, { refresh });

      const response = await context.request.get("/patients", { maxRedirects: 0 });

      expect.soft(response.status(), refresh).toBe(307);
      expect
        .soft(new URL(response.headers()["location"], baseURL).href, refresh)
        .toBe(unavailableUrl(baseURL, "/patients"));

      const jar = await cookieJar(context);
      expect.soft(jar, refresh).not.toHaveProperty(ACCESS_COOKIE);
      expect.soft(jar[REFRESH_COOKIE], refresh).toBe(refresh);
    }

    // O corpo ilegível é o mais distante de "sessão revogada" e o que mais parece um
    // erro: a pessoa tem de ver o aviso renderizado, com o caminho de volta, e não a
    // tela de senha nem uma tela de erro do framework.
    await context.clearCookies();
    await seedCookies(context, { refresh: refreshTokenWithShape("unreadable-body") });
    const visited = documentPaths(page);

    await page.goto("/patients");

    await expect(title(page)).toBeVisible();
    expect.soft(visited(), "navegações até o aviso").not.toContain("/login");
    await expect.soft(signIn(page)).toHaveCount(0);
    await expect(retryLink(page)).toHaveAttribute("href", "/patients");
  });

  test("a recusa do backend segue encerrando o acesso no login, sem passar pelo aviso", async ({
    page,
    context,
  }) => {
    // O contraste que dá sentido ao aviso: aqui o backend respondeu que a sessão não
    // vale mais, e continuar oferecendo "tentar novamente" seria oferecer o que não
    // existe. Vale pelos dois caminhos.
    const visited = documentPaths(page);
    await seedCookies(context, { refresh: REVOKED_REFRESH_TOKEN });

    await page.goto("/financial");

    await expect(page).toHaveURL(/\/login$/);
    await expect(signIn(page)).toBeVisible();
    expect.soft(visited(), "navegações da expulsão pelo middleware").not.toContain(
      "/session-unavailable",
    );
    let jar = await cookieJar(context);
    expect.soft(jar).not.toHaveProperty(ACCESS_COOKIE);
    expect.soft(jar).not.toHaveProperty(REFRESH_COOKIE);

    await context.clearCookies();
    await seedCookies(context, { access: STALE_ACCESS, refresh: refreshTokenWithStatus(422) });

    await page.goto("/financial");

    await expect(page).toHaveURL(/\/login$/);
    await expect(signIn(page)).toBeVisible();
    expect.soft(visited(), "navegações da expulsão pela rota privada").not.toContain(
      "/session-unavailable",
    );
    await expect.soft(title(page)).toHaveCount(0);
    jar = await cookieJar(context);
    expect.soft(jar).not.toHaveProperty(ACCESS_COOKIE);
    expect(jar).not.toHaveProperty(REFRESH_COOKIE);
  });
});

test.describe("troca de rota pelo router com a renovação indisponível", () => {
  test("o cache-buster da requisição RSC não vaza para o destino da nova tentativa", async ({
    page,
    context,
  }) => {
    const stalled = refreshTokenWithStatus(503);
    await seedCookies(context, { access: accessTokenFor("admin"), refresh: stalled });

    // Sem uma requisição carregando o `_rsc`, este caso passaria sem exercitar nada:
    // é a requisição do router, e não a do documento, que traz o cache-buster.
    const rscRequests: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("_rsc=")) rscRequests.push(new URL(request.url()).pathname);
    });

    await page.goto("/dashboard");
    const agendaLink = page
      .getByRole("complementary")
      .getByRole("link", { name: "Agenda", exact: true });
    await expect(agendaLink).toBeVisible();

    // O access token sai com a tela já aberta: quem descobre a indisponibilidade é a
    // requisição do router, e ela carrega o `_rsc` que o App Router anexa.
    await context.clearCookies({ name: ACCESS_COOKIE });
    await agendaLink.click();

    await expect(title(page)).toBeVisible();
    expect.soft(rscRequests, "requisições do router com _rsc").toContain("/appointments");
    const url = new URL(page.url());
    expect.soft(url.pathname).toBe("/session-unavailable");
    // O destino é o que a pessoa pediu, não a requisição interna do router: com o
    // `_rsc` colado no `next`, a nova tentativa devolveria o payload do RSC como
    // documento em vez da tela.
    expect.soft(url.searchParams.get("next")).toBe("/appointments");
    await expect(retryLink(page)).toHaveAttribute("href", "/appointments");
  });

  test("a nova tentativa depois de uma troca de rota renova de verdade e entrega a tela pedida", async ({
    page,
    context,
    request,
    baseURL,
  }) => {
    // Quem chegou ao aviso clicando num link do menu tem de conseguir sair dele pelo
    // mesmo botão de quem chegou por carga direta: se a tentativa não sai do browser,
    // o botão fica inerte e a pessoa não tem caminho de volta nem com o backend de pé.
    const stalled = refreshTokenWithStatus(503);
    await seedCookies(context, { access: accessTokenFor("admin"), refresh: stalled });

    // O que a nova tentativa devolve ao browser: só um documento reexecuta o
    // middleware e a renovação. Uma resposta de RSC significa navegação do router,
    // e é ela que deixa o botão inerte para quem chegou aqui por troca de rota.
    const documents: { path: string; contentType: string }[] = [];
    page.on("response", (response) => {
      if (response.request().resourceType() !== "document") return;
      documents.push({
        path: new URL(response.url()).pathname,
        contentType: response.headers()["content-type"] ?? "",
      });
    });

    await page.goto("/dashboard");
    const agendaLink = page
      .getByRole("complementary")
      .getByRole("link", { name: "Agenda", exact: true });
    await expect(agendaLink).toBeVisible();

    await context.clearCookies({ name: ACCESS_COOKIE });
    await agendaLink.click();
    await expect(title(page)).toBeVisible();
    const documentsBeforeRetry = documents.length;

    // O backend voltou: a mesma sessão agora renova.
    const refresh = taggedRefreshToken("admin", `rsc-retry-${test.info().testId}`);
    await context.clearCookies({ name: REFRESH_COOKIE });
    await seedCookies(context, { refresh });

    await retryLink(page).click();

    // A tentativa tem de chegar ao servidor: sem essa renovação, o clique não passou
    // do cache do router e nada foi tentado.
    await expect
      .poll(() => refreshCallsWith(request, refresh), {
        message: "renovações disparadas pela nova tentativa",
      })
      .toBe(1);
    await expect.soft(page).toHaveURL(`${baseURL}/appointments`);
    // A rota pedida chega renderizada, e não como payload de RSC servido como documento.
    await expect(page.getByRole("button", { name: "Novo agendamento" })).toBeVisible();
    await expect.soft(page.getByRole("complementary").getByText("Admin E2E")).toBeVisible();
    expect.soft(page.url()).not.toContain("_rsc");
    // O redirect da renovação não carrega corpo, então o que interessa é o que a
    // navegação entregou no fim: HTML, e nunca o payload de RSC (`text/x-component`)
    // servido como documento.
    const retryTypes = documents
      .slice(documentsBeforeRetry)
      .filter((document) => document.path === "/appointments")
      .map((document) => document.contentType);
    expect.soft(retryTypes, "respostas do documento da nova tentativa").not.toHaveLength(0);
    expect
      .soft(retryTypes.some((type) => type.includes("text/html")), retryTypes.join(" | "))
      .toBe(true);
    expect
      .soft(retryTypes.some((type) => type.includes("text/x-component")), retryTypes.join(" | "))
      .toBe(false);
    expect.soft((await cookieJar(context))[ACCESS_COOKIE]).toBe(accessTokenFor("admin"));
  });

  test("o access token recusado na requisição do router leva o mesmo destino limpo ao aviso", async ({
    page,
    context,
  }) => {
    // Aqui o access token continua no jar e é a rota privada que descobre a recusa, o
    // que faz o destino nascer do caminho observado pelo servidor. É o outro lugar por
    // onde o `_rsc` entraria no `next`.
    const stalled = refreshTokenWithStatus(503);
    await seedCookies(context, { access: accessTokenFor("admin"), refresh: stalled });

    const rscRequests: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("_rsc=")) rscRequests.push(new URL(request.url()).pathname);
    });

    await page.goto("/dashboard");
    const agendaLink = page
      .getByRole("complementary")
      .getByRole("link", { name: "Agenda", exact: true });
    await expect(agendaLink).toBeVisible();

    await seedCookies(context, { access: STALE_ACCESS });
    await agendaLink.click();

    await expect(title(page)).toBeVisible();
    expect.soft(rscRequests, "requisições do router com _rsc").toContain("/appointments");
    const url = new URL(page.url());
    expect.soft(url.pathname).toBe("/session-unavailable");
    expect.soft(url.searchParams.get("next")).toBe("/appointments");
    await expect.soft(retryLink(page)).toHaveAttribute("href", "/appointments");

    const jar = await cookieJar(context);
    expect.soft(jar).not.toHaveProperty(ACCESS_COOKIE);
    expect(jar[REFRESH_COOKIE]).toBe(stalled);
  });
});
