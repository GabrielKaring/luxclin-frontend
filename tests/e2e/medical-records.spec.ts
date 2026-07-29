import { expect, test, type Locator, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { apiError, mockProxy } from "./fixtures/proxy-mock";
import { IDS } from "./stub/fixtures";


const FRESH_APPOINTMENT = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

const TIMELINE_PATH = `GET api/v1/clients/${IDS.client}/timeline`;

function timelineEntry(page: Page, procedure: string): Locator {
  return page.getByRole("article").filter({ hasText: procedure });
}

function recordsUrl(appointment?: string, status?: string): string {
  const params = new URLSearchParams();
  if (appointment) params.set("appointment", appointment);
  if (status) params.set("status", status);
  const qs = params.toString();
  return `/patients/${IDS.client}/records${qs ? `?${qs}` : ""}`;
}

async function openDrawer(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Prontuário" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
}

// ---------------------------------------------------------------------------
// Linha do tempo
// ---------------------------------------------------------------------------

test.describe("prontuário — linha do tempo", () => {
  test("histórico lista um atendimento por registro clínico do paciente", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto(recordsUrl());

    await expect(
      page.getByRole("heading", { name: "Prontuário do paciente" }),
    ).toBeVisible();
    // TIMELINE do stub: rascunho + finalizado com adendo + finalizado sem adendo.
    await expect(page.getByText("3 atendimento(s)")).toBeVisible();
    await expect(page.getByRole("article")).toHaveCount(3);
  });

  test("atendimento finalizado exibe procedimento, profissional e resumo da evolução", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto(recordsUrl());

    const entry = timelineEntry(page, "Limpeza de Pele");
    await expect(entry).toBeVisible();
    await expect(entry.getByText("Dra. E2E")).toBeVisible();
    await expect(entry.getByText("Sessão inicial de limpeza de pele.")).toBeVisible();
    await expect(entry.getByText("Finalizado", { exact: true })).toBeVisible();
  });

  test("atendimento com prontuário em rascunho é sinalizado como Rascunho", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto(recordsUrl());

    const entry = timelineEntry(page, "Microagulhamento");
    await expect(entry.getByText("Rascunho", { exact: true })).toBeVisible();
    await expect(entry.getByText("Finalizado", { exact: true })).toHaveCount(0);
  });

  test("atendimento com fotos renderiza uma miniatura por foto", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto(recordsUrl());

    const entry = timelineEntry(page, "Limpeza de Pele");
    await expect(entry.getByRole("img", { name: /^Foto / })).toHaveCount(2);
    await expect(entry.getByText("Sem fotos")).toHaveCount(0);
  });

  test("atendimento sem fotos avisa a ausência em vez de mostrar miniaturas", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto(recordsUrl());

    const entry = timelineEntry(page, "Peeling Químico");
    await expect(entry.getByText("Sem fotos")).toBeVisible();
    await expect(entry.getByRole("img", { name: /^Foto / })).toHaveCount(0);
  });

  test("paciente sem registros clínicos vê o estado vazio", async ({ page, context }) => {
    await seedAuth(context, { role: "receptionist" });
    await mockProxy(page, {
      [TIMELINE_PATH]: {
        body: { data: [], meta: { current_page: 1, last_page: 1, per_page: 20, total: 0 } },
      },
    });
    await page.goto(recordsUrl());

    await expect(page.getByText("Sem registros clínicos")).toBeVisible();
    await expect(page.getByRole("article")).toHaveCount(0);
  });

  test("falha ao carregar o histórico mostra o erro em vez de um histórico vazio", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "receptionist" });
    await mockProxy(page, {
      [TIMELINE_PATH]: {
        status: 500,
        body: apiError("SERVER_ERROR", "Erro interno."),
      },
    });
    await page.goto(recordsUrl());

    await expect(page.getByText("Não foi possível carregar o histórico.")).toBeVisible();
    await expect(page.getByText("Sem registros clínicos")).toHaveCount(0);
  });
});

// ---------------------------------------------------------------------------
// Comparação de sessões (consome a mesma timeline)
// ---------------------------------------------------------------------------

test.describe("prontuário — comparação de sessões", () => {
  async function openCompare(page: Page): Promise<Locator> {
    await page.getByRole("button", { name: "Comparar" }).click();
    const dialog = page.getByRole("dialog", { name: "Comparar evolução" });
    await expect(dialog).toBeVisible();
    return dialog;
  }

  test("seletor de sessão oferece uma opção por atendimento do histórico", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto(recordsUrl());
    await expect(page.getByText("3 atendimento(s)")).toBeVisible();

    const dialog = await openCompare(page);
    await dialog.getByRole("combobox").first().click();

    await expect(page.getByRole("option")).toHaveCount(3);
    await expect(page.getByRole("option", { name: /Microagulhamento/ })).toBeVisible();
  });

  test("selecionar uma sessão com foto exibe a imagem de antes", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto(recordsUrl());
    await expect(page.getByText("3 atendimento(s)")).toBeVisible();

    const dialog = await openCompare(page);
    await dialog.getByRole("combobox").first().click();
    await page.getByRole("option", { name: /Limpeza de Pele/ }).click();

    await expect(dialog.getByRole("img", { name: "Antes" })).toBeVisible();
    await expect(dialog.getByText("Sem foto antes")).toHaveCount(0);
  });

  test("selecionar uma sessão sem foto mantém o aviso de ausência", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto(recordsUrl());
    await expect(page.getByText("3 atendimento(s)")).toBeVisible();

    const dialog = await openCompare(page);
    await dialog.getByRole("combobox").first().click();
    await page.getByRole("option", { name: /Peeling Químico/ }).click();

    await expect(dialog.getByText("Sem foto antes")).toBeVisible();
    await expect(dialog.getByRole("img", { name: "Antes" })).toHaveCount(0);
  });
});

// ---------------------------------------------------------------------------
// Gating do acesso ao prontuário (MedicalRecordButton)
// ---------------------------------------------------------------------------

test.describe("prontuário — gating de acesso", () => {
  test("botão Prontuário fica desabilitado quando o atendimento não está em andamento/concluído", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto(recordsUrl(FRESH_APPOINTMENT, "scheduled"));

    await expect(page.getByRole("button", { name: "Prontuário" })).toBeDisabled();
  });
});

// ---------------------------------------------------------------------------
// Criação -> finalização (atendimento sem prontuário na timeline)
// ---------------------------------------------------------------------------

test.describe("prontuário — criação e finalização", () => {
  test("preencher e salvar cria o rascunho e exibe o toast de sucesso", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto(recordsUrl(FRESH_APPOINTMENT, "completed"));

    await openDrawer(page);
    await page.getByLabel("Evolução clínica *").fill("Sessão inicial de limpeza de pele.");
    await page.getByRole("button", { name: "Salvar prontuário" }).click();

    // POST /appointments/:id/records -> 201 (draft) -> toast.
    await expect(page.getByText("Prontuário salvo.")).toBeVisible();
    // Rascunho salvo habilita a finalização e bloqueia os campos.
    await expect(page.getByRole("button", { name: "Finalizar" })).toBeVisible();
  });

  test("finalizar o rascunho recém-criado exibe o toast de finalização", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto(recordsUrl(FRESH_APPOINTMENT, "completed"));

    await openDrawer(page);
    await page.getByLabel("Evolução clínica *").fill("Sessão inicial de limpeza de pele.");
    await page.getByRole("button", { name: "Salvar prontuário" }).click();
    await expect(page.getByText("Prontuário salvo.")).toBeVisible();

    await page.getByRole("button", { name: "Finalizar" }).click();

    // POST /records/:id/finalize -> toast "Prontuário finalizado."
    await expect(page.getByText("Prontuário finalizado.")).toBeVisible();
  });

  test("evolução clínica vazia reprova na validação Zod (pt-BR) e não salva", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto(recordsUrl(FRESH_APPOINTMENT, "completed"));

    await openDrawer(page);
    await page.getByRole("button", { name: "Salvar prontuário" }).click();

    await expect(page.getByText("Descreva a evolução da sessão")).toBeVisible();
    await expect(page.getByText("Prontuário salvo.")).toHaveCount(0);
  });
});

// ---------------------------------------------------------------------------
// Prontuário finalizado -> adendo (atendimento com registro na timeline)
// ---------------------------------------------------------------------------

test.describe("prontuário — adendo", () => {
  test("adicionar adendo a um prontuário finalizado exibe o toast", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    // IDS.appointment casa com o registro finalizado da TIMELINE: drawer abre
    // em somente-leitura e expõe a AddendumSection.
    await page.goto(recordsUrl(IDS.appointment, "completed"));

    await openDrawer(page);
    await expect(
      page.getByText("Prontuário finalizado — somente leitura."),
    ).toBeVisible();

    await page.getByLabel("Adendos").fill("Paciente orientada a retornar em 30 dias.");
    await page.getByRole("button", { name: "Adicionar adendo" }).click();

    // POST /records/:id/addenda -> toast "Adendo adicionado."
    await expect(page.getByText("Adendo adicionado.")).toBeVisible();
  });
});
