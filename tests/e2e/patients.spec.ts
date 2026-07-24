import { expect, test } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { mockProxy } from "./fixtures/proxy-mock";
import { IDS } from "./stub/fixtures";

const VALID_CPF = "529.982.247-25";

// ---------------------------------------------------------------------------
// Lista + filtros
// ---------------------------------------------------------------------------

test.describe("clientes — lista", () => {
  test("lista carrega os clientes do stub (ativo e inativo)", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/patients");

    await expect(
      page.getByRole("heading", { name: "Clientes" }),
    ).toBeVisible();
    await expect(page.getByText("Paciente E2E", { exact: true })).toBeVisible();
    await expect(page.getByText("Paciente Inativo E2E")).toBeVisible();
    // O inativo exibe o badge "Inativo".
    await expect(page.getByText("Inativo", { exact: true })).toBeVisible();
  });

  test("filtro 'Ativos' esconde o cliente inativo", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/patients");

    // active=true no stub -> só "Paciente E2E". Exato para não casar "Inativos".
    await page.getByRole("button", { name: "Ativos", exact: true }).click();

    await expect(page.getByText("Paciente E2E", { exact: true })).toBeVisible();
    await expect(page.getByText("Paciente Inativo E2E")).toHaveCount(0);
  });

  test("filtro 'Inativos' mostra apenas o cliente inativo", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/patients");

    await page.getByRole("button", { name: "Inativos", exact: true }).click();

    await expect(page.getByText("Paciente Inativo E2E")).toBeVisible();
    await expect(page.getByText("Paciente E2E", { exact: true })).toHaveCount(0);
  });
});

// ---------------------------------------------------------------------------
// Perfil do cliente
// ---------------------------------------------------------------------------

test.describe("clientes — perfil", () => {
  test("abrir um cliente carrega o perfil com as abas", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    // Navega direto ao perfil (rota /patients/[id]); GET /clients/:id no stub.
    await page.goto(`/patients/${IDS.client}`);

    // ClientProfile: GET /clients/:id (stub devolve CLIENTS[0]).
    await expect(page.getByRole("heading", { name: "Paciente E2E" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "Dados Cadastrais" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "Agendamentos" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "Prontuário" })).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Cadastro de cliente
// ---------------------------------------------------------------------------

test.describe("clientes — cadastro", () => {
  async function fillClientForm(page: import("@playwright/test").Page): Promise<void> {
    await page.getByRole("button", { name: "Novo Cliente" }).first().click();

    await page.getByLabel("Nome completo *").fill("Cliente Novo E2E");
    await page.getByLabel("CPF *").fill(VALID_CPF);
    await page.getByLabel("Data de nascimento *").fill("1990-01-01");
    await page.getByLabel("Telefone *").fill("(48) 99999-9999");

    // Gênero é um Radix Select (trigger id="gender" associado ao Label).
    await page.getByLabel("Gênero *").click();
    await page.getByRole("option", { name: "Feminino" }).click();
  }

  test("preencher e cadastrar exibe o toast de sucesso", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/patients");

    await fillClientForm(page);
    await page.getByRole("button", { name: "Cadastrar cliente" }).click();

    // POST /clients -> 201 no stub -> useCreateClient.onSuccess -> toast.
    await expect(page.getByText("Cliente cadastrado com sucesso.")).toBeVisible();
  });

  test("CPF inválido reprova na validação Zod (pt-BR) e não envia", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/patients");

    await page.getByRole("button", { name: "Novo Cliente" }).first().click();
    await page.getByLabel("Nome completo *").fill("Cliente Novo E2E");
    await page.getByLabel("CPF *").fill("111.111.111-11");
    await page.getByLabel("Data de nascimento *").fill("1990-01-01");
    await page.getByLabel("Telefone *").fill("(48) 99999-9999");
    await page.getByLabel("Gênero *").click();
    await page.getByRole("option", { name: "Feminino" }).click();
    await page.getByRole("button", { name: "Cadastrar cliente" }).click();

    // clientSchema.cpf.refine(isValidCpf) -> mensagem de dígito verificador.
    await expect(page.getByText("CPF inválido (dígito verificador)")).toBeVisible();
    await expect(page.getByText("Cliente cadastrado com sucesso.")).toHaveCount(0);
  });

  test("CPF já cadastrado (409 RESOURCE_CONFLICT) exibe a mensagem do backend", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/patients");

    await fillClientForm(page);

    // Override só do POST: extractError trata code RESOURCE_CONFLICT.
    await mockProxy(page, {
      "POST api/v1/clients": {
        status: 409,
        body: {
          error: true,
          code: "RESOURCE_CONFLICT",
          message: "Já existe um cliente com este CPF.",
        },
      },
    });
    await page.getByRole("button", { name: "Cadastrar cliente" }).click();

    await expect(page.getByText("Já existe um cliente com este CPF.")).toBeVisible();
  });
});
