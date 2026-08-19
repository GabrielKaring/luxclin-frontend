import { expect, test, type APIRequestContext, type BrowserContext } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import {
  inviteToken,
  refreshTokenRenewingIntoOnboarding,
  REVOKED_REFRESH_TOKEN,
  UNRECOGNIZED_ACCESS_TOKEN,
} from "./stub/fixtures";

/**
 * Cadastro retomado depois que o access token morreu. O cookie dura sete dias e
 * o token do Passport uma hora, e o middleware não renova em /onboarding porque
 * a rota não é privada — então a tela é quem precisa mandar renovar, sob pena de
 * o dono voltar para um beco sem saída, com o convite já gasto.
 */

const ACCESS_COOKIE = "access_token";
const REFRESH_COOKIE = "refresh_token";
const STUB_URL = `http://localhost:${process.env.STUB_PORT ?? 8788}`;

const INVITE_TITLE = "Abra o link que enviamos por e-mail";
const PASSWORD_TITLE = "Defina sua senha";
const PROFILE_TITLE = "Seus dados";
const CLINIC_TITLE = "Sua clínica";
const CONFLICT_TITLE = "Você já está conectado a outra clínica";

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

/** Trocas do convite pela sessão que chegaram ao backend com este token. */
async function exchangesWith(request: APIRequestContext, token: string): Promise<number> {
  const response = await request.get(`${STUB_URL}/__e2e/onboarding-sessions`);
  const { tokens } = (await response.json()) as { tokens: string[] };
  return tokens.filter((value) => value === token).length;
}

/**
 * Renovações recebidas com este refresh token. O registro do stub é cumulativo e
 * compartilhado pelos workers, então só o token etiquetado torna a contagem
 * atribuível a um caso — e é ela que separa "renovou" de "entrou em laço".
 */
async function refreshCallsWith(request: APIRequestContext, token: string): Promise<number> {
  const response = await request.get(`${STUB_URL}/__e2e/refresh-calls`);
  const { tokens } = (await response.json()) as { tokens: string[] };
  return tokens.filter((value) => value === token).length;
}

function tagFor(name: string): string {
  return `${name}-${test.info().testId}`;
}

test("cadastro parado além da hora renova a sessão e devolve o dono ao passo em que estava", async ({
  page,
  context,
  request,
}) => {
  const refresh = refreshTokenRenewingIntoOnboarding("clinic_setup", tagFor("retoma"));
  await seedCookies(context, { access: UNRECOGNIZED_ACCESS_TOKEN, refresh });

  await page.goto("/onboarding");

  await expect(page.getByRole("heading", { name: CLINIC_TITLE, level: 2 })).toBeVisible();
  await expect.soft(page).toHaveURL(/\/onboarding$/);
  // O beco sem saída: orientação de e-mail para quem já tem cadastro em curso.
  await expect.soft(page.getByRole("heading", { name: INVITE_TITLE })).toHaveCount(0);
  await expect.soft(page.getByRole("heading", { name: PASSWORD_TITLE })).toHaveCount(0);
  await expect.soft(page.getByRole("button", { name: "Sair" })).toBeVisible();

  const jar = await cookieJar(context);
  expect.soft(jar[ACCESS_COOKIE], "access token renovado").not.toBe(UNRECOGNIZED_ACCESS_TOKEN);
  expect.soft(jar[REFRESH_COOKIE]).toBe(refresh);
  // Uma renovação, não um vaivém entre a tela e o handler de sessão.
  expect(await refreshCallsWith(request, refresh)).toBe(1);
});

test("convite na URL sobrevive à renovação e sai do endereço depois dela", async ({
  page,
  context,
  request,
}) => {
  const tag = tagFor("convite-preservado");
  const refresh = refreshTokenRenewingIntoOnboarding("profile_setup", tag);
  const token = inviteToken("valid", tag);
  await seedCookies(context, { access: UNRECOGNIZED_ACCESS_TOKEN, refresh });

  await page.goto(`/onboarding?token=${token}`);

  await expect(page.getByRole("heading", { name: PROFILE_TITLE, level: 2 })).toBeVisible();
  // Renovada a sessão, o convite não tem mais serventia nem na URL nem no backend.
  await expect.soft(page).toHaveURL(/\/onboarding$/);
  await expect.soft(page.getByRole("heading", { name: INVITE_TITLE })).toHaveCount(0);
  expect(await exchangesWith(request, token)).toBe(0);
  expect.soft(await refreshCallsWith(request, refresh)).toBe(1);
});

test("convite aberto sobre outra conta explica o conflito e continua valendo depois da saída", async ({
  page,
  context,
  request,
}) => {
  await seedAuth(context, { role: "owner" });
  const token = inviteToken("valid", tagFor("conta-alheia"));

  await page.goto(`/onboarding?token=${token}`);

  await expect(page.getByRole("heading", { name: CONFLICT_TITLE })).toBeVisible();
  await expect
    .soft(
      page.getByText(
        "Este convite é de um cadastro diferente do que está aberto neste navegador.",
      ),
    )
    .toBeVisible();
  // Nem o dashboard alheio, nem o convite queimado em silêncio.
  await expect.soft(page).toHaveURL(new RegExp(`token=${encodeURIComponent(token)}$`));
  expect.soft(await exchangesWith(request, token)).toBe(0);

  await page.getByRole("button", { name: "Sair" }).click();

  await expect(page).toHaveURL(/\/login$/);
  const jar = await cookieJar(context);
  expect.soft(jar[ACCESS_COOKIE]).toBeUndefined();
  expect.soft(jar[REFRESH_COOKIE]).toBeUndefined();

  await page.goto(`/onboarding?token=${token}`);

  await expect(page.getByRole("heading", { name: PASSWORD_TITLE })).toBeVisible();
  expect(await exchangesWith(request, token)).toBe(1);
});

test("com o refresh também morto o convite novo não se perde: a segunda abertura entra", async ({
  page,
  context,
  request,
}) => {
  const token = inviteToken("valid", tagFor("refresh-morto"));
  await seedCookies(context, {
    access: UNRECOGNIZED_ACCESS_TOKEN,
    refresh: REVOKED_REFRESH_TOKEN,
  });

  await page.goto(`/onboarding?token=${token}`);

  await expect(page).toHaveURL(/\/login$/);
  const jar = await cookieJar(context);
  expect.soft(jar[ACCESS_COOKIE], "access token da sessão morta").toBeUndefined();
  expect.soft(jar[REFRESH_COOKIE], "refresh token recusado").toBeUndefined();
  // A sessão caiu antes de a tela do convite existir, então o link segue intacto.
  expect.soft(await exchangesWith(request, token)).toBe(0);

  await page.goto(`/onboarding?token=${token}`);

  await expect(page.getByRole("heading", { name: PASSWORD_TITLE })).toBeVisible();
  await expect.soft(page).toHaveURL(/\/onboarding$/);
  await expect.soft(page.getByRole("heading", { name: INVITE_TITLE })).toHaveCount(0);
  expect(await exchangesWith(request, token)).toBe(1);
});
