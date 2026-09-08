import { randomUUID } from "node:crypto";
import { expect, test, type Page, type Request } from "@playwright/test";
import { apiError, mockProxy } from "./fixtures/proxy-mock";

const LINK_ROUTE = "api/v1/auth/forgot-password";
const LINK_BFF_PATH = `/api/proxy/${LINK_ROUTE}`;

const LOCKED_EMAIL = "conta-travada@luxclin.app.br";

const LOCK_NOTICE = "A conta foi travada por tentativas de acesso em série.";

async function submitLogin(page: Page, email: string, password = "password") {
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(password);
  await page.getByRole("button", { name: "Entrar" }).click();
}

function lockNotice(page: Page) {
  return page.getByRole("alert").filter({ hasText: LOCK_NOTICE });
}

function waitCounter(page: Page) {
  return page.getByRole("alert").filter({ hasText: "Muitas tentativas seguidas." });
}

function trackLinkRequests(page: Page): string[] {
  const payloads: string[] = [];

  page.on("request", (req: Request) => {
    if (req.method() !== "POST") return;
    if (new URL(req.url()).pathname !== LINK_BFF_PATH) return;
    payloads.push(req.postData() ?? "");
  });

  return payloads;
}

test("pedir o link no aviso de conta travada confirma sem prometer entrega e não reabre o pedido", async ({
  page,
}) => {
  const requests = trackLinkRequests(page);

  await page.goto("/login");
  await submitLogin(page, LOCKED_EMAIL);

  const notice = lockNotice(page);
  const requestLink = notice.getByRole("button", { name: "Solicitar novo link" });

  await expect(notice).toContainText(
    "Verifique seu e-mail para definir uma nova senha.",
  );
  await expect(requestLink).toBeVisible();

  await requestLink.click();

  await expect(notice).toContainText(
    `Se houver uma conta para ${LOCKED_EMAIL}, o link de redefinição foi enviado.`,
  );
  await expect(notice.getByRole("button")).toHaveCount(0);

  expect(requests).toEqual([JSON.stringify({ email: LOCKED_EMAIL })]);

  await submitLogin(page, LOCKED_EMAIL);

  await expect(notice).toContainText(LOCK_NOTICE);
  await expect
    .soft(notice, "um segundo pedido não gera um segundo e-mail: o botão não volta")
    .toContainText("o link de redefinição foi enviado.");
  await expect.soft(notice.getByRole("button")).toHaveCount(0);

  expect(requests).toHaveLength(1);
});

test("aviso de travamento acompanha o 429 da mesma conta e some quando outra conta tenta", async ({
  page,
}) => {
  const WAIT_SECONDS = 45;
  const lockedInWait = `travada-espera-${WAIT_SECONDS}+${randomUUID()}@luxclin.app.br`;

  await page.clock.install();
  await page.goto("/login");

  await submitLogin(page, lockedInWait);

  const notice = lockNotice(page);
  const counter = waitCounter(page);
  const submitButton = page.getByRole("button", { name: "Entrar" });

  await expect(notice).toBeVisible();
  await expect.soft(counter).toHaveCount(0);

  await submitLogin(page, lockedInWait);

  await expect(counter).toContainText(
    `Você poderá tentar novamente em ${WAIT_SECONDS} segundos.`,
  );
  await expect(notice).toBeVisible();
  await expect
    .soft(notice.getByRole("button", { name: "Solicitar novo link" }))
    .toBeVisible();

  await page.clock.runFor(WAIT_SECONDS * 1000);
  await expect(submitButton).toBeEnabled();

  await submitLogin(page, "admin@luxclin.app.br", "senhaerrada");

  await expect(
    page.getByRole("alert").filter({ hasText: "E-mail ou senha incorretos." }),
  ).toBeVisible();
  await expect(notice).toHaveCount(0);

  await submitLogin(page, LOCKED_EMAIL);
  await expect(notice).toBeVisible();

  await submitLogin(page, `espera-${WAIT_SECONDS}@luxclin.app.br`);

  await expect(counter).toContainText(
    `Você poderá tentar novamente em ${WAIT_SECONDS} segundos.`,
  );
  await expect(notice).toHaveCount(0);
});

test("falha ao pedir o link mantém o botão para tentar de novo", async ({ page }) => {
  let attempt = 0;

  await mockProxy(page, {
    [`POST ${LINK_ROUTE}`]: async (route) => {
      attempt += 1;

      if (attempt === 1) {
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
  await submitLogin(page, LOCKED_EMAIL);

  const notice = lockNotice(page);
  const requestLink = notice.getByRole("button", { name: "Solicitar novo link" });

  await requestLink.click();

  await expect(notice).toContainText(
    "Muitas tentativas. Aguarde alguns instantes e tente de novo.",
  );
  await expect(requestLink).toBeEnabled();

  await requestLink.click();

  await expect(notice).toContainText("o link de redefinição foi enviado.");
  await expect(notice.getByRole("button")).toHaveCount(0);
  expect(attempt).toBe(2);
});
