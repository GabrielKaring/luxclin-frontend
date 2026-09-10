import { expect, test } from "@playwright/test";
import { apiError, mockProxy } from "./fixtures/proxy-mock";
import { INVITE_TOKEN } from "./stub/fixtures";


const INVITE = `/set-password?token=${INVITE_TOKEN}&email=novo%40luxclin.app.br`;

const SENHA_VALIDA = "batatinhA123#";

// Mensagens da política de senha, iguais às que o backend devolve.
const ERRO_MINIMO = "O campo senha deve ter ao menos 8 caracteres.";
const ERRO_MAIUSCULA_MINUSCULA =
  "A senha deve conter ao menos uma letra maiúscula e uma minúscula.";
const ERRO_NUMERO = "A senha deve conter ao menos um número.";
const ERRO_SIMBOLO = "A senha deve conter ao menos um símbolo.";
const ERRO_LONGA_DEMAIS =
  "A senha é longa demais. O limite é de 72 bytes — letras com acento e emojis contam mais de um.";

const ERROS_DA_POLITICA = [
  ERRO_MINIMO,
  ERRO_MAIUSCULA_MINUSCULA,
  ERRO_NUMERO,
  ERRO_SIMBOLO,
  ERRO_LONGA_DEMAIS,
];

// "Aa1#" (4 bytes) + "é" (2 bytes cada): o acento é o que separa caracteres de bytes.
const SENHA_72_BYTES = `Aa1#${"é".repeat(34)}`;
const SENHA_73_BYTES = `${SENHA_72_BYTES}b`;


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
    await page.goto(`/set-password?token=${INVITE_TOKEN}`);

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

    // As regras aparecem antes de errar, e o campo de senha as anuncia.
    const dica = page.getByText(
      "Ao menos 8 caracteres, com letra maiúscula, minúscula, número e símbolo.",
    );
    await expect.soft(dica).toBeVisible();
    await expect.soft(page.getByLabel("Nova senha")).toHaveAttribute(
      "aria-describedby",
      "password-hint",
    );
    await expect.soft(dica).toHaveAttribute("id", "password-hint");
  });
});

// ---------------------------------------------------------------------------
// Validação client-side (RHF + Zod)
// ---------------------------------------------------------------------------

test.describe("form de ativação — validação client-side", () => {
  test("cada regra que falta na senha é recusada com o seu próprio motivo", async ({
    page,
  }) => {
    // Sem handler: qualquer requisição ao BFF aborta — se o form chamasse a API
    // com uma senha reprovada, o teste falharia pelo toast de erro.
    await mockProxy(page, {});
    await page.goto(INVITE);

    const senha = page.getByLabel("Nova senha");
    const confirmacao = page.getByLabel("Confirmar senha");
    const ativar = page.getByRole("button", { name: "Ativar conta" });

    const recusas: { valor: string; motivo: string }[] = [
      { valor: "aB3#567", motivo: ERRO_MINIMO },
      { valor: "batatinha123#", motivo: ERRO_MAIUSCULA_MINUSCULA },
      { valor: "BATATINHA123#", motivo: ERRO_MAIUSCULA_MINUSCULA },
      { valor: "batatinhAAAA#", motivo: ERRO_NUMERO },
      { valor: "batatinhA1234", motivo: ERRO_SIMBOLO },
      { valor: SENHA_73_BYTES, motivo: ERRO_LONGA_DEMAIS },
    ];

    for (const { valor, motivo } of recusas) {
      await senha.fill(valor);
      await confirmacao.fill(valor);
      await ativar.click();

      await expect(page.getByText(motivo), `senha "${valor}"`).toBeVisible();
      for (const outro of ERROS_DA_POLITICA.filter((texto) => texto !== motivo)) {
        await expect
          .soft(page.getByText(outro), `senha "${valor}" não devia acusar: ${outro}`)
          .toHaveCount(0);
      }
      await expect.soft(page).toHaveURL(/\/set-password/);
    }

    // Satisfazendo todas as regras, o form deixa de reclamar e conclui.
    await senha.fill(SENHA_VALIDA);
    await confirmacao.fill(SENHA_VALIDA);
    for (const texto of ERROS_DA_POLITICA) {
      await expect.soft(page.getByText(texto)).toHaveCount(0);
    }
  });

  test("senha no limite de 72 bytes passa, e um byte além é recusado", async ({
    page,
  }) => {
    // 39 caracteres, 73 bytes: contar caracteres deixaria passar o que o hash trunca.
    expect(SENHA_73_BYTES.length).toBeLessThan(72);

    await page.goto(INVITE);

    await page.getByLabel("Nova senha").fill(SENHA_73_BYTES);
    await page.getByLabel("Confirmar senha").fill(SENHA_73_BYTES);
    await page.getByRole("button", { name: "Ativar conta" }).click();

    await expect(page.getByText(ERRO_LONGA_DEMAIS)).toBeVisible();
    await expect.soft(page).toHaveURL(/\/set-password/);

    await page.getByLabel("Nova senha").fill(SENHA_72_BYTES);
    await page.getByLabel("Confirmar senha").fill(SENHA_72_BYTES);
    await page.getByRole("button", { name: "Ativar conta" }).click();

    await expect(page).toHaveURL(/\/login$/);
  });

  test("confirmação divergente exibe o erro do refine e não o da política", async ({
    page,
  }) => {
    await page.goto(INVITE);

    await page.getByLabel("Nova senha").fill(SENHA_VALIDA);
    await page.getByLabel("Confirmar senha").fill("batatinhA456#");
    await page.getByRole("button", { name: "Ativar conta" }).click();

    await expect(page.getByText("As senhas não coincidem.")).toBeVisible();
    // A senha em si cumpre a política => nenhum erro dela deve aparecer.
    for (const texto of ERROS_DA_POLITICA) {
      await expect.soft(page.getByText(texto)).toHaveCount(0);
    }
  });

  test("submeter vazio reprova nos dois campos antes de chamar a API", async ({
    page,
  }) => {
    await mockProxy(page, {});
    await page.goto(INVITE);

    await page.getByRole("button", { name: "Ativar conta" }).click();

    await expect(page.getByText(ERRO_MINIMO)).toBeVisible();
    await expect.soft(page.getByText("Confirme a senha")).toBeVisible();
    await expect.soft(page.getByText("As senhas não coincidem.")).toHaveCount(0);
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

    await page.getByLabel("Nova senha").fill(SENHA_VALIDA);
    await page.getByLabel("Confirmar senha").fill(SENHA_VALIDA);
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
          body: JSON.stringify({ message: "Senha definida com sucesso." }),
        });
      },
    });

    await page.goto(INVITE);
    await page.getByLabel("Nova senha").fill(SENHA_VALIDA);
    await page.getByLabel("Confirmar senha").fill(SENHA_VALIDA);
    await page.getByRole("button", { name: "Ativar conta" }).click();

    await expect(page).toHaveURL(/\/login$/);
    expect(payload).toEqual({
      token: INVITE_TOKEN,
      email: "novo@luxclin.app.br",
      password: SENHA_VALIDA,
      password_confirmation: SENHA_VALIDA,
    });
  });
});

// ---------------------------------------------------------------------------
// Recusa do backend — override client-side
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
    await page.getByLabel("Nova senha").fill(SENHA_VALIDA);
    await page.getByLabel("Confirmar senha").fill(SENHA_VALIDA);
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
    await page.getByLabel("Nova senha").fill(SENHA_VALIDA);
    await page.getByLabel("Confirmar senha").fill(SENHA_VALIDA);
    await page.getByRole("button", { name: "Ativar conta" }).click();

    await expect(
      page.getByText("A senha já foi usada anteriormente."),
    ).toBeVisible();
  });

  test("excesso de tentativas anuncia a espera em vez de condenar o convite", async ({
    page,
  }) => {
    await mockProxy(page, {
      "POST api/v1/auth/set-password": {
        status: 429,
        headers: { "Retry-After": "45" },
        body: apiError("TOO_MANY_REQUESTS", "Muitas tentativas."),
      },
    });

    await page.goto(INVITE);
    await page.getByLabel("Nova senha").fill(SENHA_VALIDA);
    await page.getByLabel("Confirmar senha").fill(SENHA_VALIDA);
    await page.getByRole("button", { name: "Ativar conta" }).click();

    await expect(
      page.getByText("Muitas tentativas. Aguarde 45 segundos antes de tentar de novo."),
    ).toBeVisible();
    await expect
      .soft(page.getByText("Link inválido ou expirado."), "convite vivo dado como morto")
      .toHaveCount(0);
    await expect.soft(page.getByRole("button", { name: "Ativar conta" })).toBeEnabled();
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
    await page.getByLabel("Nova senha").fill(SENHA_VALIDA);
    await page.getByLabel("Confirmar senha").fill(SENHA_VALIDA);
    await page.getByRole("button", { name: "Ativar conta" }).click();

    await expect(page.getByText("Link inválido ou expirado.")).toBeVisible();
  });
});
