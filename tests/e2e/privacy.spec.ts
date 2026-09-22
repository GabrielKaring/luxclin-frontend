import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { mockProxy, apiError } from "./fixtures/proxy-mock";
import { IDS } from "./stub/fixtures";

const CLIENT_RECORDS_URL = `/patients/${IDS.client}/records`;

async function openLgpdTab(page: Page): Promise<void> {
  await page.getByRole("tab", { name: /LGPD/ }).click();
  await expect(page.getByRole("heading", { name: "Solicitações LGPD" })).toBeVisible();
}

// ---------------------------------------------------------------------------
// Painel admin — LGPD dentro do prontuário
// ---------------------------------------------------------------------------

test.describe("LGPD — painel admin", () => {
  test("as abas trazem a contagem e a de LGPD abre a exportação pendente do stub", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto(CLIENT_RECORDS_URL);

    await expect(page.getByRole("tab", { name: /Histórico\s*3/ })).toBeVisible();
    await expect(page.getByRole("tab", { name: /LGPD\s*1/ })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Solicitações LGPD" })).toHaveCount(0);

    await openLgpdTab(page);

    await expect(
      page.getByRole("tabpanel").getByRole("listitem"),
    ).toHaveCount(1);
    await expect(page.getByText("Exportação", { exact: true })).toBeVisible();
    await expect(page.getByText("Pendente", { exact: true })).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Executar exportação" }),
    ).toBeVisible();
  });

  test("profissional (sem papel privilegiado) tem as abas clínicas, sem a de LGPD", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "professional" });
    await page.goto(CLIENT_RECORDS_URL);

    await expect(page.getByRole("tab", { name: /Histórico\s*3/ })).toBeVisible();
    await expect
      .soft(page.getByRole("tab"))
      .toHaveText([
        /Histórico\s*3/,
        "Anotações clínicas",
        "Antes & depois",
        "Documentos",
        "Financeiro",
      ]);
    await expect.soft(page.getByRole("tab", { name: /LGPD/ })).toHaveCount(0);
    await expect.soft(
      page.getByRole("heading", { name: "Solicitações LGPD" }),
    ).toHaveCount(0);
  });

  test("executar exportação dispara o download e o toast de sucesso", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto(CLIENT_RECORDS_URL);
    await openLgpdTab(page);

    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Executar exportação" }).click();

    // POST /privacy/requests/:id/export -> downloadJson (blob) + toast.
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toContain("prontuarios-lgpd");
    await expect(
      page.getByText("Exportação concluída. O download foi iniciado."),
    ).toBeVisible();
  });

  test("o arquivo da exportação sai com o JSON legível dos prontuários", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto(CLIENT_RECORDS_URL);
    await openLgpdTab(page);

    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Executar exportação" }).click();
    const download = await downloadPromise;

    const file = await download.path();
    expect(file).not.toBeNull();
    const content = await readFile(file as string, "utf8");

    // O arquivo é o que a clínica entrega ao titular: JSON válido, indentado
    // para ser lido por gente, com o nome do cliente e os prontuários dentro.
    expect(download.suggestedFilename()).toBe(`prontuarios-lgpd-${IDS.privacyExport}.json`);
    expect.soft(content).toContain('\n  "client"');
    const parsed = JSON.parse(content) as { client?: { full_name?: string }; records?: unknown[] };
    expect.soft(parsed.client?.full_name).toBe("Paciente E2E");
    expect.soft(parsed.records?.length).toBeGreaterThan(0);
  });

  test("resposta de exportação sem `data` no corpo cai no erro genérico, sem baixar arquivo", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.route(
      `**/api/proxy/api/v1/privacy/requests/${IDS.privacyExport}/export`,
      async (route) => {
        await route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
      },
    );
    await page.goto(CLIENT_RECORDS_URL);
    await openLgpdTab(page);

    const downloads: string[] = [];
    page.on("download", (download) => downloads.push(download.suggestedFilename()));

    await page.getByRole("button", { name: "Executar exportação" }).click();

    await expect(page.getByText("Erro ao executar a exportação.")).toBeVisible();
    expect(downloads).toHaveLength(0);
  });

  test("anonimização exige a palavra de confirmação e conclui com toast", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });

    await page.route(
      "**/api/proxy/api/v1/privacy/requests/clients/**",
      async (route) => {
        if (route.request().method() !== "GET") return route.fallback();
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            data: [
              {
                id: IDS.privacyDeletion,
                client_id: IDS.client,
                type: "deletion",
                status: "pending",
                executed_by: null,
                executed_by_name: null,
                executed_at: null,
                created_at: "2026-07-10T12:00:00",
                updated_at: "2026-07-10T12:00:00",
              },
            ],
          }),
        });
      },
    );
    await page.goto(CLIENT_RECORDS_URL);
    await openLgpdTab(page);

    await page.getByRole("button", { name: "Executar anonimização" }).click();
    const dialog = page.getByRole("dialog");
    await expect(
      dialog.getByRole("heading", { name: "Anonimizar prontuários" }),
    ).toBeVisible();

    // Sem a palavra exata, o botão de confirmação fica desabilitado.
    await expect(dialog.getByRole("button", { name: "Anonimizar" })).toBeDisabled();

    await dialog.getByLabel("Confirmação").fill("ANONIMIZAR");
    await dialog.getByRole("button", { name: "Anonimizar" }).click();

    // POST /privacy/requests/:id/anonymize -> toast "Anonimização concluída."
    await expect(page.getByText("Anonimização concluída.")).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Portal do cliente — Meus dados / Privacidade
// ---------------------------------------------------------------------------

test.describe("LGPD — portal do cliente", () => {
  test("cliente vê suas solicitações (exportação pendente do stub)", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "client" });
    await page.goto("/portal/privacy");

    await expect(
      page.getByRole("heading", { name: "Privacidade / Meus dados" }),
    ).toBeVisible();
    await expect(page.getByText("Exportação dos meus dados")).toBeVisible();
    await expect(page.getByText("Pendente", { exact: true })).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Solicitar exclusão" }),
    ).toBeEnabled();
    await expect(
      page.getByRole("button", { name: "Solicitar exportação" }),
    ).toBeDisabled();
  });

  test("os dois botões nascem bloqueados no HTML do servidor e liberam quando a lista chega sem pendência", async ({
    browser,
    page,
    context,
  }) => {
    const semJs = await browser.newContext({ javaScriptEnabled: false });
    await seedAuth(semJs, { role: "client" });
    const paginaSemJs = await semJs.newPage();
    await paginaSemJs.goto("/portal/privacy");

    await expect
      .soft(paginaSemJs.getByRole("button", { name: "Solicitar exportação" }))
      .toBeDisabled();
    await expect
      .soft(paginaSemJs.getByRole("button", { name: "Solicitar exclusão" }))
      .toBeDisabled();
    await semJs.close();

    await seedAuth(context, { role: "client" });
    await mockProxy(page, {
      "GET api/v1/privacy/requests": { body: { data: [] } },
    });
    await page.goto("/portal/privacy");

    await expect(page.getByText("Nenhuma solicitação")).toBeVisible();
    await expect
      .soft(page.getByRole("button", { name: "Solicitar exportação" }))
      .toBeEnabled();
    await expect
      .soft(page.getByRole("button", { name: "Solicitar exclusão" }))
      .toBeEnabled();
  });

  test("papel não-cliente é redirecionado para /dashboard", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/portal/privacy");

    await expect(page).toHaveURL(/\/dashboard/);
  });

  test("solicitar exclusão via diálogo registra e exibe o toast", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "client" });
    await page.goto("/portal/privacy");

    await page.getByRole("button", { name: "Solicitar exclusão" }).click();
    const dialog = page.getByRole("dialog");
    await expect(
      dialog.getByRole("heading", { name: "Solicitar exclusão dos meus dados" }),
    ).toBeVisible();

    await dialog.getByLabel("Confirmação").fill("EXCLUIR");
    await dialog.getByRole("button", { name: "Solicitar exclusão" }).click();

    // POST /privacy/requests { type: deletion } -> toast.
    await expect(
      page.getByText("Solicitação de exclusão registrada."),
    ).toBeVisible();
  });

  test("conflito 409 (RESOURCE_CONFLICT) exibe a mensagem do backend", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "client" });
    // GET com exportação pendente (deixa a exclusão liberada) + POST 409.
    await mockProxy(page, {
      "GET api/v1/privacy/requests": {
        body: {
          data: [
            {
              id: IDS.privacyExport,
              client_id: IDS.client,
              type: "export",
              status: "pending",
              executed_by: null,
              executed_by_name: null,
              executed_at: null,
              created_at: "2026-07-10T12:00:00",
              updated_at: "2026-07-10T12:00:00",
            },
          ],
        },
      },
      "POST api/v1/privacy/requests": {
        status: 409,
        body: apiError(
          "RESOURCE_CONFLICT",
          "Já existe uma solicitação pendente deste tipo.",
        ),
      },
    });
    await page.goto("/portal/privacy");

    await page.getByRole("button", { name: "Solicitar exclusão" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Confirmação").fill("EXCLUIR");
    await dialog.getByRole("button", { name: "Solicitar exclusão" }).click();

    await expect(
      page.getByText("Já existe uma solicitação pendente deste tipo."),
    ).toBeVisible();
  });
});
