import { expect, test, type Locator, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { apiError, mockProxy } from "./fixtures/proxy-mock";
import { exactText } from "./fixtures/text";
import {
  DRAFT_NOTES,
  DRAFT_NOTES_SUMMARY,
  DRAFT_OBSERVATION,
  DRAFT_PRODUCT,
  IDS,
  RECORD_ADDENDUM,
  TIMELINE,
} from "./stub/fixtures";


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
    await seedAuth(context, { role: "professional" });
    await mockProxy(page, {
      [TIMELINE_PATH]: {
        body: { data: [], meta: { current_page: 1, last_page: 1, per_page: 20, total: 0 } },
      },
    });
    await page.goto(recordsUrl());

    await expect(page.getByText("Nenhum atendimento registrado ainda")).toBeVisible();
    await expect(page.getByRole("article")).toHaveCount(0);
  });

  test("falha ao carregar o histórico mostra o erro em vez de um histórico vazio", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "professional" });
    await mockProxy(page, {
      [TIMELINE_PATH]: {
        status: 500,
        body: apiError("SERVER_ERROR", "Erro interno."),
      },
    });
    await page.goto(recordsUrl());

    await expect(page.getByText("Não foi possível carregar o histórico.")).toBeVisible();
    await expect(page.getByText("Nenhum atendimento registrado ainda")).toHaveCount(0);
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
// Edição de um rascunho já existente (reidratação, PUT e finalização)
// ---------------------------------------------------------------------------

const DRAFT_RECORD_PATH = `/api/proxy/api/v1/records/${IDS.recordDraft}`;
const FINALIZE_PATH = `${DRAFT_RECORD_PATH}/finalize`;
const CREATE_PATH = `/api/proxy/api/v1/appointments/${FRESH_APPOINTMENT}/records`;
const TIMELINE_URL_PATH = `/api/proxy/api/v1/clients/${IDS.client}/timeline`;

type ProxyCall = { method: string; path: string; body: Record<string, unknown> | null };

function captureProxyCalls(page: Page): ProxyCall[] {
  const calls: ProxyCall[] = [];

  page.on("request", (request) => {
    const { pathname } = new URL(request.url());
    if (!pathname.startsWith("/api/proxy/")) return;

    let body: Record<string, unknown> | null = null;
    try {
      body = request.postDataJSON() as Record<string, unknown>;
    } catch {
      body = null;
    }
    calls.push({ method: request.method(), path: pathname, body });
  });

  return calls;
}

function callsTo(calls: ProxyCall[], method: string, path: string): ProxyCall[] {
  return calls.filter((call) => call.method === method && call.path === path);
}

function dialog(page: Page): Locator {
  return page.getByRole("dialog");
}

function notesField(page: Page): Locator {
  return dialog(page).getByLabel("Evolução clínica *");
}

function skinChip(page: Page, option: string): Locator {
  return dialog(page).getByRole("button", { name: option, exact: true });
}

async function expectChipMarked(page: Page, option: string): Promise<void> {
  await expect(skinChip(page, option).locator("span")).toHaveClass(/bg-primary-50/);
}

async function expectChipUnmarked(page: Page, option: string): Promise<void> {
  await expect(skinChip(page, option).locator("span")).toHaveClass(/bg-neutral-100/);
}

/** Abre a tela do atendimento cujo prontuário já está em rascunho no servidor. */
async function gotoDraftAppointment(page: Page): Promise<void> {
  await page.goto(recordsUrl(IDS.appointmentDraft, "completed"));

  await expect(page.getByText("3 atendimento(s)")).toBeVisible();
}

type StubResponse = { status: number; body: unknown };

/** Substitui apenas o PUT do rascunho; o resto continua indo para o stub. */
async function stubDraftUpdate(page: Page, response: StubResponse): Promise<void> {
  await page.route(
    (url) => url.pathname === DRAFT_RECORD_PATH,
    async (route) => {
      if (route.request().method() !== "PUT") return route.fallback();
      await route.fulfill({
        status: response.status,
        contentType: "application/json",
        body: JSON.stringify(response.body),
      });
    },
  );
}

test.describe("prontuário — edição do rascunho existente", () => {
  test("drawer do rascunho reidrata a evolução clínica integral, não o resumo do histórico", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await gotoDraftAppointment(page);

    await openDrawer(page);

    await expect(notesField(page)).toHaveValue(DRAFT_NOTES);
    await expect(notesField(page)).not.toHaveValue(DRAFT_NOTES_SUMMARY);
  });

  test("observação de pele do rascunho volta marcada e as demais seguem desmarcadas", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await gotoDraftAppointment(page);

    await openDrawer(page);

    await expectChipMarked(page, DRAFT_OBSERVATION);
    await expectChipUnmarked(page, "Oleosa");
  });

  test("produto aplicado do rascunho volta listado no formulário", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await gotoDraftAppointment(page);

    await openDrawer(page);

    await expect(dialog(page).getByText(DRAFT_PRODUCT)).toBeVisible();
  });

  test("campos do rascunho existente ficam editáveis, sem aviso de bloqueio", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await gotoDraftAppointment(page);

    await openDrawer(page);

    await expect(notesField(page)).toBeEditable();
    await expect(dialog(page).getByLabel("Produtos aplicados")).toBeEditable();
    await expect(skinChip(page, DRAFT_OBSERVATION)).toBeEnabled();
    await expect(page.getByText(/campos ficam bloqueados/i)).toHaveCount(0);
    await expect(page.getByText("Prontuário finalizado — somente leitura.")).toHaveCount(0);
  });

  test("salvar alterações no rascunho existente envia PUT no prontuário e confirma a atualização", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const calls = captureProxyCalls(page);
    await gotoDraftAppointment(page);

    await openDrawer(page);
    await notesField(page).fill("Rascunho revisado antes da finalização.");
    await dialog(page).getByRole("button", { name: "Salvar alterações" }).click();

    await expect(page.getByText("Prontuário atualizado.")).toBeVisible();
    expect(callsTo(calls, "PUT", DRAFT_RECORD_PATH)).toHaveLength(1);
    // Rascunho existente é atualizado, nunca recriado.
    expect(callsTo(calls, "POST", `/api/proxy/api/v1/appointments/${IDS.appointmentDraft}/records`)).toHaveLength(0);
  });

  test("PUT do rascunho leva a evolução editada junto das observações e produtos reidratados", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const calls = captureProxyCalls(page);
    await gotoDraftAppointment(page);

    await openDrawer(page);
    await notesField(page).fill("Rascunho revisado antes da finalização.");
    await dialog(page).getByRole("button", { name: "Salvar alterações" }).click();
    await expect(page.getByText("Prontuário atualizado.")).toBeVisible();

    expect(callsTo(calls, "PUT", DRAFT_RECORD_PATH)[0].body).toEqual({
      notes: "Rascunho revisado antes da finalização.",
      skin_observations: [DRAFT_OBSERVATION],
      applied_products: [DRAFT_PRODUCT],
    });
  });

  test("texto digitado sobrevive ao refetch do histórico disparado pela atualização", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await gotoDraftAppointment(page);

    await openDrawer(page);
    await notesField(page).fill("Texto ainda em edição.");
    await dialog(page).getByRole("button", { name: "Salvar alterações" }).click();
    await expect(page.getByText("Prontuário atualizado.")).toBeVisible();

    await expect(notesField(page)).toHaveValue("Texto ainda em edição.");
  });

  test("fechar e reabrir o drawer descarta a edição local e reidrata do servidor", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await gotoDraftAppointment(page);

    await openDrawer(page);
    await notesField(page).fill("Edição local que não foi salva.");
    await dialog(page).getByRole("button", { name: "Fechar" }).click();
    await expect(dialog(page)).toBeHidden();

    await openDrawer(page);

    await expect(notesField(page)).toHaveValue(DRAFT_NOTES);
  });

  test("conflito 409 no PUT explica que o prontuário já foi finalizado", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await stubDraftUpdate(page, {
      status: 409,
      body: apiError(
        "RESOURCE_CONFLICT",
        "O prontuário já foi finalizado e não pode ser alterado.",
      ),
    });
    await gotoDraftAppointment(page);

    await openDrawer(page);
    await notesField(page).fill("Tentativa de editar um prontuário já finalizado.");
    await dialog(page).getByRole("button", { name: "Salvar alterações" }).click();

    await expect(
      page.getByText("Este prontuário já foi finalizado; use um adendo para complementá-lo."),
    ).toBeVisible();
    await expect(page.getByText("Prontuário atualizado.")).toHaveCount(0);
  });

  test("422 do backend exibe a mensagem do campo devolvida pela API", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await stubDraftUpdate(page, {
      status: 422,
      body: apiError("VALIDATION_ERROR", "Dados inválidos.", {
        notes: ["O campo evolução clínica não pode ser maior que 5000 caracteres."],
      }),
    });
    await gotoDraftAppointment(page);

    await openDrawer(page);
    await notesField(page).fill("Evolução acima do limite aceito pelo backend.");
    await dialog(page).getByRole("button", { name: "Salvar alterações" }).click();

    await expect(
      page.getByText("O campo evolução clínica não pode ser maior que 5000 caracteres."),
    ).toBeVisible();
    await expect(page.getByText("Prontuário atualizado.")).toHaveCount(0);
  });

  test("evolução clínica abaixo do mínimo reprova na validação e não envia o PUT", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const calls = captureProxyCalls(page);
    await gotoDraftAppointment(page);

    await openDrawer(page);
    await notesField(page).fill("ok");
    await dialog(page).getByRole("button", { name: "Salvar alterações" }).click();

    await expect(page.getByText("Descreva a evolução da sessão")).toBeVisible();
    expect(callsTo(calls, "PUT", DRAFT_RECORD_PATH)).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// Finalização de um rascunho existente: persiste antes de tornar imutável
// ---------------------------------------------------------------------------

test.describe("prontuário — finalização do rascunho existente", () => {
  test("finalizar persiste a observação de pele recém-marcada antes de finalizar", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const calls = captureProxyCalls(page);
    await gotoDraftAppointment(page);

    await openDrawer(page);

    await skinChip(page, "Oleosa").click();
    await dialog(page).getByRole("button", { name: "Finalizar" }).click();

    await expect(page.getByText("Prontuário finalizado.")).toBeVisible();
    const puts = callsTo(calls, "PUT", DRAFT_RECORD_PATH);
    expect(puts).toHaveLength(1);
    expect(puts[0].body?.skin_observations).toEqual([DRAFT_OBSERVATION, "Oleosa"]);
  });

  test("finalizar persiste o produto recém-adicionado antes de finalizar", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const calls = captureProxyCalls(page);
    await gotoDraftAppointment(page);

    await openDrawer(page);
    await dialog(page).getByLabel("Produtos aplicados").fill("Ácido hialurônico");
    await dialog(page).getByLabel("Produtos aplicados").press("Enter");
    await dialog(page).getByRole("button", { name: "Finalizar" }).click();

    await expect(page.getByText("Prontuário finalizado.")).toBeVisible();
    const puts = callsTo(calls, "PUT", DRAFT_RECORD_PATH);
    expect(puts).toHaveLength(1);
    expect(puts[0].body?.applied_products).toEqual([DRAFT_PRODUCT, "Ácido hialurônico"]);
  });

  test("a finalização acontece depois do PUT, nunca antes", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    const calls = captureProxyCalls(page);
    await gotoDraftAppointment(page);

    await openDrawer(page);
    await notesField(page).fill("Evolução consolidada para finalizar.");
    await dialog(page).getByRole("button", { name: "Finalizar" }).click();
    await expect(page.getByText("Prontuário finalizado.")).toBeVisible();

    const sequence = calls
      .filter((call) => call.path === DRAFT_RECORD_PATH || call.path === FINALIZE_PATH)
      .map((call) => `${call.method} ${call.path}`);
    expect(sequence).toEqual([`PUT ${DRAFT_RECORD_PATH}`, `POST ${FINALIZE_PATH}`]);
  });

  test("finalizar anuncia só a finalização, sem o toast da atualização intermediária", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await gotoDraftAppointment(page);

    await openDrawer(page);
    await notesField(page).fill("Evolução consolidada para finalizar.");
    await dialog(page).getByRole("button", { name: "Finalizar" }).click();

    await expect(page.getByText("Prontuário finalizado.")).toBeVisible();
    await expect(page.getByText("Prontuário atualizado.")).toHaveCount(0);
  });

  test("PUT com falha aborta a finalização e mantém o drawer aberto", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const calls = captureProxyCalls(page);
    await stubDraftUpdate(page, {
      status: 500,
      body: apiError("SERVER_ERROR", "Erro interno."),
    });
    await gotoDraftAppointment(page);

    await openDrawer(page);
    await notesField(page).fill("Evolução que o servidor recusou.");
    await dialog(page).getByRole("button", { name: "Finalizar" }).click();

    await expect(page.getByText("Erro interno.")).toBeVisible();
    expect(callsTo(calls, "POST", FINALIZE_PATH)).toHaveLength(0);
    await expect(page.getByText("Prontuário finalizado.")).toHaveCount(0);
    await expect(dialog(page)).toBeVisible();
  });

  test("evolução clínica inválida bloqueia tanto o PUT quanto a finalização", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const calls = captureProxyCalls(page);
    await gotoDraftAppointment(page);

    await openDrawer(page);
    await notesField(page).fill("");
    await dialog(page).getByRole("button", { name: "Finalizar" }).click();

    await expect(page.getByText("Descreva a evolução da sessão")).toBeVisible();
    expect(callsTo(calls, "PUT", DRAFT_RECORD_PATH)).toHaveLength(0);
    expect(callsTo(calls, "POST", FINALIZE_PATH)).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// Prontuário recém-criado: segue editável e não é sobrescrito pelo refetch
// ---------------------------------------------------------------------------

test.describe("prontuário — rascunho recém-criado", () => {
  const createdEntry = {
    id: IDS.recordCreated,
    appointment_id: FRESH_APPOINTMENT,
    date: "2026-07-20",
    procedure_name: "Limpeza de Pele",
    professional_name: "Dra. E2E",
    notes_summary: "Versão que está no servidor.",
    notes: "Versão que está no servidor.",
    skin_observations: [],
    applied_products: [],
    status: "draft",
    photos: [],
    addenda: [],
  };

  async function stubTimelineGainingRecord(page: Page): Promise<void> {
    let fetches = 0;
    await page.route(
      (url) => url.pathname === TIMELINE_URL_PATH,
      async (route) => {
        if (route.request().method() !== "GET") return route.fallback();
        fetches += 1;
        const data = fetches === 1 ? [] : [createdEntry];
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            data,
            meta: { current_page: 1, last_page: 1, per_page: 20, total: data.length },
          }),
        });
      },
    );
  }

  test("texto digitado sobrevive ao refetch que traz o prontuário criado", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await stubTimelineGainingRecord(page);
    await page.goto(recordsUrl(FRESH_APPOINTMENT, "completed"));
    await expect(page.getByText("Nenhum atendimento registrado ainda")).toBeVisible();

    await openDrawer(page);
    await notesField(page).fill("Evolução digitada agora.");
    await dialog(page).getByRole("button", { name: "Salvar prontuário" }).click();
    await expect(page.getByText("Prontuário salvo.")).toBeVisible();
    // Aguarda o rascunho chegar pelo refetch (o botão Finalizar aparece com ele).
    await expect(dialog(page).getByRole("button", { name: "Finalizar" })).toBeVisible();

    await expect(notesField(page)).toHaveValue("Evolução digitada agora.");
  });

  test("campos seguem editáveis depois de salvar o rascunho", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto(recordsUrl(FRESH_APPOINTMENT, "completed"));

    await openDrawer(page);
    await notesField(page).fill("Sessão inicial de limpeza de pele.");
    await dialog(page).getByRole("button", { name: "Salvar prontuário" }).click();
    await expect(page.getByText("Prontuário salvo.")).toBeVisible();

    await expect(notesField(page)).toBeEditable();
    await expect(dialog(page).getByLabel("Produtos aplicados")).toBeEditable();
    await expect(page.getByText(/campos ficam bloqueados/i)).toHaveCount(0);
  });

  test("salvar de novo o rascunho criado usa PUT no prontuário, não outro POST", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const calls = captureProxyCalls(page);
    await page.goto(recordsUrl(FRESH_APPOINTMENT, "completed"));

    await openDrawer(page);
    await notesField(page).fill("Primeira versão da evolução.");
    await dialog(page).getByRole("button", { name: "Salvar prontuário" }).click();
    await expect(page.getByText("Prontuário salvo.")).toBeVisible();

    await notesField(page).fill("Segunda versão da evolução.");
    await dialog(page).getByRole("button", { name: "Salvar alterações" }).click();
    await expect(page.getByText("Prontuário atualizado.")).toBeVisible();

    expect(callsTo(calls, "POST", CREATE_PATH)).toHaveLength(1);
    const puts = callsTo(calls, "PUT", `/api/proxy/api/v1/records/${IDS.recordCreated}`);
    expect(puts).toHaveLength(1);
    expect(puts[0].body?.notes).toBe("Segunda versão da evolução.");
  });
});

// ---------------------------------------------------------------------------
// Prontuário finalizado: imutável no formulário
// ---------------------------------------------------------------------------

test.describe("prontuário — finalizado em somente leitura", () => {
  const FINALIZED_NOTES = "Sessão inicial de limpeza de pele. Extração de comedões na zona T.";
  const FINALIZED_PRODUCT = "Ácido salicílico";

  test("evolução clínica do finalizado é exibida sem permitir edição", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto(recordsUrl(IDS.appointment, "completed"));

    await openDrawer(page);

    await expect(notesField(page)).toHaveValue(FINALIZED_NOTES);
    await expect(notesField(page)).toBeDisabled();
  });

  test("campo de produtos aplicados do finalizado não aceita novas entradas", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto(recordsUrl(IDS.appointment, "completed"));

    await openDrawer(page);

    await expect(dialog(page).getByLabel("Produtos aplicados")).toBeDisabled();
    await expect(dialog(page).getByText(FINALIZED_PRODUCT)).toBeVisible();
  });

  test("observações de pele do finalizado não podem ser marcadas nem desmarcadas", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto(recordsUrl(IDS.appointment, "completed"));

    await openDrawer(page);

    await expect(skinChip(page, "Oleosa")).toBeDisabled();
    await expect(skinChip(page, "Ressecada")).toBeDisabled();
  });

  test("observação registrada no finalizado volta marcada e travada", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.route(
      (url) => url.pathname === TIMELINE_URL_PATH,
      async (route) => {
        if (route.request().method() !== "GET") return route.fallback();
        const data = TIMELINE.map((entry) =>
          entry.id === IDS.record ? { ...entry, skin_observations: ["Ressecada"] } : entry,
        );
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            data,
            meta: { current_page: 1, last_page: 1, per_page: 20, total: data.length },
          }),
        });
      },
    );
    await page.goto(recordsUrl(IDS.appointment, "completed"));

    await openDrawer(page);

    await expectChipMarked(page, "Ressecada");
    await expect(skinChip(page, "Ressecada")).toBeDisabled();
  });

  test("prontuário finalizado não oferece salvar nem finalizar de novo", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    // Espera o estado de somente-leitura: antes de carregar o registro o drawer
    // ainda não sabe que o prontuário é imutável.
    await openFinalizedRecord(page);

    await expect(dialog(page).getByRole("button", { name: "Salvar alterações" })).toHaveCount(0);
    await expect(dialog(page).getByRole("button", { name: "Salvar prontuário" })).toHaveCount(0);
    await expect(dialog(page).getByRole("button", { name: "Finalizar" })).toHaveCount(0);
  });

  test("abrir o finalizado não dispara nenhuma escrita no prontuário", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const calls = captureProxyCalls(page);
    await page.goto(recordsUrl(IDS.appointment, "completed"));

    await openDrawer(page);
    await expect(page.getByText("Prontuário finalizado — somente leitura.")).toBeVisible();

    const writes = calls.filter(
      (call) => call.method !== "GET" && call.path.includes(`/records/${IDS.record}`),
    );
    expect(writes).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// Produtos aplicados: lista sem duplicatas dentro da sessão
// ---------------------------------------------------------------------------

function productField(page: Page): Locator {
  return dialog(page).getByLabel("Produtos aplicados");
}

/** Digita o produto e confirma com Enter, como o usuário faz na tela. */
async function typeProduct(page: Page, value: string): Promise<void> {
  await productField(page).fill(value);
  await productField(page).press("Enter");
  await expect(productField(page)).toHaveValue("");
}

/**
 * Chip do produto: o `span` da lista, sensível à caixa e ao acento. Ancorar no
 * elemento distingue o chip do `li` de mesmo texto na lista de sugestões, que
 * fica montado no drawer mesmo quando não está visível.
 */
function productChip(page: Page, value: string): Locator {
  return dialog(page).locator("span").filter({ hasText: exactText(value) });
}

/** Salva o rascunho e devolve os produtos que foram enviados ao servidor. */
async function saveAndReadProducts(page: Page, calls: ProxyCall[]): Promise<unknown> {
  await dialog(page).getByRole("button", { name: "Salvar alterações" }).click();
  await expect(page.getByText("Prontuário atualizado.")).toBeVisible();
  return callsTo(calls, "PUT", DRAFT_RECORD_PATH)[0].body?.applied_products;
}

test.describe("prontuário — produtos aplicados", () => {
  test("produto já na lista, digitado em outra caixa, não vira um segundo item", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await gotoDraftAppointment(page);

    await openDrawer(page);
    await expect(productChip(page, DRAFT_PRODUCT)).toHaveCount(1);
    await typeProduct(page, "vitamina c");

    await expect(productChip(page, DRAFT_PRODUCT)).toHaveCount(1);
    await expect(productChip(page, "vitamina c")).toHaveCount(0);
  });

  test("a grafia original do produto é preservada quando a repetição é ignorada", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await gotoDraftAppointment(page);

    await openDrawer(page);
    await typeProduct(page, "vitamina c");

    await expect(productChip(page, DRAFT_PRODUCT)).toBeVisible();
  });

  test("repetição em caixa alta também não duplica o produto", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await gotoDraftAppointment(page);

    await openDrawer(page);
    await typeProduct(page, "VITAMINA C");

    await expect(productChip(page, DRAFT_PRODUCT)).toHaveCount(1);
    await expect(productChip(page, "VITAMINA C")).toHaveCount(0);
  });

  test("produto repetido em outra caixa não chega ao servidor no salvamento", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const calls = captureProxyCalls(page);
    await gotoDraftAppointment(page);

    await openDrawer(page);
    await typeProduct(page, "vitamina c");

    expect(await saveAndReadProducts(page, calls)).toEqual([DRAFT_PRODUCT]);
  });

  test("produto novo continua sendo adicionado à lista", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await gotoDraftAppointment(page);

    await openDrawer(page);
    await typeProduct(page, "Niacinamida");

    await expect(productChip(page, "Niacinamida")).toBeVisible();
    await expect(productChip(page, DRAFT_PRODUCT)).toBeVisible();
  });

  test("produto novo é enviado ao servidor junto dos que já estavam no rascunho", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const calls = captureProxyCalls(page);
    await gotoDraftAppointment(page);

    await openDrawer(page);
    await typeProduct(page, "Niacinamida");

    expect(await saveAndReadProducts(page, calls)).toEqual([DRAFT_PRODUCT, "Niacinamida"]);
  });

  test("produto com acento é distinto do mesmo produto sem acento", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await gotoDraftAppointment(page);

    await openDrawer(page);
    await typeProduct(page, "Ácido");
    await typeProduct(page, "acido");

    await expect(productChip(page, "Ácido")).toBeVisible();
    await expect(productChip(page, "acido")).toBeVisible();
  });

  test("as duas grafias, com e sem acento, chegam ao servidor", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    const calls = captureProxyCalls(page);
    await gotoDraftAppointment(page);

    await openDrawer(page);
    await typeProduct(page, "Ácido");
    await typeProduct(page, "acido");

    expect(await saveAndReadProducts(page, calls)).toEqual([DRAFT_PRODUCT, "Ácido", "acido"]);
  });
});

// ---------------------------------------------------------------------------
// Evolução clínica: limite de 10.000 caracteres (espelha o backend)
// ---------------------------------------------------------------------------

const NOTES_MAX = 10_000;
const TOO_LONG_NOTES = "a".repeat(NOTES_MAX + 1);
const MAX_LENGTH_NOTES = "a".repeat(NOTES_MAX);
const NOTES_MAX_MESSAGE = "A evolução clínica deve ter no máximo 10.000 caracteres";

test.describe("prontuário — limite da evolução clínica", () => {
  test("evolução acima do limite reprova com a mensagem no campo", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await gotoDraftAppointment(page);

    await openDrawer(page);
    await notesField(page).fill(TOO_LONG_NOTES);
    await dialog(page).getByRole("button", { name: "Salvar alterações" }).click();

    await expect(page.getByText(NOTES_MAX_MESSAGE)).toBeVisible();
  });

  test("evolução acima do limite não dispara a atualização do rascunho", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const calls = captureProxyCalls(page);
    await gotoDraftAppointment(page);

    await openDrawer(page);
    await notesField(page).fill(TOO_LONG_NOTES);
    await dialog(page).getByRole("button", { name: "Salvar alterações" }).click();

    await expect(page.getByText(NOTES_MAX_MESSAGE)).toBeVisible();
    expect(callsTo(calls, "PUT", DRAFT_RECORD_PATH)).toHaveLength(0);
    await expect(page.getByText("Prontuário atualizado.")).toHaveCount(0);
  });

  test("evolução acima do limite bloqueia também a finalização", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    const calls = captureProxyCalls(page);
    await gotoDraftAppointment(page);

    await openDrawer(page);
    await notesField(page).fill(TOO_LONG_NOTES);
    await dialog(page).getByRole("button", { name: "Finalizar" }).click();

    await expect(page.getByText(NOTES_MAX_MESSAGE)).toBeVisible();
    expect(callsTo(calls, "PUT", DRAFT_RECORD_PATH)).toHaveLength(0);
    expect(callsTo(calls, "POST", FINALIZE_PATH)).toHaveLength(0);
  });

  test("evolução acima do limite não cria prontuário em atendimento sem registro", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const calls = captureProxyCalls(page);
    await page.goto(recordsUrl(FRESH_APPOINTMENT, "completed"));

    await openDrawer(page);
    await notesField(page).fill(TOO_LONG_NOTES);
    await dialog(page).getByRole("button", { name: "Salvar prontuário" }).click();

    await expect(page.getByText(NOTES_MAX_MESSAGE)).toBeVisible();
    expect(callsTo(calls, "POST", CREATE_PATH)).toHaveLength(0);
    await expect(page.getByText("Prontuário salvo.")).toHaveCount(0);
  });

  test("evolução exatamente no limite é aceita e enviada íntegra", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const calls = captureProxyCalls(page);
    await gotoDraftAppointment(page);

    await openDrawer(page);
    await notesField(page).fill(MAX_LENGTH_NOTES);
    await dialog(page).getByRole("button", { name: "Salvar alterações" }).click();

    await expect(page.getByText("Prontuário atualizado.")).toBeVisible();
    const puts = callsTo(calls, "PUT", DRAFT_RECORD_PATH);
    expect(puts).toHaveLength(1);
    expect(puts[0].body?.notes).toBe(MAX_LENGTH_NOTES);
    await expect(page.getByText(NOTES_MAX_MESSAGE)).toHaveCount(0);
  });

  test("evolução abaixo do mínimo segue reprovando com a mensagem do mínimo", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await gotoDraftAppointment(page);

    await openDrawer(page);
    await notesField(page).fill("ok");
    await dialog(page).getByRole("button", { name: "Salvar alterações" }).click();

    await expect(page.getByText("Descreva a evolução da sessão")).toBeVisible();
    await expect(page.getByText(NOTES_MAX_MESSAGE)).toHaveCount(0);
  });
});

// ---------------------------------------------------------------------------
// Prontuário finalizado -> adendo (atendimento com registro na timeline)
// ---------------------------------------------------------------------------

const ADDENDA_PATH = `/api/proxy/api/v1/records/${IDS.record}/addenda`;

type AddendumPayload = {
  id: string;
  notes: string;
  created_at: string;
  author_name?: string | null;
};

/** Serve a timeline do stub trocando os adendos do prontuário finalizado. */
async function stubFinalizedAddenda(
  page: Page,
  addendaFor: () => AddendumPayload[],
): Promise<void> {
  await page.route(
    (url) => url.pathname === TIMELINE_URL_PATH,
    async (route) => {
      if (route.request().method() !== "GET") return route.fallback();
      const data = TIMELINE.map((entry) =>
        entry.id === IDS.record ? { ...entry, addenda: addendaFor() } : entry,
      );
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data,
          meta: { current_page: 1, last_page: 1, per_page: 20, total: data.length },
        }),
      });
    },
  );
}

function addendumItems(page: Page): Locator {
  return dialog(page).getByRole("listitem");
}

/** Abre o prontuário finalizado que tem adendos na timeline. */
async function openFinalizedRecord(page: Page): Promise<void> {
  await page.goto(recordsUrl(IDS.appointment, "completed"));
  await openDrawer(page);
  await expect(page.getByText("Prontuário finalizado — somente leitura.")).toBeVisible();
}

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

  test("adendo já registrado no prontuário finalizado aparece na lista", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await openFinalizedRecord(page);

    await expect(addendumItems(page)).toHaveCount(1);
    await expect(addendumItems(page).first()).toContainText(RECORD_ADDENDUM.notes);
    await expect(page.getByText("Nenhum adendo registrado.")).toHaveCount(0);
  });

  test("adendo exibe o autor e a data/hora de criação", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await openFinalizedRecord(page);

    // created_at "2026-07-02T09:00:00" formatado em pt-BR.
    await expect(addendumItems(page).first()).toContainText("Profissional E2E");
    await expect(addendumItems(page).first()).toContainText("02/07/2026, 09:00");
  });

  test("adendos são listados do mais antigo para o mais recente", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await stubFinalizedAddenda(page, () => [
      {
        id: "dddddddd-dddd-4ddd-8ddd-ddddddddddd2",
        notes: "Segundo adendo, registrado depois.",
        author_name: "Dra. E2E",
        created_at: "2026-07-05T14:00:00",
      },
      {
        id: "dddddddd-dddd-4ddd-8ddd-ddddddddddd1",
        notes: "Primeiro adendo, registrado antes.",
        author_name: "Dra. E2E",
        created_at: "2026-07-03T08:00:00",
      },
    ]);
    await openFinalizedRecord(page);

    await expect(addendumItems(page)).toHaveCount(2);
    await expect(addendumItems(page).nth(0)).toContainText("Primeiro adendo, registrado antes.");
    await expect(addendumItems(page).nth(1)).toContainText("Segundo adendo, registrado depois.");
  });

  test("lista de adendos reflete o que a timeline devolve, sem conteúdo fixo", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await stubFinalizedAddenda(page, () => [
      {
        id: "dddddddd-dddd-4ddd-8ddd-ddddddddddd3",
        notes: "Adendo vindo apenas da linha do tempo.",
        author_name: "Dr. Timeline",
        created_at: "2026-07-04T11:30:00",
      },
    ]);
    await openFinalizedRecord(page);

    await expect(addendumItems(page)).toHaveCount(1);
    await expect(addendumItems(page).first()).toContainText(
      "Adendo vindo apenas da linha do tempo.",
    );
    await expect(dialog(page).getByText(RECORD_ADDENDUM.notes)).toHaveCount(0);
  });

  test("adendo sem autor informado é atribuído a autor não identificado", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await stubFinalizedAddenda(page, () => [
      {
        id: "dddddddd-dddd-4ddd-8ddd-ddddddddddd4",
        notes: "Adendo sem autor no payload.",
        author_name: null,
        created_at: "2026-07-04T11:30:00",
      },
    ]);
    await openFinalizedRecord(page);

    await expect(addendumItems(page).first()).toContainText("Autor não identificado");
    await expect(addendumItems(page).first()).toContainText("04/07/2026, 11:30");
  });

  test("adendo sem o campo de autor também cai no autor não identificado", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await stubFinalizedAddenda(page, () => [
      {
        id: "dddddddd-dddd-4ddd-8ddd-ddddddddddd5",
        notes: "Adendo sem a chave author_name.",
        created_at: "2026-07-04T11:30:00",
      },
    ]);
    await openFinalizedRecord(page);

    await expect(addendumItems(page).first()).toContainText("Autor não identificado");
  });

  test("prontuário finalizado sem adendos avisa que nenhum foi registrado", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto(recordsUrl(IDS.appointmentNoAddenda, "completed"));

    await openDrawer(page);
    await expect(page.getByText("Prontuário finalizado — somente leitura.")).toBeVisible();

    await expect(dialog(page).getByText("Nenhum adendo registrado.")).toBeVisible();
    await expect(addendumItems(page)).toHaveCount(0);
  });

  test("adendo recém-criado entra na lista sem recarregar a página", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const created: AddendumPayload = {
      id: "dddddddd-dddd-4ddd-8ddd-ddddddddddd6",
      notes: "Retorno antecipado para 15 dias.",
      author_name: "Profissional E2E",
      created_at: "2026-07-06T16:45:00",
    };
    let persisted = false;

    await stubFinalizedAddenda(page, () =>
      persisted ? [RECORD_ADDENDUM, created] : [RECORD_ADDENDUM],
    );
    await page.route(
      (url) => url.pathname === ADDENDA_PATH,
      async (route) => {
        if (route.request().method() !== "POST") return route.fallback();
        persisted = true;
        await route.fulfill({
          status: 201,
          contentType: "application/json",
          body: JSON.stringify({ data: created }),
        });
      },
    );

    await openFinalizedRecord(page);
    await expect(addendumItems(page)).toHaveCount(1);
    // Marca a sessão de página atual: um reload apagaria o marcador.
    await page.evaluate(() => Object.assign(window, { __e2eSamePage: true }));

    await page.getByLabel("Adendos").fill(created.notes);
    await page.getByRole("button", { name: "Adicionar adendo" }).click();

    await expect(addendumItems(page)).toHaveCount(2);
    await expect(addendumItems(page).nth(1)).toContainText(created.notes);
    expect(await page.evaluate(() => "__e2eSamePage" in window)).toBe(true);
  });

  test("falha ao salvar o adendo mantém a lista intacta e informa o erro", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.route(
      (url) => url.pathname === ADDENDA_PATH,
      async (route) => {
        if (route.request().method() !== "POST") return route.fallback();
        await route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify(apiError("SERVER_ERROR", "Erro interno.")),
        });
      },
    );
    await openFinalizedRecord(page);

    await page.getByLabel("Adendos").fill("Adendo que o servidor recusou.");
    await page.getByRole("button", { name: "Adicionar adendo" }).click();

    await expect(page.getByText("Erro interno.")).toBeVisible();
    await expect(page.getByText("Adendo adicionado.")).toHaveCount(0);
    await expect(addendumItems(page)).toHaveCount(1);
    await expect(addendumItems(page).first()).toContainText(RECORD_ADDENDUM.notes);
  });
});
