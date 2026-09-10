import { expect, test, type Page, type Request } from "@playwright/test";
import { apiError, mockProxy } from "./fixtures/proxy-mock";

const ROTA = "api/v1/auth/forgot-password";
const CAMINHO_BFF = `/api/proxy/${ROTA}`;

const EMAIL = "ana@luxclin.app.br";

const ERRO_OBRIGATORIO = "Informe o e-mail";
const ERRO_FORMATO = "E-mail inválido";
const ERRO_TAMANHO = "E-mail deve ter no máximo 255 caracteres";

const ERRO_THROTTLE = "Muitas tentativas. Aguarde 1 minuto antes de tentar de novo.";
const ERRO_GENERICO = "Não foi possível enviar o link agora. Tente novamente em instantes.";
const ERRO_CONEXAO = "Não foi possível falar com o servidor. Verifique a conexão e tente de novo.";

// E-mail de formato válido com 256 caracteres: passa no formato e só esbarra no limite.
const EMAIL_LONGO_DEMAIS = `${"a".repeat(250)}@x.com`;

function rastrearPedidos(page: Page): string[] {
  const payloads: string[] = [];

  page.on("request", (req: Request) => {
    if (req.method() !== "POST") return;
    if (new URL(req.url()).pathname !== CAMINHO_BFF) return;
    payloads.push(req.postData() ?? "");
  });

  return payloads;
}

test("e-mail inválido para no formulário sem chamar a API; o válido leva à confirmação", async ({
  page,
}) => {
  const pedidos = rastrearPedidos(page);

  await page.goto("/forgot-password");

  const campo = page.getByLabel("E-mail");
  const enviar = page.getByRole("button", { name: "Enviar link" });
  // Escopado ao form: o route announcer do Next também tem role="alert".
  const alertas = page.locator("form").getByRole("alert");

  const recusas: { valor: string; motivo: string }[] = [
    { valor: "", motivo: ERRO_OBRIGATORIO },
    { valor: "ana@", motivo: ERRO_FORMATO },
    { valor: EMAIL_LONGO_DEMAIS, motivo: ERRO_TAMANHO },
  ];

  for (const { valor, motivo } of recusas) {
    await campo.fill(valor);
    await enviar.click();

    await expect(alertas, `e-mail "${valor.slice(0, 20)}"`).toHaveText(motivo);
    await expect.soft(enviar).toBeEnabled();
  }

  expect(pedidos, "validação client-side não pode chegar ao BFF").toEqual([]);

  await campo.fill(EMAIL);
  await enviar.click();

  await expect(page.getByRole("heading", { name: "Verifique seu e-mail" })).toBeVisible();
  await expect(
    page.getByText(`Se houver uma conta para ${EMAIL}, o link de redefinição acabou de ser enviado`),
  ).toBeVisible();
  await expect.soft(page.getByText("O link vale por 15 minutos")).toBeVisible();

  expect(pedidos).toEqual([JSON.stringify({ email: EMAIL })]);

  await page.getByRole("button", { name: "Usar outro e-mail" }).click();

  await expect(page.getByRole("button", { name: "Enviar link" })).toBeVisible();
  await expect(page.getByLabel("E-mail")).toHaveValue(EMAIL);
  await expect(alertas).toHaveCount(0);
});

test("429, erro genérico e queda de rede exibem mensagens distintas, uma de cada vez", async ({
  page,
}) => {
  let tentativa = 0;

  await mockProxy(page, {
    [`POST ${ROTA}`]: async (route) => {
      tentativa += 1;

      if (tentativa === 1) {
        return route.fulfill({
          status: 429,
          contentType: "application/json",
          body: JSON.stringify(apiError("TOO_MANY_REQUESTS", "Muitas tentativas.")),
        });
      }
      if (tentativa === 2) {
        return route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify(apiError("SERVER_ERROR", "Erro interno.")),
        });
      }
      return route.abort("failed");
    },
  });

  await page.goto("/forgot-password");

  const enviar = page.getByRole("button", { name: "Enviar link" });
  const alertas = page.locator("form").getByRole("alert");

  await page.getByLabel("E-mail").fill(EMAIL);

  for (const esperada of [ERRO_THROTTLE, ERRO_GENERICO, ERRO_CONEXAO]) {
    await enviar.click();

    await expect(alertas).toHaveText(esperada);
    await expect.soft(enviar).toBeEnabled();
  }

  expect(tentativa).toBe(3);
});

test("corrigir o e-mail para um inválido troca o erro do envio, não o acumula", async ({
  page,
}) => {
  await mockProxy(page, {
    [`POST ${ROTA}`]: {
      status: 429,
      body: apiError("TOO_MANY_REQUESTS", "Muitas tentativas."),
    },
  });

  await page.goto("/forgot-password");

  const campo = page.getByLabel("E-mail");
  const enviar = page.getByRole("button", { name: "Enviar link" });
  const alertas = page.locator("form").getByRole("alert");

  await campo.fill(EMAIL);
  await enviar.click();
  await expect(alertas).toHaveText(ERRO_THROTTLE);

  await campo.fill("ana@");
  await enviar.click();

  await expect(alertas).toHaveText(ERRO_FORMATO);
});

test("o tempo de espera do 429 vem do servidor, não de uma frase fixa", async ({ page }) => {
  await page.goto("/forgot-password");

  await page.getByLabel("E-mail").fill("espera-90@luxclin.app.br");
  await page.getByRole("button", { name: "Enviar link" }).click();

  await expect(page.locator("form").getByRole("alert")).toHaveText(
    "Muitas tentativas. Aguarde 1 minuto e 30 segundos antes de tentar de novo.",
  );
});

test("o link da tela de login abre o pedido de redefinição", async ({ page }) => {
  await page.goto("/login");

  await page.getByRole("link", { name: "Esqueci minha senha" }).click();

  await expect(page).toHaveURL(/\/forgot-password$/);
  await expect(page.getByRole("heading", { name: "Esqueci minha senha" })).toBeVisible();
});
