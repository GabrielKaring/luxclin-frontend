import { randomUUID } from "node:crypto";
import { expect, test, type BrowserContext, type Locator, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { apiError } from "./fixtures/proxy-mock";
import { SEED_PASSWORD, USERS, type Role } from "./stub/fixtures";

const EMAIL_CHANGE_PATH = "/api/proxy/api/v1/me/email-change";

const RESEND_PATH = `${EMAIL_CHANGE_PATH}/resend`;

const ME_PATH = "/api/proxy/api/v1/me";

const NEW_EMAIL = "novo.endereco@luxclin.app.br";

const OTHER_EMAIL = "outro.endereco@luxclin.app.br";

async function openSecurity(page: Page, context: BrowserContext, role: Role): Promise<void> {
  await seedAuth(context, { role, session: randomUUID() });
  await page.goto("/settings?section=security");
}

function emailForm(page: Page): Locator {
  return page.locator("form").filter({ has: page.getByLabel("Novo e-mail") });
}

async function requestChange(page: Page, email: string, password = SEED_PASSWORD): Promise<void> {
  const form = emailForm(page);
  await form.getByLabel("Novo e-mail").fill(email);
  await form.getByLabel("Senha atual").fill(password);
  await form.getByRole("button", { name: "Pedir troca de e-mail" }).click();
}

function pendingNotice(page: Page, email: string): Locator {
  return page.getByText(`Aguardando confirmação em ${email}`);
}

const LOAD_FAILED = "Não foi possível carregar o seu e-mail";

const REFRESH_FAILED = "Não foi possível atualizar o seu e-mail";

const FORM_HINT = /invalida o link enviado antes|a troca só vale depois que você clicar/;

async function failMe(page: Page): Promise<void> {
  await page.route(
    (url) => url.pathname === ME_PATH,
    (route) =>
      route.request().method() === "GET"
        ? route.fulfill({
            status: 500,
            contentType: "application/json",
            body: JSON.stringify(apiError("SERVER_ERROR", "Erro interno.")),
          })
        : route.fallback(),
  );
}

function toasts(page: Page): Locator {
  return page.locator("[data-sonner-toast]");
}

async function failNext(
  page: Page,
  path: string,
  response: { status: number; body: unknown; headers?: Record<string, string> },
  times?: number,
): Promise<void> {
  await page.route(
    (url) => url.pathname === path,
    (route) =>
      route.request().method() === "POST"
        ? route.fulfill({
            status: response.status,
            contentType: "application/json",
            headers: response.headers,
            body: JSON.stringify(response.body),
          })
        : route.fallback(),
    { times },
  );
}

async function servePendingUntilResend(page: Page, pending: string): Promise<void> {
  let resent = false;
  page.on("request", (request) => {
    if (new URL(request.url()).pathname === RESEND_PATH) resent = true;
  });

  await page.route(
    (url) => url.pathname === ME_PATH,
    async (route) => {
      if (resent) return route.fallback();
      const response = await route.fetch();
      const payload = (await response.json()) as { data: Record<string, unknown> };
      await route.fulfill({
        response,
        json: { data: { ...payload.data, pending_email: pending } },
      });
    },
  );
}

test.describe("configurações — e-mail de acesso", () => {
  test("recepcionista vê o e-mail atual acima da troca de senha e, ao pedir a troca, o pendente aparece sem recarregar", async ({
    page,
    context,
  }) => {
    const sent: unknown[] = [];
    page.on("request", (request) => {
      if (request.method() !== "POST") return;
      if (new URL(request.url()).pathname !== EMAIL_CHANGE_PATH) return;
      sent.push(request.postDataJSON());
    });
    await openSecurity(page, context, "receptionist");

    const title = page.getByText("E-mail de acesso", { exact: true });
    await expect(page.getByText(USERS.receptionist.email, { exact: true })).toBeVisible();
    const titleTop = (await title.boundingBox())?.y ?? Infinity;
    const passwordTop =
      (await page.getByRole("heading", { name: "Trocar minha senha" }).boundingBox())?.y ?? -1;
    expect.soft(titleTop).toBeLessThan(passwordTop);

    await requestChange(page, NEW_EMAIL);

    await expect(pendingNotice(page, NEW_EMAIL)).toBeVisible();
    await expect.soft(toasts(page).filter({ hasText: NEW_EMAIL })).toBeVisible();
    await expect.soft(emailForm(page).getByLabel("Novo e-mail")).toHaveValue("");
    await expect.soft(emailForm(page).getByLabel("Senha atual")).toHaveValue("");
    expect(sent).toEqual([{ email: NEW_EMAIL, current_password: SEED_PASSWORD }]);
  });

  test("pedir de novo com um pendente troca o endereço exibido, e o reenvio confirma por aviso", async ({
    page,
    context,
  }) => {
    await openSecurity(page, context, "admin");

    await requestChange(page, NEW_EMAIL);
    await expect(pendingNotice(page, NEW_EMAIL)).toBeVisible();

    await requestChange(page, OTHER_EMAIL);
    await expect(pendingNotice(page, OTHER_EMAIL)).toBeVisible();
    await expect(pendingNotice(page, NEW_EMAIL)).toHaveCount(0);

    await page.getByRole("button", { name: "Reenviar link" }).click();
    await expect(
      toasts(page).filter({ hasText: /reenvi/i }).filter({ hasText: OTHER_EMAIL }),
    ).toBeVisible();
  });

  test("o 422 do servidor aparece no campo que ele aponta", async ({ page, context }) => {
    await openSecurity(page, context, "owner");
    const form = emailForm(page);

    await requestChange(page, USERS.owner.email);
    await expect(form.getByText("O novo e-mail é igual ao atual.")).toBeVisible();
    await expect.soft(form.getByLabel("Novo e-mail")).toHaveAttribute("aria-invalid", "true");
    await expect.soft(form.getByLabel("Senha atual")).toHaveAttribute("aria-invalid", "false");

    await requestChange(page, NEW_EMAIL, "senha-errada");
    await expect(form.getByText("A senha atual está incorreta.")).toBeVisible();
    await expect.soft(form.getByLabel("Senha atual")).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByText(/Aguardando confirmação/)).toHaveCount(0);
  });

  const generalFailures = [
    {
      name: "422 sem campo conhecido mostra a mensagem do servidor",
      status: 422,
      code: "VALIDATION_ERROR",
      serverMessage: "O pedido não pôde ser validado.",
      shown: /O pedido não pôde ser validado\./,
    },
    {
      name: "500 mostra a mensagem genérica, nunca o texto do servidor",
      status: 500,
      code: "SERVER_ERROR",
      serverMessage: "SQLSTATE[08006] conexão recusada",
      shown: /Tente novamente/,
    },
    {
      name: "falha de rede mostra a mensagem de conexão",
      status: 0,
      code: "",
      serverMessage: "",
      shown: /conexão/,
    },
  ];

  for (const failure of generalFailures) {
    test(`pedido de troca: ${failure.name}, como erro geral do formulário`, async ({
      page,
      context,
    }) => {
      if (failure.status === 0) {
        await page.route(
          (url) => url.pathname === EMAIL_CHANGE_PATH,
          (route) => (route.request().method() === "POST" ? route.abort("failed") : route.fallback()),
        );
      } else {
        await failNext(page, EMAIL_CHANGE_PATH, {
          status: failure.status,
          body: apiError(failure.code, failure.serverMessage, {
            request: ["Pedido inválido."],
          }),
        });
      }
      await openSecurity(page, context, "admin");
      const form = emailForm(page);

      await requestChange(page, NEW_EMAIL);

      await expect(form.getByRole("alert")).toHaveText(failure.shown);
      if (failure.status === 500) {
        await expect.soft(form.getByText(failure.serverMessage)).toHaveCount(0);
      }
      await expect.soft(form.getByLabel("Novo e-mail")).toHaveAttribute("aria-invalid", "false");
      await expect.soft(form.getByLabel("Senha atual")).toHaveAttribute("aria-invalid", "false");
    });
  }

  test("429 no pedido mostra a espera em contagem e libera o botão quando ela acaba", async ({
    page,
    context,
  }) => {
    await failNext(page, EMAIL_CHANGE_PATH, {
      status: 429,
      headers: { "Retry-After": "3" },
      body: apiError("TOO_MANY_REQUESTS", "Muitas tentativas."),
    });
    await openSecurity(page, context, "admin");
    const form = emailForm(page);
    const submit = form.getByRole("button", { name: "Pedir troca de e-mail" });

    await requestChange(page, NEW_EMAIL);

    await expect(form.getByText(/3 segundos/)).toBeVisible();
    await expect(submit).toBeDisabled();
    await expect(submit).toBeEnabled({ timeout: 8_000 });
    await expect(form.getByText(/segundos?\./)).toHaveCount(0);
    await expect(form.getByText("Você já pode tentar novamente.")).toHaveAttribute(
      "aria-live",
      "polite",
    );
  });

  test("409 no reenvio avisa com a mensagem do servidor e o pendente some", async ({
    page,
    context,
  }) => {
    await servePendingUntilResend(page, NEW_EMAIL);
    await openSecurity(page, context, "admin");
    await expect(pendingNotice(page, NEW_EMAIL)).toBeVisible();

    await page.getByRole("button", { name: "Reenviar link" }).click();

    await expect(toasts(page).filter({ hasText: "Não há troca de e-mail pendente." })).toBeVisible();
    await expect(pendingNotice(page, NEW_EMAIL)).toHaveCount(0);
  });

  test("429 no reenvio conta no botão sem aviso flutuante, ao liberar avisa que já pode tentar, e o reenvio seguinte tira o aviso", async ({
    page,
    context,
  }) => {
    await failNext(
      page,
      RESEND_PATH,
      {
        status: 429,
        headers: { "Retry-After": "3" },
        body: apiError("TOO_MANY_REQUESTS", "Muitas tentativas."),
      },
      1,
    );
    await openSecurity(page, context, "admin");
    await requestChange(page, NEW_EMAIL);
    await expect(pendingNotice(page, NEW_EMAIL)).toBeVisible();
    const throttleNotice = page.getByText("Muitas tentativas seguidas. Aguarde para tentar de novo.");

    await page.getByRole("button", { name: "Reenviar link" }).click();

    await expect(page.getByRole("button", { name: "Reenviar em 3 segundos" })).toBeDisabled();
    await expect(throttleNotice).toBeVisible();
    await expect(toasts(page).filter({ hasText: /Muitas|Aguarde/ })).toHaveCount(0, {
      timeout: 500,
    });
    await expect(page.getByRole("button", { name: "Reenviar link" })).toBeEnabled({
      timeout: 8_000,
    });
    await expect(throttleNotice).toBeVisible();
    await expect(page.getByText("Você já pode tentar novamente.")).toHaveAttribute(
      "aria-live",
      "polite",
    );

    await page.getByRole("button", { name: "Reenviar link" }).click();

    await expect(toasts(page).filter({ hasText: /reenvi/i })).toBeVisible();
    await expect(throttleNotice).toHaveCount(0);
  });

  test("se o /me falha ao atualizar depois do pedido, o e-mail atual continua na tela com o aviso de atualização", async ({
    page,
    context,
  }) => {
    await openSecurity(page, context, "admin");
    await expect(page.getByText(USERS.admin.email, { exact: true })).toBeVisible();
    await failMe(page);

    await requestChange(page, NEW_EMAIL);

    await expect(page.getByText(REFRESH_FAILED)).toBeVisible({ timeout: 8_000 });
    await expect(page.getByText(USERS.admin.email, { exact: true })).toBeVisible();
    await expect(page.getByText(LOAD_FAILED)).toHaveCount(0);
  });

  test("se o /me falha na primeira carga, mostra só o erro de carga, sem o aviso de atualização nem a dica do formulário", async ({
    page,
    context,
  }) => {
    await failMe(page);
    await openSecurity(page, context, "admin");

    await expect(page.getByText(LOAD_FAILED)).toBeVisible({ timeout: 8_000 });
    await expect(page.getByText(REFRESH_FAILED)).toHaveCount(0);
    await expect(emailForm(page).getByText(FORM_HINT)).toHaveCount(0);
  });
});
