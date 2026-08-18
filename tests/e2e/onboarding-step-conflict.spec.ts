import { expect, test, type Page } from "@playwright/test";
import { seedOnboardingAuth } from "./fixtures/auth";
import { mockProxy } from "./fixtures/proxy-mock";

/**
 * Gravação de um passo que o servidor recusa com 409. O cadastro pode andar
 * noutro lugar — outra aba, outro navegador — e aí o passo aberto aqui já não é
 * o atual: o dono não tem o que corrigir, e a tela é que precisa se acertar.
 * Conflito de outra natureza continua sendo recado para ele ler.
 */

const PROFILE_TITLE = "Seus dados";
const CLINIC_TITLE = "Sua clínica";
const PREFERENCES_TITLE = "Preferências";
const DONE = "Concluir cadastro";

const STEP_CONFLICT_MESSAGE = "Este não é o passo atual do cadastro.";
const DOCUMENT_CONFLICT_MESSAGE = "Já existe uma clínica cadastrada com este CNPJ.";
const GENERIC_FAILURE = "Não foi possível salvar. Tente de novo.";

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

async function fillProfile(page: Page): Promise<void> {
  await page.getByLabel("Nome completo").fill("Maria Silva");
  await page.getByLabel("CPF").fill("52998224725");
  await page.getByLabel("Telefone").fill("11987654321");
}

async function fillClinic(page: Page): Promise<void> {
  await page.getByLabel("Razão social").fill(CLINIC.legal_name);
  await page.getByLabel("Telefone").fill(CLINIC.phone);
  await page.getByLabel("CEP").fill(CLINIC.zip_code);
  await page.getByLabel("Logradouro").fill(CLINIC.street);
  await page.getByLabel("Número").fill(CLINIC.number);
  await page.getByLabel("Complemento").fill(CLINIC.complement);
  await page.getByLabel("Bairro").fill(CLINIC.district);
  await page.getByLabel("Cidade").fill(CLINIC.city);
  await page.getByLabel("Estado").click();
  await page.getByRole("option", { name: CLINIC.state, exact: true }).click();
}

async function fillPreferences(page: Page): Promise<void> {
  await page.getByLabel("Abre às").click();
  await page.getByRole("option", { name: "08:00", exact: true }).click();
  await page.getByLabel("Fecha às").click();
  await page.getByRole("option", { name: "18:30", exact: true }).click();
}

test("passo enviado fora de ordem troca a tela para o passo real, sem recado de erro", async ({
  page,
  context,
}) => {
  await seedOnboardingAuth(context, {
    step: "profile_setup",
    tag: "conflito-passo-adiante",
    conflict: { conflict: "onboarding_step", realStep: "preferences" },
  });

  await page.goto("/onboarding");
  await fillProfile(page);
  await page.getByRole("button", { name: "Continuar" }).click();

  // O cadastro andou noutro lugar: a tela passa a mostrar onde ele realmente
  // está, em vez de cobrar do dono um dado que já foi gravado.
  await expect(page.getByRole("heading", { name: PREFERENCES_TITLE, level: 2 })).toBeVisible();
  await expect.soft(page.getByText("Passo 4 de 4")).toBeVisible();
  await expect.soft(page.getByRole("heading", { name: PROFILE_TITLE, level: 2 })).toHaveCount(0);
  await expect.soft(page.getByLabel("CPF")).toHaveCount(0);
  // Nada a corrigir, nada a ler: o conflito não vira mensagem na tela.
  await expect.soft(page.getByText(STEP_CONFLICT_MESSAGE)).toHaveCount(0);
  await expect.soft(page.getByText(GENERIC_FAILURE)).toHaveCount(0);
  await expect.soft(page.getByRole("button", { name: DONE })).toBeEnabled();
});

test("cadastro já concluído noutro lugar entrega o dono no painel em vez de recusar o passo", async ({
  page,
  context,
}) => {
  await seedOnboardingAuth(context, {
    step: "preferences",
    tag: "conflito-passo-concluido",
    conflict: { conflict: "onboarding_step", realStep: "completed" },
  });

  await page.goto("/onboarding");
  await fillPreferences(page);
  await page.getByRole("button", { name: DONE }).click();

  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { name: "Dashboard", level: 1 })).toBeVisible();
  await expect.soft(page.getByText(STEP_CONFLICT_MESSAGE)).toHaveCount(0);
});

test("conflito de outra natureza continua sendo erro visível, com o passo intacto", async ({
  page,
  context,
}) => {
  await seedOnboardingAuth(context, {
    step: "clinic_setup",
    tag: "conflito-cnpj",
    conflict: { conflict: "clinic_document" },
  });

  await page.goto("/onboarding");
  await fillClinic(page);
  await page.getByRole("button", { name: "Continuar" }).click();

  // Recarregar não resolveria este: o dono precisa saber por que não gravou.
  await expect(page.getByText(DOCUMENT_CONFLICT_MESSAGE)).toBeVisible();
  await expect.soft(page.getByRole("heading", { name: CLINIC_TITLE, level: 2 })).toBeVisible();
  await expect.soft(page.getByText("Passo 3 de 4")).toBeVisible();
  await expect.soft(page.getByLabel("Cidade")).toHaveValue(CLINIC.city);
  await expect.soft(page.getByRole("button", { name: "Continuar" })).toBeEnabled();
});

test("conflito sem corpo legível avisa em vez de dar o passo por gravado", async ({
  page,
  context,
}) => {
  await seedOnboardingAuth(context, { step: "clinic_setup", tag: "conflito-ilegivel" });
  await mockProxy(page, {
    "POST api/v1/onboarding/clinic": async (route) => {
      await route.fulfill({
        status: 409,
        contentType: "text/html",
        body: "<html><body>409 Conflict</body></html>",
      });
    },
  });

  await page.goto("/onboarding");
  await fillClinic(page);
  await page.getByRole("button", { name: "Continuar" }).click();

  // Sem conseguir ler o motivo, tratar como sucesso silencioso esconderia do
  // dono que o cadastro da clínica não foi gravado.
  await expect(page.getByText(GENERIC_FAILURE)).toBeVisible();
  await expect.soft(page.getByRole("heading", { name: CLINIC_TITLE, level: 2 })).toBeVisible();
  await expect.soft(page.getByText("Passo 3 de 4")).toBeVisible();
  await expect.soft(page.getByLabel("Razão social")).toHaveValue(CLINIC.legal_name);
  await expect.soft(page.getByRole("button", { name: "Continuar" })).toBeEnabled();
});
