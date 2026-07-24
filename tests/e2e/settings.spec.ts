import { expect, test } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { apiError, mockProxy } from "./fixtures/proxy-mock";

// ---------------------------------------------------------------------------
// Gestão de usuários — lista carrega a equipe do stub
// ---------------------------------------------------------------------------

test.describe("configurações — gestão de usuários", () => {
  test("lista renderiza os usuários da equipe com papel e status", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "owner" });
    await page.goto("/settings");

    // STAFF do stub: owner/admin/professional/receptionist.
    await expect(page.getByRole("cell", { name: "Owner E2E" })).toBeVisible();
    await expect(page.getByRole("cell", { name: "admin@luxclin.dev" })).toBeVisible();

    // getRoleLabel(roles[0]) -> ROLE_LABELS: professional => "Profissional".
    await expect(page.getByRole("cell", { name: "Profissional", exact: true })).toBeVisible();

    // receptionist tem pending_activation=true no stub -> StatusBadge.
    await expect(page.getByText("Aguardando Ativação")).toBeVisible();
  });

  test("abrir 'Convidar Usuário' e submeter exibe o toast de sucesso", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "owner" });
    await page.goto("/settings");

    await page.getByRole("button", { name: "Convidar Usuário" }).click();

    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Convidar Usuário")).toBeVisible();
    await dialog.getByLabel("Nome").fill("Novo Colaborador");
    await dialog.getByLabel("E-mail").fill("novo@luxclin.dev");
    await page.getByRole("button", { name: "Enviar Convite" }).click();

    // POST /users -> 201 no stub -> CreateUserModal.onSubmit -> toast.
    await expect(page.getByText("Convite enviado com sucesso.")).toBeVisible();
  });

  test("nome curto reprova na validação Zod (pt-BR) e não envia", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "owner" });
    await page.goto("/settings");

    await page.getByRole("button", { name: "Convidar Usuário" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Nome").fill("A");
    await dialog.getByLabel("E-mail").fill("naoenviado@luxclin.dev");
    await page.getByRole("button", { name: "Enviar Convite" }).click();

    // createUserSchema: name.min(2) -> "Nome deve ter ao menos 2 caracteres".
    await expect(page.getByText("Nome deve ter ao menos 2 caracteres")).toBeVisible();
    await expect(page.getByText("Convite enviado com sucesso.")).toHaveCount(0);
  });

  test("erro do backend ao convidar exibe a mensagem específica por campo", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "owner" });
    await page.goto("/settings");

    await page.getByRole("button", { name: "Convidar Usuário" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Nome").fill("Duplicado E2E");
    await dialog.getByLabel("E-mail").fill("duplicado@luxclin.dev");

    // Override só do POST: 422 com details -> parseApiError pega a 1ª mensagem.
    await mockProxy(page, {
      "POST api/v1/users": {
        status: 422,
        body: apiError("VALIDATION_ERROR", "Dados inválidos.", {
          email: ["O e-mail já está em uso."],
        }),
      },
    });
    await page.getByRole("button", { name: "Enviar Convite" }).click();

    // UserModal.onSubmit -> toast.error(err.message).
    await expect(page.getByText("O e-mail já está em uso.")).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Horário de funcionamento — gating por papel + edição
// ---------------------------------------------------------------------------

test.describe("configurações — horário de funcionamento", () => {
  test("papel privilegiado vê a seção com os horários do stub", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "owner" });
    await page.goto("/settings");

    await expect(
      page.getByRole("heading", { name: "Horário de funcionamento" }),
    ).toBeVisible();

    // CLINIC_SETTINGS: 08:00–18:00 -> selects populados via reset().
    await expect(page.getByLabel("Abertura")).toHaveValue("08:00");
    await expect(page.getByLabel("Fechamento")).toHaveValue("18:00");
  });

  test("salvar novo horário exibe o toast de sucesso", async ({ page, context }) => {
    await seedAuth(context, { role: "owner" });
    await page.goto("/settings");

    await page.getByLabel("Abertura").selectOption("09:00");
    await page.getByLabel("Fechamento").selectOption("17:00");
    await page.getByRole("button", { name: "Salvar" }).click();

    // PUT /clinic/settings -> 200 no stub -> toast.
    await expect(page.getByText("Horário de funcionamento atualizado.")).toBeVisible();
  });

  test("abertura posterior ao fechamento reprova na validação (pt-BR)", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "owner" });
    await page.goto("/settings");

    await page.getByLabel("Abertura").selectOption("18:00");
    await page.getByLabel("Fechamento").selectOption("09:00");
    await page.getByRole("button", { name: "Salvar" }).click();

    // clinicSettingsSchema.refine -> mensagem ancorada em closing_time.
    await expect(
      page.getByText("O horário de abertura deve ser anterior ao de fechamento"),
    ).toBeVisible();
    await expect(page.getByText("Horário de funcionamento atualizado.")).toHaveCount(0);
  });
});
