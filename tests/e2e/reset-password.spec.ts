import { expect, test, type Page, type Request } from "@playwright/test";
import { apiError, mockProxy } from "./fixtures/proxy-mock";
import { seedAuth } from "./fixtures/auth";

const ROTA = "api/v1/auth/reset-password";
const CAMINHO_BFF = `/api/proxy/${ROTA}`;

const TOKEN = "token-e2e";
const LINK = `/reset-password?token=${TOKEN}`;

const SENHA_VALIDA = "batatinhA123#";

const ERRO_SIMBOLO = "A senha deve conter ao menos um símbolo.";
const LINK_MORTO =
  "Link inválido ou expirado. Solicite uma nova redefinição de senha.";
const LINK_INCOMPLETO =
  "Este link está incompleto. Solicite uma nova redefinição de senha.";

function rastrearPedidos(page: Page): string[] {
  const payloads: string[] = [];

  page.on("request", (req: Request) => {
    if (req.method() !== "POST") return;
    if (new URL(req.url()).pathname !== CAMINHO_BFF) return;
    payloads.push(req.postData() ?? "");
  });

  return payloads;
}

async function preencher(page: Page, senha: string): Promise<void> {
  await page.getByLabel("Nova senha").fill(senha);
  await page.getByLabel("Confirmar senha").fill(senha);
  await page.getByRole("button", { name: "Salvar nova senha" }).click();
}

test("link sem token não abre o formulário e manda pedir outro", async ({ page }) => {
  await page.goto("/reset-password");

  await expect(page.getByRole("heading", { name: "Link não vale mais" })).toBeVisible();
  await expect.soft(page.getByText(LINK_INCOMPLETO)).toBeVisible();
  await expect.soft(page.getByLabel("Nova senha")).toHaveCount(0);
  await expect
    .soft(page.getByRole("button", { name: "Salvar nova senha" }))
    .toHaveCount(0);

  await page.getByRole("link", { name: "Solicitar novo link" }).click();
  await expect(page).toHaveURL(/\/forgot-password$/);
});

test("senha fora da política para no cliente; a válida envia o payload e encerra a sessão", async ({
  page,
  context,
}) => {
  const pedidos = rastrearPedidos(page);
  await seedAuth(context);

  await mockProxy(page, {
    [`POST ${ROTA}`]: {
      status: 200,
      body: { data: { reset: true } },
    },
  });

  await page.goto(LINK);

  const antes = (await context.cookies()).map((cookie) => cookie.name);
  expect(antes, "a sessão semeada precisa estar viva antes do envio").toContain(
    "access_token",
  );

  await preencher(page, "batatinhA1234");
  await expect(page.getByText(ERRO_SIMBOLO)).toBeVisible();
  expect(pedidos, "senha reprovada pelo schema não pode chegar ao BFF").toEqual([]);

  await preencher(page, SENHA_VALIDA);

  await expect(
    page.getByText("Senha redefinida com sucesso. Entre com a nova senha."),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);

  expect(pedidos).toEqual([
    JSON.stringify({
      token: TOKEN,
      password: SENHA_VALIDA,
      password_confirmation: SENHA_VALIDA,
    }),
  ]);

  const nomes = (await context.cookies()).map((cookie) => cookie.name);
  expect(nomes).not.toContain("access_token");
  expect(nomes).not.toContain("refresh_token");
});

test("token que precisa de encoding chega íntegro no payload", async ({ page }) => {
  const tokenBruto = "a+b/c=d&e f";
  const pedidos = rastrearPedidos(page);

  await mockProxy(page, {
    [`POST ${ROTA}`]: { status: 200, body: { data: { reset: true } } },
  });

  await page.goto(`/reset-password?token=${encodeURIComponent(tokenBruto)}`);
  await preencher(page, SENHA_VALIDA);

  await expect(page).toHaveURL(/\/login$/);
  expect(pedidos.map((body) => JSON.parse(body).token)).toEqual([tokenBruto]);
});

test("token recusado troca o formulário pelo aviso de link morto, sem reenvio", async ({
  page,
}) => {
  const pedidos = rastrearPedidos(page);

  await mockProxy(page, {
    [`POST ${ROTA}`]: {
      status: 422,
      body: apiError("VALIDATION_ERROR", "Os dados informados são inválidos.", {
        token: [LINK_MORTO],
      }),
    },
  });

  await page.goto(LINK);
  await preencher(page, SENHA_VALIDA);

  await expect(page.getByText(LINK_MORTO)).toBeVisible();
  await expect.soft(page.getByRole("heading", { name: "Link não vale mais" })).toBeVisible();
  await expect.soft(page.getByLabel("Nova senha")).toHaveCount(0);
  await expect
    .soft(page.getByRole("button", { name: "Salvar nova senha" }))
    .toHaveCount(0);
  await expect
    .soft(page.getByRole("link", { name: "Solicitar novo link" }))
    .toHaveAttribute("href", "/forgot-password");

  expect(pedidos, "sem formulário não há como reenviar").toHaveLength(1);
});

test("excesso de tentativas diz quanto esperar em vez do aviso genérico, e o formulário fica de pé", async ({
  page,
}) => {
  await mockProxy(page, {
    [`POST ${ROTA}`]: {
      status: 429,
      headers: { "Retry-After": "120" },
      body: apiError("TOO_MANY_REQUESTS", "Muitas tentativas."),
    },
  });

  await page.goto(LINK);
  await preencher(page, SENHA_VALIDA);

  const aviso = page.locator("form").getByRole("alert");

  await expect(aviso).toHaveText(
    "Muitas tentativas. Aguarde 2 minutos antes de tentar de novo.",
  );
  await expect.soft(aviso, "espera do servidor virou aviso genérico").not.toContainText(
    "Tente novamente em instantes.",
  );
  await expect.soft(page.getByLabel("Nova senha")).toBeVisible();
  await expect
    .soft(page.getByRole("button", { name: "Salvar nova senha" }))
    .toBeEnabled();
});

test("recusa por senha aparece no campo e o formulário continua utilizável", async ({
  page,
}) => {
  const recusada = "senhaVazadA1#";
  const motivo = "Esta senha apareceu em vazamentos. Escolha outra.";
  const pedidos = rastrearPedidos(page);

  await mockProxy(page, {
    [`POST ${ROTA}`]: async (route) => {
      const { password } = JSON.parse(route.request().postData() ?? "{}");

      if (password === recusada) {
        await route.fulfill({
          status: 422,
          contentType: "application/json",
          body: JSON.stringify(
            apiError("VALIDATION_ERROR", "Os dados informados são inválidos.", {
              password: [motivo],
            }),
          ),
        });
        return;
      }

      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: { reset: true } }),
      });
    },
  });

  await page.goto(LINK);
  await preencher(page, recusada);

  const erro = page.locator("#password-error");
  await expect(erro).toHaveText(motivo);
  await expect
    .soft(page.getByLabel("Nova senha"))
    .toHaveAttribute("aria-describedby", "password-hint password-error");
  await expect.soft(page.getByRole("heading", { name: "Criar nova senha" })).toBeVisible();

  await preencher(page, SENHA_VALIDA);

  await expect(page).toHaveURL(/\/login$/);
  expect(pedidos).toHaveLength(2);
});
