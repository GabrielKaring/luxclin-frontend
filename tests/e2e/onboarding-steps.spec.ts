import { expect, test, type Page } from "@playwright/test";
import { seedOnboardingAuth } from "./fixtures/auth";
import { apiError, mockProxy } from "./fixtures/proxy-mock";

/**
 * Cadastro inicial do dono em passos. A sessão é a de um convite já trocado
 * (cadastro pendente) e o passo corrente vem do `/me` — o stub guarda o avanço
 * de cada gravação por sessão, que é o que torna a retomada observável.
 */

const PASSWORD_TITLE = "Defina sua senha";
const PROFILE_TITLE = "Seus dados";

const VALID_PASSWORD = "batatinhA123#";
const PASSWORD_TOO_SHORT = "O campo senha deve ter ao menos 8 caracteres.";

const VALID_CPF = "52998224725";
const VALID_PHONE = "11987654321";

// Requisições de gravação de passo que saíram do navegador, com o corpo enviado.
function stepRequests(page: Page): () => { path: string; body: string }[] {
  const calls: { path: string; body: string }[] = [];
  page.on("request", (request) => {
    const match = /\/api\/proxy\/api\/v1\/onboarding\/(password|profile)$/.exec(request.url());
    if (match) calls.push({ path: match[1], body: request.postData() ?? "" });
  });
  return () => calls;
}

async function fillProfile(
  page: Page,
  values: { name: string; cpf: string; phone: string },
): Promise<void> {
  await page.getByLabel("Nome completo").fill(values.name);
  await page.getByLabel("CPF").fill(values.cpf);
  await page.getByLabel("Telefone").fill(values.phone);
}

test("quem ainda não definiu a senha entra no primeiro passo do cadastro", async ({
  page,
  context,
}) => {
  await seedOnboardingAuth(context, { step: "setting_password", tag: "aterrissa-senha" });

  await page.goto("/onboarding");

  await expect(page.getByRole("heading", { name: PASSWORD_TITLE })).toBeVisible();
  await expect.soft(page.getByText("Passo 1 de 4")).toBeVisible();
  await expect.soft(page.getByLabel("Senha", { exact: true })).toBeVisible();
  await expect.soft(page.getByLabel("Confirmar senha")).toBeVisible();
  // O passo seguinte não fica desenhado por baixo: um passo por vez.
  await expect.soft(page.getByLabel("CPF")).toHaveCount(0);
});

test("o dono retomado em outro passo aterrissa nele, não no começo do cadastro", async ({
  page,
  context,
}) => {
  await seedOnboardingAuth(context, { step: "profile_setup", tag: "aterrissa-perfil" });

  await page.goto("/onboarding");

  await expect(page.getByRole("heading", { name: PROFILE_TITLE, level: 2 })).toBeVisible();
  await expect.soft(page.getByText("Passo 2 de 4")).toBeVisible();
  await expect.soft(page.getByLabel("Nome completo")).toBeVisible();
  await expect.soft(page.getByLabel("CPF")).toBeVisible();
  await expect.soft(page.getByLabel("Telefone")).toBeVisible();
  // Refazer a senha já gravada seria pedir de novo o que o dono acabou de dar.
  await expect.soft(page.locator("input[type=password]")).toHaveCount(0);
  await expect.soft(page.getByRole("heading", { name: PASSWORD_TITLE })).toHaveCount(0);
});

test("passo desconhecido vindo do servidor recomeça o cadastro em vez de quebrar a tela", async ({
  page,
  context,
}) => {
  await seedOnboardingAuth(context, { step: "assinatura_do_contrato", tag: "passo-estranho" });

  await page.goto("/onboarding");

  await expect(page.getByRole("heading", { name: PASSWORD_TITLE })).toBeVisible();
  await expect.soft(page.getByText("Passo 1 de 4")).toBeVisible();
  await expect.soft(page.getByRole("button", { name: "Continuar" })).toBeEnabled();
});

test("gravar a senha leva ao passo seguinte e recarregar a página mantém o avanço", async ({
  page,
  context,
}) => {
  await seedOnboardingAuth(context, { step: "setting_password", tag: "grava-senha" });
  const sent = stepRequests(page);

  await page.goto("/onboarding");
  await page.getByLabel("Senha", { exact: true }).fill(VALID_PASSWORD);
  await page.getByLabel("Confirmar senha").fill(VALID_PASSWORD);
  await page.getByRole("button", { name: "Continuar" }).click();

  await expect(page.getByRole("heading", { name: PROFILE_TITLE, level: 2 })).toBeVisible();
  await expect.soft(page.getByText("Passo 2 de 4")).toBeVisible();
  expect.soft(sent()).toEqual([
    {
      path: "password",
      body: JSON.stringify({
        password: VALID_PASSWORD,
        password_confirmation: VALID_PASSWORD,
      }),
    },
  ]);

  // A retomada é o ponto: quem volta depois não refaz o que já gravou.
  await page.reload();

  await expect(page.getByRole("heading", { name: PROFILE_TITLE, level: 2 })).toBeVisible();
  await expect.soft(page.getByText("Passo 2 de 4")).toBeVisible();
  await expect.soft(page.getByRole("heading", { name: PASSWORD_TITLE })).toHaveCount(0);
});

test("gravar os dados pessoais envia o CPF só com dígitos e adianta o cadastro", async ({
  page,
  context,
}) => {
  await seedOnboardingAuth(context, { step: "profile_setup", tag: "grava-perfil" });
  const sent = stepRequests(page);

  await page.goto("/onboarding");
  await fillProfile(page, { name: "Maria Silva", cpf: VALID_CPF, phone: VALID_PHONE });

  // A máscara é da tela; o que sai para o servidor são os dígitos.
  await expect.soft(page.getByLabel("CPF")).toHaveValue("529.982.247-25");
  await expect.soft(page.getByLabel("Telefone")).toHaveValue("(11) 98765-4321");

  await page.getByRole("button", { name: "Continuar" }).click();

  await expect(page.getByText("Passo 3 de 4")).toBeVisible();
  await expect.soft(page.getByLabel("CPF")).toHaveCount(0);
  expect.soft(sent()).toEqual([
    {
      path: "profile",
      body: JSON.stringify({
        name: "Maria Silva",
        cpf: VALID_CPF,
        phone: "(11) 98765-4321",
      }),
    },
  ]);
});

test("o dono que informa um telefone fixo avança com o número aceito", async ({
  page,
  context,
}) => {
  await seedOnboardingAuth(context, { step: "profile_setup", tag: "perfil-telefone-fixo" });
  const sent = stepRequests(page);

  await page.goto("/onboarding");
  // Dez dígitos: o telefone de mesa é tão informável quanto o celular.
  await fillProfile(page, { name: "Maria Silva", cpf: VALID_CPF, phone: "4133224455" });

  await expect.soft(page.getByLabel("Telefone")).toHaveValue("(41) 3322-4455");

  await page.getByRole("button", { name: "Continuar" }).click();

  await expect(page.getByText("Passo 3 de 4")).toBeVisible();
  expect.soft(sent().map((call) => call.path)).toEqual(["profile"]);
  await expect.soft(page.getByText("Telefone inválido (use (00) 00000-0000)")).toHaveCount(0);
});

test("senha curta ou confirmação divergente não chegam a ser enviadas", async ({
  page,
  context,
}) => {
  await seedOnboardingAuth(context, { step: "setting_password", tag: "valida-senha" });
  const sent = stepRequests(page);

  await page.goto("/onboarding");
  await page.getByRole("button", { name: "Continuar" }).click();

  await expect(page.getByText(PASSWORD_TOO_SHORT)).toBeVisible();
  await expect.soft(page.getByText("Confirme a senha")).toBeVisible();

  await page.getByLabel("Senha", { exact: true }).fill("cuRta1#");
  await page.getByLabel("Confirmar senha").fill("cuRta1#");
  await page.getByRole("button", { name: "Continuar" }).click();

  await expect(page.getByText(PASSWORD_TOO_SHORT)).toBeVisible();

  await page.getByLabel("Senha", { exact: true }).fill(VALID_PASSWORD);
  await page.getByLabel("Confirmar senha").fill("batatinhA456#");
  await page.getByRole("button", { name: "Continuar" }).click();

  await expect(page.getByText("As senhas não conferem")).toBeVisible();
  await expect.soft(page.getByRole("heading", { name: PASSWORD_TITLE })).toBeVisible();
  expect(sent()).toEqual([]);
});

test("nome, CPF e telefone inválidos barram o envio dos dados pessoais", async ({
  page,
  context,
}) => {
  await seedOnboardingAuth(context, { step: "profile_setup", tag: "valida-perfil" });
  const sent = stepRequests(page);

  await page.goto("/onboarding");
  await page.getByRole("button", { name: "Continuar" }).click();

  await expect(page.getByText("Nome deve ter no mínimo 2 caracteres")).toBeVisible();
  await expect.soft(page.getByText("CPF é obrigatório")).toBeVisible();
  await expect.soft(page.getByText("Telefone é obrigatório")).toBeVisible();

  // CPF bem formatado, mas com dígito verificador que não fecha.
  await fillProfile(page, { name: "Maria Silva", cpf: "52998224726", phone: "1198765" });
  await page.getByRole("button", { name: "Continuar" }).click();

  await expect(page.getByText("CPF inválido (dígito verificador)")).toBeVisible();
  await expect.soft(page.getByText("Telefone inválido (use (00) 00000-0000)")).toBeVisible();
  await expect.soft(page.getByText("Nome deve ter no mínimo 2 caracteres")).toHaveCount(0);
  expect(sent()).toEqual([]);
});

test("recusa do servidor por um campo da tela aparece junto do campo", async ({
  page,
  context,
}) => {
  await seedOnboardingAuth(context, { step: "profile_setup", tag: "422-no-campo" });
  await mockProxy(page, {
    "POST api/v1/onboarding/profile": {
      status: 422,
      body: apiError("VALIDATION_ERROR", "Os dados fornecidos são inválidos.", {
        cpf: ["Este CPF já está em uso."],
      }),
    },
  });

  await page.goto("/onboarding");
  await fillProfile(page, { name: "Maria Silva", cpf: VALID_CPF, phone: VALID_PHONE });
  await page.getByRole("button", { name: "Continuar" }).click();

  await expect(page.getByText("Este CPF já está em uso.")).toBeVisible();
  // Mensagem no campo não vira também aviso genérico no topo, nem avança o passo.
  await expect.soft(page.getByText("Os dados fornecidos são inválidos.")).toHaveCount(0);
  await expect.soft(page.getByText("Passo 2 de 4")).toBeVisible();
  await expect.soft(page.getByRole("button", { name: "Continuar" })).toBeEnabled();
});

test("recusa que não cabe em nenhum campo da tela vira aviso, e não some", async ({
  page,
  context,
}) => {
  await seedOnboardingAuth(context, { step: "profile_setup", tag: "422-campo-ausente" });
  let attempt = 0;
  await mockProxy(page, {
    "POST api/v1/onboarding/profile": async (route) => {
      attempt += 1;
      const failure =
        attempt === 1
          ? {
              status: 500,
              body: apiError("SERVER_ERROR", "Não foi possível concluir o cadastro agora."),
            }
          : {
              status: 422,
              body: apiError("VALIDATION_ERROR", "Os dados fornecidos são inválidos.", {
                clinic_name: ["A clínica informada já tem um responsável."],
              }),
            };
      await route.fulfill({
        status: failure.status,
        contentType: "application/json",
        body: JSON.stringify(failure.body),
      });
    },
  });

  await page.goto("/onboarding");
  await fillProfile(page, { name: "Maria Silva", cpf: VALID_CPF, phone: VALID_PHONE });
  await page.getByRole("button", { name: "Continuar" }).click();

  await expect(page.getByText("Não foi possível concluir o cadastro agora.")).toBeVisible();
  await expect.soft(page.getByText("Passo 2 de 4")).toBeVisible();

  await page.getByRole("button", { name: "Continuar" }).click();

  // O 422 aponta para um campo que este formulário não desenha: sem o aviso, a
  // recusa sumiria e o dono ficaria tentando de novo sem saber o motivo.
  await expect(page.getByText("A clínica informada já tem um responsável.")).toBeVisible();
  await expect.soft(page.getByText("Passo 2 de 4")).toBeVisible();
  await expect.soft(page.getByLabel("CPF")).toHaveValue("529.982.247-25");
});
