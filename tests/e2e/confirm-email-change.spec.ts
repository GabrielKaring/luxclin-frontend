import { randomUUID } from "node:crypto";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { apiError } from "./fixtures/proxy-mock";
import { EMAIL_CHANGE_FAILURES, EMAIL_CHANGE_TOKENS } from "./stub/fixtures";

const CONFIRM_PATH = "/api/proxy/api/v1/auth/email-change/confirm";

const SESSION_COOKIES = ["access_token", "refresh_token"];

function linkFor(token: string): string {
  return `/confirm-email-change?token=${encodeURIComponent(token)}`;
}

function trackConfirmations(page: Page): unknown[] {
  const sent: unknown[] = [];
  page.on("request", (request) => {
    if (request.method() !== "POST") return;
    if (new URL(request.url()).pathname !== CONFIRM_PATH) return;
    sent.push(request.postDataJSON());
  });

  return sent;
}

function confirmButton(page: Page): Locator {
  return page.getByRole("button", { name: "Confirmar troca" });
}

function loginLink(page: Page): Locator {
  return page.getByRole("link", { name: "Ir para o login" });
}

async function answerConfirmWith(
  page: Page,
  status: number,
  body: unknown,
): Promise<void> {
  await page.route(
    (url) => url.pathname === CONFIRM_PATH,
    (route) =>
      route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) }),
  );
}

async function sessionCookieNames(page: Page): Promise<string[]> {
  return (await page.context().cookies())
    .map((cookie) => cookie.name)
    .filter((name) => SESSION_COOKIES.includes(name));
}

test.describe("confirmação da troca de e-mail", () => {
  for (const signedIn of [false, true]) {
    test(`${signedIn ? "logado" : "anônimo"}: abrir o link não envia nada; confirmar envia o token, encerra a sessão e leva ao login com o aviso`, async ({
      page,
      context,
    }) => {
      const sent = trackConfirmations(page);
      if (signedIn) await seedAuth(context, { role: "admin", session: randomUUID() });

      await page.goto(linkFor(EMAIL_CHANGE_TOKENS.valid));
      await expect(confirmButton(page)).toBeEnabled();
      await page.waitForLoadState("networkidle");
      expect(sent, "abrir o link não pode gastar o token").toEqual([]);

      await confirmButton(page).click();

      await expect(page).toHaveURL(/\/login$/);
      await expect(
        page.locator("[data-sonner-toast]").filter({ hasText: /E-mail alterado.*sessão.*encerrada/ }),
      ).toBeVisible();
      expect(await sessionCookieNames(page)).toEqual([]);
      expect(sent).toEqual([{ token: EMAIL_CHANGE_TOKENS.valid }]);
    });
  }

  test("sem token ou com token vazio mostra link inválido sem chamar a API, e Ir para o login leva ao login", async ({
    page,
  }) => {
    const sent = trackConfirmations(page);

    for (const url of ["/confirm-email-change?token=", "/confirm-email-change"]) {
      await page.goto(url);
      await expect(page.getByText("Link inválido", { exact: true })).toBeVisible();
      await expect(confirmButton(page)).toHaveCount(0);
    }
    await page.waitForLoadState("networkidle");
    expect(sent).toEqual([]);

    await loginLink(page).click();
    await expect(page).toHaveURL(/\/login$/);
  });

  test("link expirado, já usado ou com endereço tomado mostra a mensagem do servidor e Ir para o login", async ({
    page,
  }) => {
    const outcomes = [
      { token: "token-que-nao-existe", message: EMAIL_CHANGE_FAILURES.expired },
      { token: EMAIL_CHANGE_TOKENS.used, message: EMAIL_CHANGE_FAILURES.used },
      { token: EMAIL_CHANGE_TOKENS.taken, message: EMAIL_CHANGE_FAILURES.taken },
    ];

    for (const { token, message } of outcomes) {
      await page.goto(linkFor(token));
      await confirmButton(page).click();

      await expect(page.getByText(message)).toBeVisible();
      await expect(loginLink(page)).toBeVisible();
    }
  });

  test("token recusado pela validação é tratado como link inválido", async ({ page }) => {
    const serverMessage = "O link de confirmação é inválido.";
    await answerConfirmWith(
      page,
      422,
      apiError("VALIDATION_ERROR", "Os dados fornecidos são inválidos.", {
        token: [serverMessage],
      }),
    );

    await page.goto(linkFor("token-malformado"));
    await confirmButton(page).click();

    await expect(page.getByText("Link inválido", { exact: true })).toBeVisible();
    await expect(loginLink(page)).toBeVisible();
  });

  test("excesso de tentativas trava Confirmar troca durante a contagem, sem aviso flutuante, libera no fim e mantém Ir para o login", async ({
    page,
  }) => {
    await page.clock.install();
    await page.goto(linkFor(EMAIL_CHANGE_TOKENS.throttled));
    await confirmButton(page).click();

    const throttleAlert = page
      .getByRole("alert")
      .filter({ hasText: "Muitas tentativas seguidas. Aguarde para tentar de novo." });
    await expect(throttleAlert).toContainText(/novamente em (2 minutos|1 minuto e \d+ segundos)\./);
    await expect(confirmButton(page)).toBeDisabled();
    await expect(loginLink(page)).toBeVisible();
    await expect(page.locator("[data-sonner-toast]")).toHaveCount(0, { timeout: 500 });

    await page.clock.runFor(70_000);
    await expect(throttleAlert).toContainText(/novamente em \d+ segundos?\./);
    await expect(confirmButton(page)).toBeDisabled();

    await page.clock.runFor(60_000);
    await expect(confirmButton(page)).toBeEnabled();
    await expect(page.getByText("Você já pode tentar novamente.")).toHaveAttribute(
      "aria-live",
      "polite",
    );
    await expect(loginLink(page)).toBeVisible();
  });

  test("se encerrar a sessão falha depois da troca, não anuncia sucesso e orienta a ir para o login", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin", session: randomUUID() });
    await page.route(
      (url) => url.pathname === "/confirm-email-change",
      (route) =>
        route.request().method() === "POST" && route.request().headers()["next-action"]
          ? route.abort("failed")
          : route.fallback(),
    );

    await page.goto(linkFor(EMAIL_CHANGE_TOKENS.valid));
    await confirmButton(page).click();

    await expect(
      page.getByRole("alert").filter({ hasText: "Vá para o login para entrar com o endereço novo." }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "E-mail alterado" })).toBeDisabled();
    await expect(loginLink(page)).toBeVisible();
    await expect(page.locator("[data-sonner-toast]")).toHaveCount(0, { timeout: 500 });
  });

  test("falha de rede mostra a mensagem de conexão e deixa confirmar de novo", async ({
    page,
  }) => {
    await page.route(
      (url) => url.pathname === CONFIRM_PATH,
      (route) => route.abort("failed"),
    );

    await page.goto(linkFor(EMAIL_CHANGE_TOKENS.valid));
    await confirmButton(page).click();

    await expect(page.getByRole("alert").filter({ hasText: "conexão" })).toBeVisible();
    await expect(confirmButton(page)).toBeEnabled();
  });

  test("erro 500 mostra a mensagem genérica, nunca o texto do servidor", async ({ page }) => {
    const serverText = "SQLSTATE[08006] conexão recusada";
    await answerConfirmWith(page, 500, apiError("SERVER_ERROR", serverText));

    await page.goto(linkFor(EMAIL_CHANGE_TOKENS.valid));
    await confirmButton(page).click();

    await expect(page.getByRole("alert").filter({ hasText: "Tente novamente" })).toBeVisible();
    await expect(page.getByText(serverText)).toHaveCount(0);
  });
});
