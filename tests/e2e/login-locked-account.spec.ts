import { expect, test, type Page, type Request } from "@playwright/test";
import { apiError, mockProxy } from "./fixtures/proxy-mock";

const ROTA_LINK = "api/v1/auth/forgot-password";
const CAMINHO_BFF = `/api/proxy/${ROTA_LINK}`;

const TRAVADA = "conta-travada@luxclin.dev";

const AVISO_TRAVAMENTO = "A conta foi travada por tentativas de acesso em série.";

async function submitLogin(page: Page, email: string, password = "password") {
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
}

function avisoTravamento(page: Page) {
  return page.getByRole("alert").filter({ hasText: AVISO_TRAVAMENTO });
}

function contadorEspera(page: Page) {
  return page.getByRole("alert").filter({ hasText: "Muitas tentativas seguidas." });
}

function rastrearPedidosDeLink(page: Page): string[] {
  const payloads: string[] = [];

  page.on("request", (req: Request) => {
    if (req.method() !== "POST") return;
    if (new URL(req.url()).pathname !== CAMINHO_BFF) return;
    payloads.push(req.postData() ?? "");
  });

  return payloads;
}

test("pedir o link no aviso de conta travada confirma sem prometer entrega e não reabre o pedido", async ({
  page,
}) => {
  const pedidos = rastrearPedidosDeLink(page);

  await page.goto("/login");
  await submitLogin(page, TRAVADA);

  const aviso = avisoTravamento(page);
  const pedirLink = aviso.getByRole("button", { name: "Solicitar novo link" });

  await expect(aviso).toContainText("Verifique seu e-mail para definir uma nova senha.");
  await expect(pedirLink).toBeVisible();

  await pedirLink.click();

  await expect(aviso).toContainText(
    `Se houver uma conta para ${TRAVADA}, o link de redefinição foi enviado.`,
  );
  await expect(aviso.getByRole("button")).toHaveCount(0);

  expect(pedidos).toEqual([JSON.stringify({ email: TRAVADA })]);

  await submitLogin(page, TRAVADA);

  await expect(aviso).toContainText(AVISO_TRAVAMENTO);
  await expect
    .soft(aviso, "um segundo pedido não gera um segundo e-mail: o botão não volta")
    .toContainText("o link de redefinição foi enviado.");
  await expect.soft(aviso.getByRole("button")).toHaveCount(0);

  expect(pedidos).toHaveLength(1);
});

test("aviso de travamento acompanha o 429 da mesma conta e some quando outra conta tenta", async ({
  page,
}) => {
  const ESPERA = 45;
  const travadaEmEspera = `travada-espera-${ESPERA}+pegajoso@luxclin.dev`;

  await page.clock.install();
  await page.goto("/login");

  await submitLogin(page, travadaEmEspera);

  const aviso = avisoTravamento(page);
  const contador = contadorEspera(page);
  const entrar = page.getByRole("button", { name: "Entrar" });

  await expect(aviso).toBeVisible();
  await expect.soft(contador).toHaveCount(0);

  await submitLogin(page, travadaEmEspera);

  await expect(contador).toContainText(
    `Você poderá tentar novamente em ${ESPERA} segundos.`,
  );
  await expect(aviso).toBeVisible();
  await expect
    .soft(aviso.getByRole("button", { name: "Solicitar novo link" }))
    .toBeVisible();

  await page.clock.runFor(ESPERA * 1000);
  await expect(entrar).toBeEnabled();

  await submitLogin(page, "admin@luxclin.dev", "senhaerrada");

  await expect(
    page.getByRole("alert").filter({ hasText: "E-mail ou senha incorretos." }),
  ).toBeVisible();
  await expect(aviso).toHaveCount(0);

  await submitLogin(page, TRAVADA);
  await expect(aviso).toBeVisible();

  await submitLogin(page, `espera-${ESPERA}@luxclin.dev`);

  await expect(contador).toContainText(
    `Você poderá tentar novamente em ${ESPERA} segundos.`,
  );
  await expect(aviso).toHaveCount(0);
});

test("falha ao pedir o link mantém o botão para tentar de novo", async ({ page }) => {
  let tentativa = 0;

  await mockProxy(page, {
    [`POST ${ROTA_LINK}`]: async (route) => {
      tentativa += 1;

      if (tentativa === 1) {
        return route.fulfill({
          status: 429,
          contentType: "application/json",
          body: JSON.stringify(apiError("TOO_MANY_REQUESTS", "Muitas tentativas.")),
        });
      }

      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: { message: "ok" } }),
      });
    },
  });

  await page.goto("/login");
  await submitLogin(page, TRAVADA);

  const aviso = avisoTravamento(page);
  const pedirLink = aviso.getByRole("button", { name: "Solicitar novo link" });

  await pedirLink.click();

  await expect(aviso).toContainText(
    "Muitas tentativas. Aguarde alguns instantes e tente de novo.",
  );
  await expect(pedirLink).toBeEnabled();

  await pedirLink.click();

  await expect(aviso).toContainText("o link de redefinição foi enviado.");
  await expect(aviso.getByRole("button")).toHaveCount(0);
  expect(tentativa).toBe(2);
});
