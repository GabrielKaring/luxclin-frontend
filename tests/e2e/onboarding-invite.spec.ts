import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { seedAuth, switchAuth } from "./fixtures/auth";
import { apiError, blockProxy, mockProxy } from "./fixtures/proxy-mock";
import { RATE_LIMITED_EMAIL, inviteToken } from "./stub/fixtures";


// Quem tem o cadastro pendente e ainda não definiu senha cai no primeiro passo.
const RESUME_TITLE = "Defina sua senha";
const REFUSED_TITLE = "Este link não vale mais";
const EXCHANGE_FAILED_TITLE = "Não foi possível abrir seu convite";
const PROFILE_FAILED_TITLE = "Não foi possível verificar seu cadastro";
const RESEND_DONE_TITLE = "Pedido registrado";
const RESEND_DONE_MESSAGE =
  "Se houver um cadastro pendente para este e-mail, enviamos um novo link. Confira a caixa de entrada e o spam.";

const STUB_URL = `http://localhost:${process.env.STUB_PORT ?? 8788}`;

async function exchangesWith(request: APIRequestContext, token: string): Promise<number> {
  const response = await request.get(`${STUB_URL}/__e2e/onboarding-sessions`);
  const { tokens } = (await response.json()) as { tokens: string[] };
  return tokens.filter((value) => value === token).length;
}

function resendPayloads(page: Page): () => string[] {
  const payloads: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/api/proxy/api/v1/onboarding/resend")) {
      payloads.push(request.postData() ?? "");
    }
  });
  return () => payloads;
}

test("o link do convite abre a sessão sem passar pelo login e sai da URL", async ({
  page,
  request,
}) => {
  const token = inviteToken("valid", "abre-sessao");

  await page.goto(`/onboarding?token=${token}`);

  await expect(page.getByRole("heading", { name: RESUME_TITLE })).toBeVisible();
  await expect(page).toHaveURL(/\/onboarding$/);
  await expect.soft(page.getByRole("button", { name: "Sair" })).toBeVisible();

  await page.reload();

  await expect(page.getByRole("heading", { name: RESUME_TITLE })).toBeVisible();
  await expect.soft(page).toHaveURL(/\/onboarding$/);
  expect(await exchangesWith(request, token)).toBe(1);
});

test("quem já tem a sessão do cadastro reabrindo o link não gasta o convite de novo", async ({
  page,
  context,
  request,
}) => {
  await seedAuth(context, { role: "owner", fault: "onboarding-pending" });
  const token = inviteToken("valid", "sessao-em-curso");

  await page.goto(`/onboarding?token=${token}`);

  await expect(page.getByRole("heading", { name: RESUME_TITLE })).toBeVisible();
  await expect.soft(page).toHaveURL(/\/onboarding$/);
  expect(await exchangesWith(request, token)).toBe(0);
});

test("perfil indisponível não condena o convite: a tela tenta de novo com o link intacto", async ({
  page,
  context,
  request,
}) => {
  await seedAuth(context, { role: "owner", fault: "me-unavailable" });
  const token = inviteToken("valid", "perfil-indisponivel");

  await page.goto(`/onboarding?token=${token}`);

  await expect(page.getByRole("heading", { name: PROFILE_FAILED_TITLE })).toBeVisible();
  await expect.soft(page.getByRole("heading", { name: REFUSED_TITLE })).toHaveCount(0);
  await expect
    .soft(page.getByRole("link", { name: "Tentar novamente" }))
    .toHaveAttribute("href", `/onboarding?token=${encodeURIComponent(token)}`);

  await page.getByRole("link", { name: "Tentar novamente" }).click();

  await expect(page.getByRole("heading", { name: PROFILE_FAILED_TITLE })).toBeVisible();
  await expect.soft(page).toHaveURL(new RegExp(`token=${encodeURIComponent(token)}$`));
  expect(await exchangesWith(request, token)).toBe(0);

  const forbiddenToken = inviteToken("valid", "perfil-negado");
  await switchAuth(context, { role: "owner", fault: "me-forbidden" });

  await page.goto(`/onboarding?token=${forbiddenToken}`);

  await expect(page.getByRole("heading", { name: PROFILE_FAILED_TITLE })).toBeVisible();
  expect(await exchangesWith(request, forbiddenToken)).toBe(0);
});

test("backend fora do ar na troca oferece nova tentativa em vez de dizer que o link não vale", async ({
  page,
  request,
}) => {
  const token = inviteToken("unavailable", "backend-fora");

  await page.goto(`/onboarding?token=${token}`);

  await expect(page.getByRole("heading", { name: EXCHANGE_FAILED_TITLE })).toBeVisible();
  await expect.soft(page.getByRole("heading", { name: REFUSED_TITLE })).toHaveCount(0);
  await expect.soft(page.getByLabel("E-mail")).toHaveCount(0);

  await page.getByRole("button", { name: "Tentar novamente" }).click();

  await expect(page.getByRole("heading", { name: EXCHANGE_FAILED_TITLE })).toBeVisible();
  // A retentativa refaz a troca de verdade — a primeira falha não gastou o link.
  await expect
    .poll(() => exchangesWith(request, token), { message: "trocas do convite" })
    .toBe(2);
});

test("excesso de tentativas na troca oferece nova tentativa; só o link queimado pede outro convite", async ({
  page,
}) => {
  const throttled = inviteToken("throttled", "muitas-tentativas");

  await page.goto(`/onboarding?token=${throttled}`);

  await expect(page.getByRole("heading", { name: EXCHANGE_FAILED_TITLE })).toBeVisible();
  await expect.soft(page.getByRole("button", { name: "Tentar novamente" })).toBeVisible();
  await expect
    .soft(page.getByRole("heading", { name: REFUSED_TITLE }), "convite vivo tratado como morto")
    .toHaveCount(0);
  await expect
    .soft(page.getByLabel("E-mail"), "pedido de novo link gasta um limite pior")
    .toHaveCount(0);

  await page.goto(`/onboarding?token=${inviteToken("refused", "link-queimado")}`);

  await expect(page.getByRole("heading", { name: REFUSED_TITLE })).toBeVisible();
  await expect.soft(page.getByLabel("E-mail")).toBeVisible();
});

test("link recusado leva ao pedido de novo convite, com validação em pt-BR e confirmação genérica", async ({
  page,
}) => {
  // Token fora do formato do convite: o link adulterado é recusado como o expirado.
  const token = "convite-adulterado-e2e";
  const payloads = resendPayloads(page);

  await page.goto(`/onboarding?token=${token}`);

  await expect(page.getByRole("heading", { name: REFUSED_TITLE })).toBeVisible();
  await expect.soft(page.getByLabel("E-mail")).toBeVisible();

  await page.getByRole("button", { name: "Enviar novo link" }).click();

  await expect(page.getByText("Informe o e-mail", { exact: true })).toBeVisible();

  await page.getByLabel("E-mail").fill("dona-sem-arroba");
  await page.getByRole("button", { name: "Enviar novo link" }).click();

  await expect(page.getByText("E-mail inválido")).toBeVisible();
  // Reprovado no schema, nada saiu para o servidor.
  expect(payloads()).toHaveLength(0);

  await page.getByLabel("E-mail").fill("dona@clinica.dev");
  await page.getByRole("button", { name: "Enviar novo link" }).click();

  await expect(page.getByRole("heading", { name: RESEND_DONE_TITLE })).toBeVisible();
  await expect.soft(page.getByText(RESEND_DONE_MESSAGE)).toBeVisible();
  // A confirmação não devolve o e-mail digitado nem diz se ele tem cadastro.
  await expect.soft(page.getByText("dona@clinica.dev")).toHaveCount(0);
  expect(payloads()).toEqual([JSON.stringify({ email: "dona@clinica.dev" })]);
});

test("e-mail sem cadastro recebe exatamente a mesma confirmação do cadastrado", async ({
  page,
}) => {
  await page.goto(`/onboarding?token=${inviteToken("refused", "sem-cadastro")}`);

  await page.getByLabel("E-mail").fill("ninguem@exemplo.com");
  await page.getByRole("button", { name: "Enviar novo link" }).click();

  await expect(page.getByRole("heading", { name: RESEND_DONE_TITLE })).toBeVisible();
  await expect.soft(page.getByText(RESEND_DONE_MESSAGE)).toBeVisible();
});

test("o tempo de espera do novo link vem do servidor, não de uma frase fixa", async ({ page }) => {
  await page.goto(`/onboarding?token=${inviteToken("refused", "espera-do-servidor")}`);

  await page.getByLabel("E-mail").fill("espera-90@luxclin.app.br");
  await page.getByRole("button", { name: "Enviar novo link" }).click();

  await expect(
    page.getByText(
      "Você pediu um link há pouco. Aguarde 1 minuto e 30 segundos antes de tentar de novo.",
    ),
  ).toBeVisible();
});

test("cada recusa do pedido de novo link tem seu próprio aviso, e nenhuma confirma o envio", async ({
  page,
}) => {
  await page.goto(`/onboarding?token=${inviteToken("refused", "pedido-recusado")}`);

  await page.getByLabel("E-mail").fill(RATE_LIMITED_EMAIL);
  await page.getByRole("button", { name: "Enviar novo link" }).click();

  await expect(
    page.getByText("Você pediu um link há pouco. Aguarde 1 minuto antes de tentar de novo."),
  ).toBeVisible();
  await expect.soft(page.getByRole("heading", { name: RESEND_DONE_TITLE })).toHaveCount(0);

  await mockProxy(page, {
    "POST api/v1/onboarding/resend": {
      status: 500,
      body: apiError("SERVER_ERROR", "Falha ao enviar o convite."),
    },
  });
  await page.getByLabel("E-mail").fill("dona@clinica.dev");
  await page.getByRole("button", { name: "Enviar novo link" }).click();

  await expect(
    page.getByText("Não foi possível enviar o link agora. Tente de novo em instantes."),
  ).toBeVisible();

  await blockProxy(page);
  await page.getByRole("button", { name: "Enviar novo link" }).click();

  await expect(
    page.getByText("Não foi possível falar com o servidor. Verifique a conexão."),
  ).toBeVisible();
  // O formulário continua de pé para a próxima tentativa.
  await expect.soft(page.getByLabel("E-mail")).toHaveValue("dona@clinica.dev");
});
