import { expect, test, type APIRequestContext, type BrowserContext, type Page } from "@playwright/test";
import {
  accessTokenFor,
  refreshTokenFor,
  refreshTokenRenewingIntoStale,
  REVOKED_REFRESH_TOKEN,
  taggedRefreshToken,
} from "./stub/fixtures";

const ACCESS_COOKIE = "access_token";
const REFRESH_COOKIE = "refresh_token";
const RETRY_COOKIE = "session_retry";
const STALE_ACCESS = "stale-access-token";
const STUB_URL = `http://localhost:${process.env.STUB_PORT ?? 8788}`;

const UNCONFIRMED_ACCESS_TITLE = "Não conseguimos confirmar seu acesso";
const NO_PERMISSION_TITLE = "Sem permissão de acesso";
const UNCONFIRMED_ACCESS_MESSAGE =
  "Sua sessão está ativa, mas o sistema não conseguiu ler suas permissões.";
const NO_PERMISSION_MESSAGE = "Seu perfil não tem acesso a esta área.";
// A orientação que só cabe quando a permissão foi lida e negada. O texto do
// acesso não confirmado manda "falar com quem administra a clínica", então este
// trecho não casa com ele por acidente.
const ADMIN_ORIENTATION = /Fale com um administrador/;
const READ_FAILURE_TITLE = "Não foi possível carregar seu acesso";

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
 * Quantas renovações o backend recebeu com este refresh token. O registro do stub é
 * cumulativo e compartilhado pelos workers, então só o token carimbado torna a
 * contagem atribuível a um caso.
 */
async function refreshCallsWith(request: APIRequestContext, token: string): Promise<number> {
  const response = await request.get(`${STUB_URL}/__e2e/refresh-calls`);
  const { tokens } = (await response.json()) as { tokens: string[] };
  return tokens.filter((value) => value === token).length;
}

function tagFor(name: string): string {
  return `${name}-${test.info().testId}`;
}

/**
 * Caminhos de todas as navegações de documento, incluindo cada salto de redirect.
 * É o que distingue "terminou no lugar certo" de "passou pela área interna no
 * caminho" — a URL final não conta a sequência.
 */
function documentPaths(page: Page): () => string[] {
  const paths: string[] = [];
  page.on("request", (request) => {
    if (request.resourceType() === "document") paths.push(new URL(request.url()).pathname);
  });
  return () => paths;
}

/** A negativa da moldura: sessão viva, permissões ilegíveis. */
const unconfirmedAccess = (page: Page) =>
  page.getByRole("heading", { name: UNCONFIRMED_ACCESS_TITLE, exact: true });

/** Qualquer negativa de acesso, venha da moldura, da página ou da feature. */
const anyAccessDenied = (page: Page) =>
  page.getByRole("heading", {
    name: new RegExp(`^(${UNCONFIRMED_ACCESS_TITLE}|${NO_PERMISSION_TITLE})$`),
  });

const readFailure = (page: Page) =>
  page.getByRole("heading", { name: READ_FAILURE_TITLE, exact: true });

// ---------------------------------------------------------------------------
// Sessão morta (401 no perfil): renova e devolve o destino
// ---------------------------------------------------------------------------

test.describe("acesso vencido em rota privada", () => {
  test("a renovação devolve o usuário à rota que ele pediu, com a query preservada", async ({
    page,
    context,
    request,
    baseURL,
  }) => {
    const refresh = taggedRefreshToken("admin", tagFor("destino"));
    await seedCookies(context, { access: STALE_ACCESS, refresh });

    await page.goto("/financial?period=2026-08");

    // Terminar no dashboard seria perder o destino; terminar no login seria expulsar
    // quem tinha uma sessão renovável.
    await expect(page).toHaveURL(`${baseURL}/financial?period=2026-08`);
    await expect(page.getByRole("heading", { name: "Comissões" })).toBeVisible();
    await expect.soft(anyAccessDenied(page)).toHaveCount(0);
    await expect.soft(readFailure(page)).toHaveCount(0);
    // A tela abriu com o perfil de verdade, não com um papel vazio.
    await expect.soft(page.getByRole("complementary").getByText("Admin E2E")).toBeVisible();

    // Uma renovação: a navegação não pagou uma rotação por passada.
    expect.soft(await refreshCallsWith(request, refresh)).toBe(1);

    const jar = await cookieJar(context);
    expect.soft(jar[ACCESS_COOKIE]).toBe(accessTokenFor("admin"));
    expect(jar[REFRESH_COOKIE]).toBe(refresh);
  });

  test("trocar de rota por link com o acesso vencido para na rota clicada, já renovada", async ({
    page,
    context,
    request,
    baseURL,
  }) => {
    const refresh = taggedRefreshToken("admin", tagFor("link"));
    await seedCookies(context, { access: accessTokenFor("admin"), refresh });
    await page.goto("/dashboard");

    const agendaLink = page
      .getByRole("complementary")
      .getByRole("link", { name: "Agenda", exact: true });
    await expect(agendaLink).toBeVisible();

    // O acesso vence com a tela já aberta: a navegação seguinte é a que descobre.
    await seedCookies(context, { access: STALE_ACCESS });
    await agendaLink.click();

    // Trocar de segmento não re-renderiza o layout, então quem intercepta aqui é a
    // página — e o desfecho tem de ser o mesmo da carga direta.
    await expect(page).toHaveURL(new RegExp("/appointments(\\?|$)"));
    await expect(page.getByRole("button", { name: "Novo agendamento" })).toBeVisible();
    await expect.soft(anyAccessDenied(page)).toHaveCount(0);
    expect.soft(new URL(page.url()).pathname).toBe("/appointments");

    expect.soft(await refreshCallsWith(request, refresh)).toBe(1);

    const jar = await cookieJar(context);
    expect.soft(jar[ACCESS_COOKIE]).toBe(accessTokenFor("admin"));
    expect(jar[REFRESH_COOKIE]).toBe(refresh);
    expect.soft(baseURL && page.url().startsWith(baseURL)).toBe(true);
  });

  test("sessão que segue não identificada depois de renovar termina no login, e não em ciclo", async ({
    page,
    context,
    request,
  }) => {
    // Renovação que funciona, sessão que o backend continua não identificando: sem
    // freio, cada tentativa renovaria e voltaria a cair, indefinidamente.
    const refresh = refreshTokenRenewingIntoStale(tagFor("ciclo"));
    await seedCookies(context, { access: STALE_ACCESS, refresh });

    await page.goto("/appointments");

    await expect(page).toHaveURL(/\/login$/);
    // A tela de login realmente carregou: um ciclo de redirect morreria antes disso.
    await expect(page.getByRole("button", { name: "Entrar" })).toBeVisible();
    // O número que prova o freio: uma renovação para a navegação inteira.
    expect.soft(await refreshCallsWith(request, refresh)).toBe(1);

    const jar = await cookieJar(context);
    expect.soft(jar).not.toHaveProperty(ACCESS_COOKIE);
    // A sessão não foi encerrada: o refresh token e o freio ficam de pé.
    expect.soft(jar[REFRESH_COOKIE]).toBe(refresh);
    expect(jar[RETRY_COOKIE]).toBe("1");
  });

  test("o x-pathname enviado pelo cliente não escolhe o destino da renovação", async ({
    page,
    context,
    baseURL,
  }) => {
    // O destino da renovação vem do que o servidor observou na requisição. Se o header
    // do cliente vencesse, um link forjado mandaria a renovação para outro lugar — ou
    // para fora da origem do app.
    const forged = ["/settings", "/dashboard", "https://evil.com/", "//evil.com"];

    for (const value of forged) {
      await context.clearCookies();
      await seedCookies(context, { access: STALE_ACCESS, refresh: refreshTokenFor("admin") });
      await page.setExtraHTTPHeaders({ "x-pathname": value });

      await page.goto("/appointments");

      expect.soft(new URL(page.url()).pathname, `x-pathname: ${value}`).toBe("/appointments");
      expect.soft(new URL(page.url()).origin, `x-pathname: ${value}`).toBe(baseURL);
      // Chegou renovado, e não por sorte de o gate ter deixado passar sem sessão.
      expect
        .soft((await cookieJar(context))[ACCESS_COOKIE], `x-pathname: ${value}`)
        .toBe(accessTokenFor("admin"));
    }

    await page.setExtraHTTPHeaders({});
  });
});

// ---------------------------------------------------------------------------
// Sessão viva sem permissão (403 no perfil)
// ---------------------------------------------------------------------------

test.describe("perfil recusado por permissão", () => {
  test("a rota privada nega o acesso mantendo a sessão e sem tentar renovar", async ({
    page,
    context,
    request,
    baseURL,
  }) => {
    const access = accessTokenFor("admin", "me-forbidden");
    const refresh = taggedRefreshToken("admin", tagFor("forbidden"));
    await seedCookies(context, { access, refresh });

    await page.goto("/appointments");

    await expect(unconfirmedAccess(page)).toBeVisible();
    await expect
      .soft(page.getByText(UNCONFIRMED_ACCESS_MESSAGE, { exact: false }))
      .toBeVisible();
    // A moldura não verificou permissão nenhuma: afirmar que o perfil não tem
    // acesso manda procurar administrador por uma leitura que falhou.
    await expect.soft(page.getByText(NO_PERMISSION_MESSAGE, { exact: false })).toHaveCount(0);
    await expect.soft(page.getByText(ADMIN_ORIENTATION)).toHaveCount(0);
    await expect
      .soft(page.getByRole("heading", { name: NO_PERMISSION_TITLE, exact: true }))
      .toHaveCount(0);
    // Também não é falha de leitura do perfil: aqui o backend respondeu.
    await expect.soft(readFailure(page)).toHaveCount(0);
    // Ninguém é expulso, e a rota pedida continua na barra.
    await expect(page).toHaveURL(`${baseURL}/appointments`);
    // Sem saber o que a pessoa pode, a moldura não oferece navegação — mas oferece
    // saída, senão a tela não teria caminho nenhum.
    await expect.soft(page.getByRole("complementary")).toHaveCount(0);
    await expect.soft(page.getByRole("banner").getByRole("button", { name: "Sair" })).toBeVisible();
    await expect.soft(page.getByRole("button", { name: "Novo agendamento" })).toHaveCount(0);

    // Renovar token não dá permissão: gastar uma rotação aqui só rodaria a sessão
    // do usuário por nada.
    expect.soft(await refreshCallsWith(request, refresh)).toBe(0);

    const jar = await cookieJar(context);
    // A sessão fica inteira: a decisão de produto é mostrar a negativa, não deslogar.
    expect.soft(jar[ACCESS_COOKIE]).toBe(access);
    expect.soft(jar[REFRESH_COOKIE]).toBe(refresh);
    expect(jar).not.toHaveProperty(RETRY_COOKIE);
  });

  test("a permissão recusada durante a navegação por link nega a tela sem expulsar", async ({
    page,
    context,
    request,
    baseURL,
  }) => {
    const refresh = taggedRefreshToken("admin", tagFor("forbidden-link"));
    await seedCookies(context, { access: accessTokenFor("admin"), refresh });
    await page.goto("/dashboard");

    const settingsLink = page
      .getByRole("complementary")
      .getByRole("link", { name: "Configurações", exact: true });
    await expect(settingsLink).toBeVisible();

    await seedCookies(context, { access: accessTokenFor("admin", "me-forbidden") });
    await settingsLink.click();

    await expect(page).toHaveURL(`${baseURL}/settings`);
    // Trocar de segmento não re-executa a moldura, então quem responde é a
    // página — e ela tem de dizer o mesmo que a moldura diria. Afirmar que o
    // perfil não tem acesso às configurações inventaria uma verificação: as
    // permissões não foram lidas.
    await expect(unconfirmedAccess(page)).toBeVisible();
    await expect.soft(page.getByText(UNCONFIRMED_ACCESS_MESSAGE, { exact: false })).toBeVisible();
    await expect
      .soft(page.getByText("Seu perfil não tem acesso às configurações", { exact: false }))
      .toHaveCount(0);
    await expect.soft(page.getByText(ADMIN_ORIENTATION)).toHaveCount(0);
    await expect
      .soft(page.getByRole("heading", { name: NO_PERMISSION_TITLE, exact: true }))
      .toHaveCount(0);
    await expect.soft(readFailure(page)).toHaveCount(0);
    // Nada das seções restritas: papel desconhecido não pode valer como privilegiado.
    await expect.soft(page.getByText("Gestão de Usuários")).toHaveCount(0);
    await expect
      .soft(page.getByRole("heading", { name: "Dias e horários de atendimento" }))
      .toHaveCount(0);

    expect.soft(await refreshCallsWith(request, refresh)).toBe(0);
    expect((await cookieJar(context))[REFRESH_COOKIE]).toBe(refresh);
  });
});

// ---------------------------------------------------------------------------
// Backend fora do ar — o gate não pode virar expulsão
// ---------------------------------------------------------------------------

test.describe("perfil que não pôde ser lido", () => {
  test("o backend fora do ar avisa na própria rota, sem renovar nem deslogar ninguém", async ({
    page,
    context,
    request,
    baseURL,
  }) => {
    const access = accessTokenFor("owner", "me-unavailable");
    const refresh = taggedRefreshToken("owner", tagFor("unavailable"));
    await seedCookies(context, { access, refresh });

    await page.goto("/appointments");

    await expect(readFailure(page)).toBeVisible();
    await expect.soft(anyAccessDenied(page)).toHaveCount(0);
    // A instabilidade não pode custar a sessão de quem estava trabalhando.
    await expect(page).toHaveURL(`${baseURL}/appointments`);

    // 5xx no perfil não é sessão vencida: rotacionar o token aqui não traria o
    // perfil de volta e ainda arriscaria a sessão.
    expect.soft(await refreshCallsWith(request, refresh)).toBe(0);

    const jar = await cookieJar(context);
    expect.soft(jar[ACCESS_COOKIE]).toBe(access);
    expect.soft(jar[REFRESH_COOKIE]).toBe(refresh);
    expect(jar).not.toHaveProperty(RETRY_COOKIE);

    // "Recarregue em alguns instantes" só é orientação honesta se a recarga com o
    // perfil de volta abrir a tela — e com a mesma sessão que sobreviveu.
    await seedCookies(context, { access: accessTokenFor("owner") });
    await page.reload();

    await expect(page.getByRole("button", { name: "Novo agendamento" })).toBeVisible();
    await expect.soft(readFailure(page)).toHaveCount(0);
  });
});

// ---------------------------------------------------------------------------
// Portal do cliente — o gate do portal termina no portal, nunca na área interna
// ---------------------------------------------------------------------------

test.describe("acesso vencido no portal do cliente", () => {
  test("a renovação devolve o cliente ao portal, e à sub-rota que ele pediu", async ({
    page,
    context,
    request,
    baseURL,
  }) => {
    const refresh = taggedRefreshToken("client", tagFor("portal"));
    await seedCookies(context, { access: STALE_ACCESS, refresh });
    const visited = documentPaths(page);

    await page.goto("/portal");

    // O destino de quem entra pelo portal é o portal: levar o cliente ao
    // dashboard o joga numa área que não é dele, com a sessão já renovada.
    await expect(page).toHaveURL(`${baseURL}/portal`);
    await expect(page.getByRole("heading", { name: "Bem-vindo" })).toBeVisible();
    expect.soft(visited(), "navegações até o portal").not.toContain("/dashboard");
    await expect.soft(anyAccessDenied(page)).toHaveCount(0);
    await expect.soft(readFailure(page)).toHaveCount(0);
    expect.soft(await refreshCallsWith(request, refresh)).toBe(1);
    expect.soft((await cookieJar(context))[ACCESS_COOKIE]).toBe(accessTokenFor("client"));

    // O freio da renovação vale por 15s: sem soltá-lo, a segunda sessão morta
    // seria expulsa pelo freio, e não pelo destino que este caso mede.
    await context.clearCookies({ name: RETRY_COOKIE });
    await seedCookies(context, { access: STALE_ACCESS });

    await page.goto("/portal/privacy");

    // O caminho pedido tem de sobreviver à renovação: cair no /portal já seria
    // perder a sub-rota, e cair no dashboard seria o defeito de novo.
    await expect(page).toHaveURL(`${baseURL}/portal/privacy`);
    await expect(page.getByRole("heading", { name: "Privacidade / Meus dados" })).toBeVisible();
    expect.soft(visited(), "navegações até a sub-rota").not.toContain("/dashboard");
    await expect.soft(anyAccessDenied(page)).toHaveCount(0);
    expect.soft(await refreshCallsWith(request, refresh)).toBe(2);

    const jar = await cookieJar(context);
    expect.soft(jar[ACCESS_COOKIE]).toBe(accessTokenFor("client"));
    expect(jar[REFRESH_COOKIE]).toBe(refresh);
  });

  test("sem renovação possível o portal termina no login, com a sessão encerrada", async ({
    page,
    context,
  }) => {
    await seedCookies(context, { access: STALE_ACCESS, refresh: REVOKED_REFRESH_TOKEN });
    const visited = documentPaths(page);

    await page.goto("/portal");

    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("button", { name: "Entrar" })).toBeVisible();
    // Nem de passagem: um salto pela área interna renderizaria o dashboard para
    // uma sessão que o backend já não reconhece.
    expect.soft(visited(), "navegações da expulsão").not.toContain("/dashboard");
    await expect.soft(page.getByRole("heading", { name: "Bem-vindo" })).toHaveCount(0);
    await expect.soft(anyAccessDenied(page)).toHaveCount(0);

    const jar = await cookieJar(context);
    expect.soft(jar).not.toHaveProperty(ACCESS_COOKIE);
    expect(jar).not.toHaveProperty(REFRESH_COOKIE);
  });

  test("o portal nega o acesso não confirmado sem mexer na sessão do cliente", async ({
    page,
    context,
    request,
    baseURL,
  }) => {
    const access = accessTokenFor("client", "me-forbidden");
    const refresh = taggedRefreshToken("client", tagFor("portal-forbidden"));
    await seedCookies(context, { access, refresh });

    await page.goto("/portal");

    await expect(unconfirmedAccess(page)).toBeVisible();
    await expect.soft(page.getByText(UNCONFIRMED_ACCESS_MESSAGE, { exact: false })).toBeVisible();
    await expect.soft(page.getByText(NO_PERMISSION_MESSAGE, { exact: false })).toHaveCount(0);
    await expect
      .soft(page.getByRole("heading", { name: NO_PERMISSION_TITLE, exact: true }))
      .toHaveCount(0);
    await expect.soft(readFailure(page)).toHaveCount(0);
    // O cliente fica onde estava: nem dashboard, nem login.
    await expect(page).toHaveURL(`${baseURL}/portal`);
    await expect.soft(page.getByRole("heading", { name: "Bem-vindo" })).toHaveCount(0);
    // Sem as permissões, a moldura não oferece destino — só a saída.
    await expect.soft(page.getByRole("navigation")).toHaveCount(0);
    await expect.soft(page.getByRole("banner").getByRole("button", { name: "Sair" })).toBeVisible();

    // Renovar não traria permissão: gastaria a rotação da sessão por nada.
    expect.soft(await refreshCallsWith(request, refresh)).toBe(0);

    const jar = await cookieJar(context);
    expect.soft(jar[ACCESS_COOKIE]).toBe(access);
    expect.soft(jar[REFRESH_COOKIE]).toBe(refresh);
    expect(jar).not.toHaveProperty(RETRY_COOKIE);
  });

  test("cliente sem nome no cadastro continua com a navegação do portal", async ({
    page,
    context,
    baseURL,
  }) => {
    // Nome vazio é dado que falta, não permissão que falta: esconder a navegação
    // junto com o nome tiraria do cliente o único caminho para os seus dados.
    await seedCookies(context, {
      access: accessTokenFor("client", "me-nameless"),
      refresh: refreshTokenFor("client"),
    });

    await page.goto("/portal");

    const navLink = page
      .getByRole("navigation")
      .getByRole("link", { name: "Privacidade / Meus dados", exact: true });
    await expect(navLink).toBeVisible();
    await expect.soft(page.getByRole("heading", { name: "Bem-vindo" })).toBeVisible();
    await expect.soft(anyAccessDenied(page)).toHaveCount(0);
    await expect.soft(readFailure(page)).toHaveCount(0);
    // Só o nome desaparece do cabeçalho — e nenhum outro nome entra no lugar.
    await expect.soft(page.getByRole("banner").getByText("Cliente E2E")).toHaveCount(0);
    await expect.soft(page.getByRole("banner").getByText("Portal do cliente")).toBeVisible();

    await navLink.click();

    await expect(page).toHaveURL(`${baseURL}/portal/privacy`);
    await expect(page.getByRole("heading", { name: "Privacidade / Meus dados" })).toBeVisible();
  });
});
