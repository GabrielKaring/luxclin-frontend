import { expect, test, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { apiError } from "./fixtures/proxy-mock";
import { CLIENT_ALERTS, IDS } from "./stub/fixtures";

const PANEL_TITLE = "Alertas e contraindicações";

type AlertWrite = { method: string; path: string; body: unknown };

function alertsPath(clientId: string): string {
  return `/api/proxy/api/v1/clients/${clientId}/alerts`;
}

function trackAlertWrites(page: Page, clientId: string): AlertWrite[] {
  const writes: AlertWrite[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (request.method() === "GET" || !url.pathname.startsWith(alertsPath(clientId))) return;
    writes.push({
      method: request.method(),
      path: url.pathname,
      body: request.postData() ? request.postDataJSON() : null,
    });
  });

  return writes;
}

test("paciente sem alertas vê o painel vazio, descrição em branco não sai do navegador e o alerta novo é enviado", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "professional" });
  const writes = trackAlertWrites(page, IDS.clientInactive);
  await page.goto(`/patients/${IDS.clientInactive}/records`);

  await expect(page.getByRole("heading", { name: PANEL_TITLE })).toBeVisible();
  await expect(page.getByText("Nenhum alerta registrado para este paciente.")).toBeVisible();

  await page.getByRole("button", { name: "Adicionar alerta" }).click();
  const description = page.getByLabel("Descrição");
  const submit = page.getByRole("button", { name: "Adicionar alerta" });
  for (const blank of ["", "   "]) {
    await description.fill(blank);
    await submit.click();
    await expect(page.getByText("Descreva o alerta", { exact: true })).toBeVisible();
  }
  expect(writes).toEqual([]);

  await page.getByLabel("Tipo").selectOption({ label: "Atenção" });
  await description.fill("Gestante no segundo trimestre");
  await submit.click();

  await expect(page.getByText("Alerta adicionado.")).toBeVisible();
  await expect.soft(description).toHaveCount(0);
  expect(writes).toEqual([
    {
      method: "POST",
      path: alertsPath(IDS.clientInactive),
      body: { type: "caution", description: "Gestante no segundo trimestre" },
    },
  ]);
});

test("alerta existente é corrigido no lugar e só sai depois da confirmação", async ({ page, context }) => {
  await seedAuth(context, { role: "admin" });
  const writes = trackAlertWrites(page, IDS.client);
  await page.goto(`/patients/${IDS.client}/records`);

  const [allergy, caution] = CLIENT_ALERTS;
  const rows = page.getByRole("listitem").filter({ hasText: /^(Alergia|Atenção):/ });
  await expect(rows).toHaveCount(2);
  await expect.soft(rows.nth(0)).toHaveText(`Alergia: ${allergy.description}`);
  await expect.soft(rows.nth(1)).toHaveText(`Atenção: ${caution.description}`);

  await page.getByRole("button", { name: `Editar alerta: ${allergy.description}` }).click();
  const description = page.getByLabel("Descrição");
  await expect(description).toHaveValue(allergy.description);
  await expect.soft(page.getByLabel("Tipo")).toHaveValue("allergy");
  await description.fill("Lidocaína e articaína");
  await page.getByRole("button", { name: "Salvar alerta" }).click();
  await expect(page.getByText("Alerta atualizado.")).toBeVisible();
  await expect.soft(description).toHaveCount(0);

  await page.getByRole("button", { name: `Remover alerta: ${caution.description}` }).click();
  const confirm = page.getByRole("dialog", { name: "Remover alerta" });
  await expect(confirm).toContainText(caution.description);
  expect(writes.map((write) => write.method)).toEqual(["PUT"]);

  await confirm.getByRole("button", { name: "Remover", exact: true }).click();
  await expect(page.getByText("Alerta removido.")).toBeVisible();
  await expect.soft(confirm).toHaveCount(0);

  expect(writes).toEqual([
    {
      method: "PUT",
      path: `${alertsPath(IDS.client)}/${allergy.id}`,
      body: { type: "allergy", description: "Lidocaína e articaína" },
    },
    { method: "DELETE", path: `${alertsPath(IDS.client)}/${caution.id}`, body: null },
  ]);
});

test("422 do servidor aparece no campo da descrição sem toast, e erro sem detalhe ou falha de rede vira toast com o formulário aberto", async ({
  page,
  context,
}) => {
  await seedAuth(context, { role: "admin" });
  const responses: ({ status: number; body: unknown } | "abort")[] = [
    {
      status: 422,
      body: apiError("VALIDATION_ERROR", "Os dados fornecidos são inválidos.", {
        description: ["Este alerta já está registrado para o paciente."],
      }),
    },
    { status: 500, body: apiError("INTERNAL_ERROR", "Falha ao registrar o alerta.") },
    "abort",
  ];
  await page.route(
    (url) => url.pathname === alertsPath(IDS.client),
    async (route) => {
      if (route.request().method() !== "POST") return route.fallback();
      const next = responses.shift();
      if (!next) return route.fallback();
      if (next === "abort") return route.abort("failed");
      await route.fulfill({
        status: next.status,
        contentType: "application/json",
        body: JSON.stringify(next.body),
      });
    },
  );
  await page.goto(`/patients/${IDS.client}/records`);

  await page.getByRole("button", { name: "Adicionar alerta" }).click();
  const description = page.getByLabel("Descrição");
  await description.fill("Lidocaína");
  await page.getByRole("button", { name: "Adicionar alerta" }).click();

  await expect(page.getByText("Este alerta já está registrado para o paciente.")).toBeVisible();
  await expect.soft(page.getByText("Os dados fornecidos são inválidos.")).toHaveCount(0);

  await page.getByRole("button", { name: "Adicionar alerta" }).click();
  await expect(page.getByText("Falha ao registrar o alerta.")).toBeVisible();
  await expect.soft(description).toHaveValue("Lidocaína");
  await expect.soft(page.getByText("Alerta adicionado.")).toHaveCount(0);

  await page.getByRole("button", { name: "Adicionar alerta" }).click();
  await expect(page.getByText("Não foi possível salvar o alerta.")).toBeVisible();
  await expect.soft(description).toHaveValue("Lidocaína");
  await expect.soft(page.getByText("Alerta adicionado.")).toHaveCount(0);
});
