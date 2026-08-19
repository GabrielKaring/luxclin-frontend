import { expect, test, type Page } from "@playwright/test";
import { seedOnboardingAuth } from "./fixtures/auth";
import { apiError, mockProxy } from "./fixtures/proxy-mock";

const CLINIC_TITLE = "Sua clínica";
const PREFERENCES_TITLE = "Preferências";

const CNPJ_DIGITS = "12345678000190";
const CNPJ_SHOWN = "12.345.678/0001-90";

const CLINIC = {
  legal_name: "Clínica Bem Estar LTDA",
  phone: "41988224455",
  zip_code: "80010000",
  street: "Rua das Flores",
  number: "120",
  complement: "Sala 42",
  district: "Centro",
  city: "Curitiba",
  state: "PR",
};

const digitsOf = (value: unknown): string => String(value ?? "").replace(/\D/g, "");

function stepRequests(page: Page): () => { path: string; payload: Record<string, unknown> }[] {
  const calls: { path: string; payload: Record<string, unknown> }[] = [];
  page.on("request", (request) => {
    const match = /\/api\/proxy\/api\/v1\/onboarding\/(clinic|preferences)$/.exec(request.url());
    if (!match) return;
    calls.push({ path: match[1], payload: JSON.parse(request.postData() ?? "{}") });
  });
  return () => calls;
}

async function fillClinic(page: Page, overrides: Partial<typeof CLINIC> = {}): Promise<void> {
  const values = { ...CLINIC, ...overrides };

  await page.getByLabel("Razão social").fill(values.legal_name);
  await page.getByLabel("Telefone").fill(values.phone);
  await page.getByLabel("CEP").fill(values.zip_code);
  await page.getByLabel("Logradouro").fill(values.street);
  await page.getByLabel("Número").fill(values.number);
  await page.getByLabel("Complemento").fill(values.complement);
  await page.getByLabel("Bairro").fill(values.district);
  await page.getByLabel("Cidade").fill(values.city);
  await page.getByLabel("Estado").click();
  await page.getByRole("option", { name: values.state, exact: true }).click();
}

test("o dono retomado no cadastro da clínica vê o CNPJ formatado, e sem campo para editá-lo", async ({
  page,
  context,
}) => {
  await seedOnboardingAuth(context, { step: "clinic_setup", tag: "aterrissa-clinica" });

  await page.goto("/onboarding");

  await expect(page.getByRole("heading", { name: CLINIC_TITLE, level: 2 })).toBeVisible();
  await expect.soft(page.getByText("Passo 3 de 4")).toBeVisible();
  await expect.soft(page.getByText(CNPJ_SHOWN)).toBeVisible();
  // Nem cru, nem escondido num campo: o CNPJ não é do dono para mudar aqui.
  await expect.soft(page.getByText(CNPJ_DIGITS)).toHaveCount(0);
  const editable = await page
    .locator("input")
    .evaluateAll((nodes) => nodes.map((node) => (node as HTMLInputElement).value));
  expect.soft(editable.filter((value) => digitsOf(value).includes(CNPJ_DIGITS))).toEqual([]);
  // Os dados pessoais já gravados não voltam a ser pedidos.
  await expect.soft(page.getByLabel("CPF")).toHaveCount(0);
  await expect.soft(page.getByLabel("Razão social")).toBeVisible();
});

test("CNPJ com letras é exibido inteiro, sem perder os caracteres não numéricos", async ({
  page,
  context,
}) => {
  // O CNPJ é alfanumérico desde julho de 2026: só os dois verificadores no fim
  // continuam numéricos. Conferir a clínica é a única função deste bloco, então
  // uma letra descartada mostraria ao dono um documento que não é o dele.
  await seedOnboardingAuth(context, {
    step: "clinic_setup",
    tag: "cnpj-alfanumerico",
    document: "12ABC34501DE35",
  });

  await page.goto("/onboarding");

  await expect(page.getByRole("heading", { name: CLINIC_TITLE, level: 2 })).toBeVisible();
  await expect.soft(page.getByText("12.ABC.345/01DE-35")).toBeVisible();
  await expect.soft(page.getByText("12ABC34501DE35")).toHaveCount(0);
  // O que sobraria de filtrar por dígito: outro documento, com a forma certa.
  await expect.soft(page.getByText("12.345.013/5")).toHaveCount(0);
});

test("documento que não tem forma de CNPJ aparece como veio, e o passo segue utilizável", async ({
  page,
  context,
}) => {
  await seedOnboardingAuth(context, {
    step: "clinic_setup",
    tag: "cnpj-fora-de-forma",
    document: "12345",
  });
  const sent = stepRequests(page);

  await page.goto("/onboarding");

  // Mascarar o que não é CNPJ inventaria um documento; exibir cru deixa o dono
  // ver que o cadastro da compra veio incompleto.
  await expect(page.getByText("12345", { exact: true })).toBeVisible();

  await fillClinic(page);
  await page.getByRole("button", { name: "Continuar" }).click();

  await expect(page.getByRole("heading", { name: PREFERENCES_TITLE, level: 2 })).toBeVisible();
  expect.soft(sent().map((call) => call.path)).toEqual(["clinic"]);
});

test("clínica sem CNPJ no cadastro abre o passo inteiro, sem bloco vazio", async ({
  page,
  context,
}) => {
  await seedOnboardingAuth(context, {
    step: "clinic_setup",
    tag: "clinica-sem-cnpj",
    document: null,
  });
  const sent = stepRequests(page);

  await page.goto("/onboarding");

  await expect(page.getByRole("heading", { name: CLINIC_TITLE, level: 2 })).toBeVisible();
  await expect.soft(page.getByText("CNPJ")).toHaveCount(0);

  // A ausência do CNPJ não trava o passo: o dono ainda consegue concluí-lo.
  await fillClinic(page);
  await page.getByRole("button", { name: "Continuar" }).click();

  await expect(page.getByRole("heading", { name: PREFERENCES_TITLE, level: 2 })).toBeVisible();
  expect.soft(sent().map((call) => call.path)).toEqual(["clinic"]);
});

test("gravar a clínica leva às preferências e recarregar mantém o avanço", async ({
  page,
  context,
}) => {
  await seedOnboardingAuth(context, { step: "clinic_setup", tag: "grava-clinica" });
  const sent = stepRequests(page);

  await page.goto("/onboarding");
  await fillClinic(page);

  // A máscara é da tela; o CEP entra só com dígitos e sai formatado.
  await expect.soft(page.getByLabel("CEP")).toHaveValue("80010-000");
  await expect.soft(page.getByLabel("Telefone")).toHaveValue("(41) 98822-4455");

  await page.getByRole("button", { name: "Continuar" }).click();

  await expect(page.getByRole("heading", { name: PREFERENCES_TITLE, level: 2 })).toBeVisible();
  await expect.soft(page.getByText("Passo 4 de 4")).toBeVisible();

  const [call] = sent();
  expect.soft(call?.path).toBe("clinic");
  expect.soft(call?.payload).toMatchObject({
    legal_name: CLINIC.legal_name,
    street: CLINIC.street,
    number: CLINIC.number,
    complement: CLINIC.complement,
    district: CLINIC.district,
    city: CLINIC.city,
    state: CLINIC.state,
  });
  // Mascarado ou não, o que o servidor precisa receber são estes dígitos.
  expect.soft(digitsOf(call?.payload.zip_code)).toBe(CLINIC.zip_code);
  expect.soft(digitsOf(call?.payload.phone)).toBe(CLINIC.phone);

  await page.reload();

  await expect(page.getByRole("heading", { name: PREFERENCES_TITLE, level: 2 })).toBeVisible();
  await expect.soft(page.getByRole("heading", { name: CLINIC_TITLE, level: 2 })).toHaveCount(0);
});

test("endereço incompleto e CEP fora do formato não chegam a ser enviados", async ({
  page,
  context,
}) => {
  await seedOnboardingAuth(context, { step: "clinic_setup", tag: "valida-clinica" });
  const sent = stepRequests(page);

  await page.goto("/onboarding");
  await page.getByRole("button", { name: "Continuar" }).click();

  await expect(page.getByText("CEP é obrigatório")).toBeVisible();
  await expect.soft(page.getByText("Razão social deve ter no mínimo 2 caracteres")).toBeVisible();
  await expect.soft(page.getByText("Telefone é obrigatório")).toBeVisible();
  await expect.soft(page.getByText("Logradouro é obrigatório")).toBeVisible();
  await expect.soft(page.getByText("Número é obrigatório")).toBeVisible();
  await expect.soft(page.getByText("Bairro é obrigatório")).toBeVisible();
  await expect.soft(page.getByText("Cidade é obrigatória")).toBeVisible();
  await expect.soft(page.getByText("Selecione o estado")).toBeVisible();
  // Complemento é o único opcional do endereço: em branco não vira erro.
  await expect.soft(page.getByText("Complemento muito longo")).toHaveCount(0);

  await fillClinic(page, { zip_code: "8001", complement: "" });
  await page.getByRole("button", { name: "Continuar" }).click();

  await expect(page.getByText("CEP inválido (use 00000-000)")).toBeVisible();
  await expect.soft(page.getByText("Logradouro é obrigatório")).toHaveCount(0);
  await expect.soft(page.getByText("Passo 3 de 4")).toBeVisible();
  expect(sent()).toEqual([]);
});

test("recusa do servidor no CEP aparece junto do campo, sem adiantar o passo", async ({
  page,
  context,
}) => {
  await seedOnboardingAuth(context, { step: "clinic_setup", tag: "422-cep" });
  await mockProxy(page, {
    "POST api/v1/onboarding/clinic": {
      status: 422,
      body: apiError("VALIDATION_ERROR", "Os dados fornecidos são inválidos.", {
        zip_code: ["O CEP informado não existe."],
      }),
    },
  });

  await page.goto("/onboarding");
  await fillClinic(page);
  await page.getByRole("button", { name: "Continuar" }).click();

  await expect(page.getByText("O CEP informado não existe.")).toBeVisible();
  await expect.soft(page.getByText("Os dados fornecidos são inválidos.")).toHaveCount(0);
  await expect.soft(page.getByText("Passo 3 de 4")).toBeVisible();
  // O que o dono já digitou continua na tela para ser corrigido.
  await expect.soft(page.getByLabel("Cidade")).toHaveValue(CLINIC.city);
  await expect.soft(page.getByRole("button", { name: "Continuar" })).toBeEnabled();
});

test("telefone fixo da clínica é aceito no campo de telefone", async ({ page, context }) => {
  await seedOnboardingAuth(context, { step: "clinic_setup", tag: "telefone-fixo" });
  const sent = stepRequests(page);

  await page.goto("/onboarding");
  // Dez dígitos: o número de mesa que a maioria das clínicas publica.
  await fillClinic(page, { phone: "4133224455" });

  await expect.soft(page.getByLabel("Telefone")).toHaveValue("(41) 3322-4455");

  await page.getByRole("button", { name: "Continuar" }).click();

  await expect(page.getByRole("heading", { name: PREFERENCES_TITLE, level: 2 })).toBeVisible();
  expect.soft(digitsOf(sent()[0]?.payload.phone)).toBe("4133224455");
});
