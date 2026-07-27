import { expect, test } from "@playwright/test";
import { apiError, mockProxy } from "./fixtures/proxy-mock";


const INVITE = "/set-password?token=convite-e2e&email=novo%40luxclin.dev";


test.describe("link de convite inválido", () => {
  test("acessar sem token nem e-mail exibe o aviso e não renderiza o form", async ({
    page,
  }) => {
    await page.goto("/set-password");

    await expect(
      page.getByText("Link inválido. Solicite um novo convite."),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Ativar conta" })).toHaveCount(
      0,
    );
  });

  test("token presente mas e-mail ausente também bloqueia o form", async ({
    page,
  }) => {
    // A guarda exige AMBOS: `if (!token || !email)`.
    await page.goto("/set-password?token=convite-e2e");

    await expect(
      page.getByText("Link inválido. Solicite um novo convite."),
    ).toBeVisible();
    await expect(page.getByLabel("Nova senha")).toHaveCount(0);
  });

  test("link completo renderiza o form de definição de senha", async ({
    page,
  }) => {
    await page.goto(INVITE);

    await expect(page.getByRole("heading", { name: "Definir senha" })).toBeVisible();
    await expect(page.getByLabel("Nova senha")).toBeVisible();
    await expect(page.getByLabel("Confirmar senha")).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Validação client-side (RHF + Zod)
// ---------------------------------------------------------------------------

test.describe("form de ativação — validação client-side", () => {
  test("senha com menos de 8 caracteres exibe o erro de mínimo", async ({
    page,
  }) => {
    await page.goto(INVITE);

    await page.getByLabel("Nova senha").fill("1234567");
    await page.getByLabel("Confirmar senha").fill("1234567");
    await page.getByRole("button", { name: "Ativar conta" }).click();

    await expect(
      page.getByText("A senha deve ter pelo menos 8 caracteres."),
    ).toBeVisible();
    // Reprovando no schema, o submit não avança: continua em /set-password.
    await expect(page).toHaveURL(/\/set-password/);
  });

  test("confirmação divergente exibe o erro do refine e não o de mínimo", async ({
    page,
  }) => {
    await page.goto(INVITE);

    await page.getByLabel("Nova senha").fill("senhaSegura123");
    await page.getByLabel("Confirmar senha").fill("senhaDiferente123");
    await page.getByRole("button", { name: "Ativar conta" }).click();

    await expect(page.getByText("As senhas não coincidem.")).toBeVisible();
    // Ambas têm >= 8 caracteres => o erro de mínimo não deve aparecer.
    await expect(
      page.getByText("A senha deve ter pelo menos 8 caracteres."),
    ).toHaveCount(0);
  });

  test("submeter vazio reprova nos dois campos antes de chamar a API", async ({
    page,
  }) => {
    // Sem handler: qualquer requisição ao BFF aborta — se o form chamasse a
    // API com o payload vazio, o teste falharia pelo toast de erro.
    await mockProxy(page, {});
    await page.goto(INVITE);

    await page.getByRole("button", { name: "Ativar conta" }).click();

    await expect(
      page.getByText("A senha deve ter pelo menos 8 caracteres."),
    ).toBeVisible();
    await expect(page.getByText("As senhas não coincidem.")).toHaveCount(0);
  });
});

// ---------------------------------------------------------------------------
// Ativação com sucesso — POST no stub, toast e redirect para /login
// ---------------------------------------------------------------------------

test.describe("ativação com sucesso", () => {
  test("senha válida ativa a conta e leva para a tela de login", async ({
    page,
  }) => {
    await page.goto(INVITE);

    await page.getByLabel("Nova senha").fill("senhaSegura123");
    await page.getByLabel("Confirmar senha").fill("senhaSegura123");
    await page.getByRole("button", { name: "Ativar conta" }).click();

    await expect(
      page.getByText("Senha definida com sucesso! Faça login."),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
  });

  test("o payload enviado carrega token, e-mail e a confirmação de senha", async ({
    page,
  }) => {
    let payload: Record<string, unknown> = {};

    await mockProxy(page, {
      "POST api/v1/auth/set-password": async (route) => {
        payload = JSON.parse(route.request().postData() ?? "{}");
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ data: { activated: true } }),
        });
      },
    });

    await page.goto(INVITE);
    await page.getByLabel("Nova senha").fill("senhaSegura123");
    await page.getByLabel("Confirmar senha").fill("senhaSegura123");
    await page.getByRole("button", { name: "Ativar conta" }).click();

    await expect(page).toHaveURL(/\/login$/);
    expect(payload).toEqual({
      token: "convite-e2e",
      email: "novo@luxclin.dev",
      password: "senhaSegura123",
      password_confirmation: "senhaSegura123",
    });
  });
});

// ---------------------------------------------------------------------------
// Recusa do backend — override client-side (o stub aceita qualquer convite)
// ---------------------------------------------------------------------------

test.describe("ativação recusada pelo backend", () => {
  test("token expirado exibe a mensagem do erro e mantém o usuário na tela", async ({
    page,
  }) => {
    await mockProxy(page, {
      "POST api/v1/auth/set-password": {
        status: 422,
        body: apiError("INVALID_TOKEN", "Convite expirado. Solicite um novo."),
      },
    });

    await page.goto(INVITE);
    await page.getByLabel("Nova senha").fill("senhaSegura123");
    await page.getByLabel("Confirmar senha").fill("senhaSegura123");
    await page.getByRole("button", { name: "Ativar conta" }).click();

    await expect(page.getByText("Convite expirado. Solicite um novo.")).toBeVisible();
    await expect(page).toHaveURL(/\/set-password/);
  });

  test("erro de validação por campo exibe a mensagem de `details`", async ({
    page,
  }) => {
    // parseApiError dá precedência a `details` sobre `message`.
    await mockProxy(page, {
      "POST api/v1/auth/set-password": {
        status: 422,
        body: apiError("VALIDATION_ERROR", "Os dados informados são inválidos.", {
          password: ["A senha já foi usada anteriormente."],
        }),
      },
    });

    await page.goto(INVITE);
    await page.getByLabel("Nova senha").fill("senhaSegura123");
    await page.getByLabel("Confirmar senha").fill("senhaSegura123");
    await page.getByRole("button", { name: "Ativar conta" }).click();

    await expect(
      page.getByText("A senha já foi usada anteriormente."),
    ).toBeVisible();
  });

  test("resposta de erro sem corpo cai no fallback do formulário", async ({
    page,
  }) => {
    await mockProxy(page, {
      "POST api/v1/auth/set-password": async (route) => {
        // Corpo não-JSON: o `.catch(() => ({}))` do form entra em ação.
        await route.fulfill({ status: 500, contentType: "text/html", body: "<html></html>" });
      },
    });

    await page.goto(INVITE);
    await page.getByLabel("Nova senha").fill("senhaSegura123");
    await page.getByLabel("Confirmar senha").fill("senhaSegura123");
    await page.getByRole("button", { name: "Ativar conta" }).click();

    await expect(page.getByText("Link inválido ou expirado.")).toBeVisible();
  });
});
