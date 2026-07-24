import { expect, test, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { IDS } from "./stub/fixtures";


const FRESH_APPOINTMENT = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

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
  test("timeline carrega o registro finalizado do stub", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto(recordsUrl());

    await expect(
      page.getByRole("heading", { name: "Prontuário do paciente" }),
    ).toBeVisible();
    // TIMELINE do stub: 1 registro "Limpeza de Pele" / "Dra. E2E" finalizado.
    await expect(page.getByText("1 atendimento(s)")).toBeVisible();
    await expect(page.getByText("Limpeza de Pele", { exact: true })).toBeVisible();
    await expect(page.getByText("Dra. E2E")).toBeVisible();
    await expect(page.getByText("Finalizado", { exact: true })).toBeVisible();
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
