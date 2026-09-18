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


const FRESH_APPOINTMENT = IDS.appointmentInProgress;

const TIMELINE_PATH = `GET api/v1/clients/${IDS.client}/timeline`;

function timelineEntry(page: Page, procedure: string): Locator {
  return page.getByRole("article").filter({ hasText: procedure });
}

function recordsUrl(appointment?: string): string {
  const qs = appointment ? `?${new URLSearchParams({ appointment })}` : "";
  return `/patients/${IDS.client}/records${qs}`;
}

async function openDrawer(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Prontuário" }).click();
  await expect(drawer(page)).toBeVisible();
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
      page.getByRole("heading", { level: 1, name: "Paciente E2E" }),
    ).toBeVisible();
    // TIMELINE do stub: rascunho + finalizado com adendo + finalizado sem adendo.
    await expect(page.getByRole("tab", { name: /Histórico\s*3/ })).toBeVisible();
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

    await expect(
      page.getByRole("heading", { name: "Não foi possível carregar o histórico" }),
    ).toBeVisible();
    await expect(page.getByText("Nenhum atendimento registrado ainda")).toHaveCount(0);
  });
});

test.describe("prontuário — identificação do paciente", () => {
  test("ficha do paciente indisponível mantém o cabeçalho do prontuário e a ação de registro", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.route(
      (url) => url.pathname === `/api/proxy/api/v1/clients/${IDS.client}`,
      (route) =>
        route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify(apiError("SERVER_ERROR", "Erro interno.")),
        }),
    );

    await page.goto(recordsUrl(IDS.appointment));

    await expect(page.getByRole("heading", { name: "Prontuário do paciente" })).toBeVisible();
    await expect.soft(page.getByRole("button", { name: "Prontuário" })).toBeEnabled();
    await expect.soft(page.getByRole("tab", { name: /Histórico\s*3/ })).toBeVisible();
  });

  test("paciente inativo abre o prontuário com o próprio nome no título e o selo de inativo", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });

    await page.goto(`/patients/${IDS.clientInactive}/records`);

    await expect(
      page.getByRole("heading", { level: 1, name: "Paciente Inativo E2E" }),
    ).toBeVisible();
    await expect.soft(page.getByText(exactText("Inativo"))).toBeVisible();
    await expect.soft(page.getByText("111.111.111-11")).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Comparação de sessões (consome a mesma timeline)
// ---------------------------------------------------------------------------

test.describe("prontuário — comparação de sessões", () => {
  // Stub: Limpeza de Pele (01/07, com fotos antes e depois) é a mais antiga do
  // par; Microagulhamento (15/07) não tem foto alguma.
  async function compareStubPair(page: Page): Promise<Locator> {
    await page.goto(recordsUrl());
    await expect(page.getByRole("tab", { name: /Histórico\s*3/ })).toBeVisible();

    await page
      .getByRole("checkbox", { name: "Selecionar sessão de 01/07/2026 para comparar" })
      .click();
    await page
      .getByRole("checkbox", { name: "Selecionar sessão de 15/07/2026 para comparar" })
      .click();
    await page.getByRole("button", { name: "Comparar sessões" }).click();

    const dialog = page.getByRole("dialog", { name: "Comparar evolução" });
    await expect(dialog).toBeVisible();
    return dialog;
  }

  function compareColumn(dialog: Locator, procedure: string, date: string): Locator {
    return dialog.getByRole("region", { name: `${procedure} em ${date}` });
  }

  test("a sessão com foto exibe a imagem de antes no comparativo", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });

    const dialog = await compareStubPair(page);

    await expect(
      compareColumn(dialog, "Limpeza de Pele", "01/07/2026").getByRole("img", {
        name: "Foto antes 1 da sessão de 01/07/2026",
      }),
    ).toBeVisible();
  });

  test("a sessão sem foto mantém o aviso de ausência no comparativo", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });

    const dialog = await compareStubPair(page);
    const column = compareColumn(dialog, "Microagulhamento", "15/07/2026");

    await expect(column.getByText("Sem foto registrada neste momento")).toBeVisible();
    await expect(column.getByRole("img")).toHaveCount(0);
  });
});

// ---------------------------------------------------------------------------
// A ação de registrar prontuário depende só do atendimento na URL
// ---------------------------------------------------------------------------

test.describe("prontuário — disponibilidade da ação", () => {
  test("com um atendimento na URL a ação abre o formulário do prontuário", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto(recordsUrl(FRESH_APPOINTMENT));

    await expect(page.getByRole("button", { name: "Prontuário" })).toBeEnabled();
    await openDrawer(page);
  });

  test("sem atendimento na URL a tela não oferece a ação nem o formulário", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto(recordsUrl());
    await expect(page.getByRole("tab", { name: /Histórico\s*3/ })).toBeVisible();

    await expect(page.getByRole("button", { name: "Prontuário" })).toHaveCount(0);
    await expect(drawer(page)).toHaveCount(0);
  });
});

// ---------------------------------------------------------------------------
// O servidor é quem barra o prontuário de um atendimento em estado inválido
// ---------------------------------------------------------------------------

const RECORD_STATE_REFUSAL =
  "O prontuário só pode ser criado com o atendimento em andamento ou concluído.";

/** Responde ao POST de criação do prontuário; o resto vai para o stub. */
async function stubRecordCreation(page: Page, response: StubResponse): Promise<void> {
  await page.route(
    (url) => url.pathname === CREATE_PATH,
    async (route) => {
      if (route.request().method() !== "POST") return route.fallback();
      await route.fulfill({
        status: response.status,
        contentType: "application/json",
        body: JSON.stringify(response.body),
      });
    },
  );
}

test.describe("prontuário — atendimento em estado que não aceita registro", () => {
  const TYPED_NOTES = "Evolução digitada num atendimento ainda não iniciado.";

  async function attemptCreation(page: Page, response: StubResponse): Promise<void> {
    await stubRecordCreation(page, response);
    await page.goto(recordsUrl(FRESH_APPOINTMENT));
    await openDrawer(page);
    await notesField(page).fill(TYPED_NOTES);
    await drawer(page).getByRole("button", { name: "Salvar prontuário" }).click();
  }

  test("salvar exibe a recusa do servidor e não anuncia sucesso", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });

    await attemptCreation(page, {
      status: 422,
      body: apiError("VALIDATION_ERROR", "Os dados fornecidos são inválidos.", {
        appointment: [RECORD_STATE_REFUSAL],
      }),
    });

    await expect(page.getByText(RECORD_STATE_REFUSAL)).toBeVisible();
    await expect(page.getByText("Prontuário salvo.")).toHaveCount(0);
  });

  test("a recusa do servidor prevalece sobre a mensagem genérica do erro", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });

    await attemptCreation(page, {
      status: 422,
      body: apiError("VALIDATION_ERROR", "Os dados fornecidos são inválidos.", {
        appointment: [RECORD_STATE_REFUSAL],
      }),
    });
    await expect(page.getByText(RECORD_STATE_REFUSAL)).toBeVisible();

    await expect(page.getByText("Os dados fornecidos são inválidos.")).toHaveCount(0);
  });

  test("a recusa mantém o formulário aberto com o que foi digitado", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });

    await attemptCreation(page, {
      status: 422,
      body: apiError("VALIDATION_ERROR", "Os dados fornecidos são inválidos.", {
        appointment: [RECORD_STATE_REFUSAL],
      }),
    });
    await expect(page.getByText(RECORD_STATE_REFUSAL)).toBeVisible();

    await expect(drawer(page)).toBeVisible();
    await expect(notesField(page)).toHaveValue(TYPED_NOTES);
  });

  test("a recusa não fabrica um rascunho: o formulário segue oferecendo salvar", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });

    await attemptCreation(page, {
      status: 422,
      body: apiError("VALIDATION_ERROR", "Os dados fornecidos são inválidos.", {
        appointment: [RECORD_STATE_REFUSAL],
      }),
    });
    await expect(page.getByText(RECORD_STATE_REFUSAL)).toBeVisible();

    await expect(drawer(page).getByRole("button", { name: "Salvar prontuário" })).toBeVisible();
    await expect(drawer(page).getByRole("button", { name: "Finalizar" })).toHaveCount(0);
  });

  test("recusa sem detalhe por campo cai na mensagem geral do servidor", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });

    await attemptCreation(page, {
      status: 422,
      body: { error: true, code: "VALIDATION_ERROR", message: RECORD_STATE_REFUSAL },
    });

    await expect(page.getByText(RECORD_STATE_REFUSAL)).toBeVisible();
    await expect(page.getByText("Prontuário salvo.")).toHaveCount(0);
  });

  test("corrigido o estado do atendimento, a mesma tela consegue salvar", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    let refused = false;

    await page.route(
      (url) => url.pathname === CREATE_PATH,
      async (route) => {
        if (route.request().method() !== "POST") return route.fallback();
        if (refused) return route.fallback();
        refused = true;
        await route.fulfill({
          status: 422,
          contentType: "application/json",
          body: JSON.stringify(
            apiError("VALIDATION_ERROR", "Os dados fornecidos são inválidos.", {
              appointment: [RECORD_STATE_REFUSAL],
            }),
          ),
        });
      },
    );
    await page.goto(recordsUrl(FRESH_APPOINTMENT));

    await openDrawer(page);
    await notesField(page).fill(TYPED_NOTES);
    await drawer(page).getByRole("button", { name: "Salvar prontuário" }).click();
    await expect(page.getByText(RECORD_STATE_REFUSAL)).toBeVisible();

    await drawer(page).getByRole("button", { name: "Salvar prontuário" }).click();

    await expect(page.getByText("Prontuário salvo.")).toBeVisible();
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
    await page.goto(recordsUrl(FRESH_APPOINTMENT));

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
    await page.goto(recordsUrl(FRESH_APPOINTMENT));

    await openDrawer(page);
    await page.getByLabel("Evolução clínica *").fill("Sessão inicial de limpeza de pele.");
    await page.getByRole("button", { name: "Salvar prontuário" }).click();
    await expect(page.getByText("Prontuário salvo.")).toBeVisible();

    await finalizeWithConfirmation(page);

    // POST /records/:id/finalize -> toast "Prontuário finalizado."
    await expect(page.getByText("Prontuário finalizado.")).toBeVisible();
  });

  test("evolução clínica vazia reprova na validação Zod (pt-BR) e não salva", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto(recordsUrl(FRESH_APPOINTMENT));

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

/** Drawer do prontuário — ancorado no título para não colidir com a confirmação. */
function drawer(page: Page): Locator {
  return page.getByRole("dialog", { name: "Prontuário da sessão" });
}

function confirmDialog(page: Page): Locator {
  return page.getByRole("dialog", { name: "Finalizar prontuário" });
}

/** Botão do rodapé do drawer que pede a finalização. */
function finalizeButton(page: Page): Locator {
  return drawer(page).getByRole("button", { name: "Finalizar", exact: true });
}

/** Botão que confirma a finalização, dentro da caixa de confirmação. */
function confirmButton(page: Page): Locator {
  return confirmDialog(page).getByRole("button", { name: "Finalizar prontuário" });
}

/** Pede a finalização e confirma, como o usuário faz na tela. */
async function finalizeWithConfirmation(page: Page): Promise<void> {
  await finalizeButton(page).click();
  await expect(confirmDialog(page)).toBeVisible();
  await confirmButton(page).click();
}

function notesField(page: Page): Locator {
  return drawer(page).getByLabel("Evolução clínica *");
}

function skinChip(page: Page, option: string): Locator {
  return drawer(page).getByRole("button", { name: option, exact: true });
}

async function expectChipMarked(page: Page, option: string): Promise<void> {
  await expect(skinChip(page, option).locator("span")).toHaveClass(/bg-primary-50/);
}

async function expectChipUnmarked(page: Page, option: string): Promise<void> {
  await expect(skinChip(page, option).locator("span")).toHaveClass(/bg-neutral-100/);
}

/** Abre a tela do atendimento cujo prontuário já está em rascunho no servidor. */
async function gotoDraftAppointment(page: Page): Promise<void> {
  await page.goto(recordsUrl(IDS.appointmentDraft));

  await expect(page.getByRole("tab", { name: /Histórico\s*3/ })).toBeVisible();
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

    await expect(drawer(page).getByText(DRAFT_PRODUCT)).toBeVisible();
  });

  test("campos do rascunho existente ficam editáveis, sem aviso de bloqueio", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await gotoDraftAppointment(page);

    await openDrawer(page);

    await expect(notesField(page)).toBeEditable();
    await expect(drawer(page).getByLabel("Produtos aplicados")).toBeEditable();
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
    await drawer(page).getByRole("button", { name: "Salvar alterações" }).click();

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
    await drawer(page).getByRole("button", { name: "Salvar alterações" }).click();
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
    await drawer(page).getByRole("button", { name: "Salvar alterações" }).click();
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
    await drawer(page).getByRole("button", { name: "Fechar", exact: true }).click();
    await expect(drawer(page)).toBeHidden();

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
    await drawer(page).getByRole("button", { name: "Salvar alterações" }).click();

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
    await drawer(page).getByRole("button", { name: "Salvar alterações" }).click();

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
    await drawer(page).getByRole("button", { name: "Salvar alterações" }).click();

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
    await finalizeWithConfirmation(page);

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
    await drawer(page).getByLabel("Produtos aplicados").fill("Ácido hialurônico");
    await drawer(page).getByLabel("Produtos aplicados").press("Enter");
    await finalizeWithConfirmation(page);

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
    await finalizeWithConfirmation(page);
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
    await finalizeWithConfirmation(page);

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
    await finalizeWithConfirmation(page);

    await expect(page.getByText("Erro interno.")).toBeVisible();
    expect(callsTo(calls, "POST", FINALIZE_PATH)).toHaveLength(0);
    await expect(page.getByText("Prontuário finalizado.")).toHaveCount(0);
    // Desistir da confirmação devolve o prontuário como estava, sem perder o texto.
    await confirmDialog(page).getByRole("button", { name: "Cancelar" }).click();
    await expect(drawer(page)).toBeVisible();
    await expect(notesField(page)).toHaveValue("Evolução que o servidor recusou.");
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
    await finalizeButton(page).click();

    await expect(page.getByText("Descreva a evolução da sessão")).toBeVisible();
    expect(callsTo(calls, "PUT", DRAFT_RECORD_PATH)).toHaveLength(0);
    expect(callsTo(calls, "POST", FINALIZE_PATH)).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// Confirmação antes de finalizar: a finalização é irreversível
// ---------------------------------------------------------------------------

const FINALIZED_RESPONSE = {
  status: 200,
  body: { data: { id: IDS.recordDraft, status: "finalized" } },
};

/** Responde ao POST de finalização; o resto continua indo para o stub. */
async function stubFinalizeResponse(
  page: Page,
  respond: () => StubResponse,
  delayMs = 0,
): Promise<void> {
  await page.route(
    (url) => url.pathname === FINALIZE_PATH,
    async (route) => {
      if (route.request().method() !== "POST") return route.fallback();
      if (delayMs) await new Promise((resolve) => setTimeout(resolve, delayMs));
      const response = respond();
      await route.fulfill({
        status: response.status,
        contentType: "application/json",
        body: JSON.stringify(response.body),
      });
    },
  );
}

/** Abre o rascunho existente e pede a finalização, sem confirmar ainda. */
async function requestFinalize(page: Page): Promise<void> {
  await gotoDraftAppointment(page);
  await openDrawer(page);
  await finalizeButton(page).click();
  await expect(confirmDialog(page)).toBeVisible();
}

test.describe("prontuário — confirmação antes de finalizar", () => {
  test("pedir a finalização avisa que o prontuário ficará somente leitura", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await requestFinalize(page);

    await expect(confirmDialog(page)).toContainText(/somente leitura/i);
  });

  test("a confirmação avisa que o atendimento será concluído", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await requestFinalize(page);

    await expect(confirmDialog(page)).toContainText(/atendimento será concluído/i);
  });

  test("nenhuma finalização é enviada enquanto a confirmação não é aceita", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const calls = captureProxyCalls(page);
    await requestFinalize(page);

    expect(callsTo(calls, "POST", FINALIZE_PATH)).toHaveLength(0);
    expect(callsTo(calls, "PUT", DRAFT_RECORD_PATH)).toHaveLength(0);
  });

  test("confirmar finaliza o prontuário e anuncia a conclusão", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    const calls = captureProxyCalls(page);
    await requestFinalize(page);

    await confirmButton(page).click();

    await expect(page.getByText("Prontuário finalizado.")).toBeVisible();
    expect(callsTo(calls, "POST", FINALIZE_PATH)).toHaveLength(1);
  });

  test("prontuário finalizado fecha o drawer do atendimento", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await requestFinalize(page);

    await confirmButton(page).click();
    await expect(page.getByText("Prontuário finalizado.")).toBeVisible();

    await expect(drawer(page)).toBeHidden();
  });

  test("cancelar a confirmação não finaliza o prontuário", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    const calls = captureProxyCalls(page);
    await requestFinalize(page);

    await confirmDialog(page).getByRole("button", { name: "Cancelar" }).click();

    await expect(confirmDialog(page)).toBeHidden();
    expect(callsTo(calls, "POST", FINALIZE_PATH)).toHaveLength(0);
    await expect(page.getByText("Prontuário finalizado.")).toHaveCount(0);
  });

  test("cancelar devolve o formulário editável", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await requestFinalize(page);

    await confirmDialog(page).getByRole("button", { name: "Cancelar" }).click();

    await expect(drawer(page)).toBeVisible();
    await expect(notesField(page)).toBeEditable();
    await expect(finalizeButton(page)).toBeEnabled();
  });

  test("cancelar preserva a evolução digitada e ainda não salva", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await gotoDraftAppointment(page);

    await openDrawer(page);
    await notesField(page).fill("Evolução digitada e ainda não salva.");
    await finalizeButton(page).click();
    await expect(confirmDialog(page)).toBeVisible();
    await confirmDialog(page).getByRole("button", { name: "Cancelar" }).click();

    await expect(notesField(page)).toHaveValue("Evolução digitada e ainda não salva.");
  });

  test("cancelar preserva o produto adicionado antes de pedir a finalização", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await gotoDraftAppointment(page);

    await openDrawer(page);
    await typeProduct(page, "Niacinamida");
    await finalizeButton(page).click();
    await expect(confirmDialog(page)).toBeVisible();
    await confirmDialog(page).getByRole("button", { name: "Cancelar" }).click();

    await expect(productChip(page, "Niacinamida")).toBeVisible();
  });

  test("Escape fecha a confirmação sem fechar o prontuário por baixo", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await requestFinalize(page);

    await page.keyboard.press("Escape");

    await expect(confirmDialog(page)).toBeHidden();
    await expect(drawer(page)).toBeVisible();
  });

  test("fechar a confirmação pelo X mantém o prontuário aberto", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await requestFinalize(page);

    await confirmDialog(page).getByRole("button", { name: "Fechar" }).click();

    await expect(confirmDialog(page)).toBeHidden();
    await expect(drawer(page)).toBeVisible();
  });

  test("clicar fora da confirmação a fecha e mantém o prontuário aberto", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await requestFinalize(page);

    await page.mouse.click(5, 5);

    await expect(confirmDialog(page)).toBeHidden();
    await expect(drawer(page)).toBeVisible();
  });

  test("Escape na confirmação não dispara a finalização", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    const calls = captureProxyCalls(page);
    await requestFinalize(page);

    await page.keyboard.press("Escape");
    await expect(confirmDialog(page)).toBeHidden();

    expect(callsTo(calls, "POST", FINALIZE_PATH)).toHaveLength(0);
  });

  test("pedir a finalização de novo depois de desistir reabre a confirmação", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await requestFinalize(page);
    await page.keyboard.press("Escape");
    await expect(confirmDialog(page)).toBeHidden();

    await finalizeButton(page).click();

    await expect(confirmDialog(page)).toBeVisible();
  });

  test("evolução clínica vazia mostra o erro no formulário e não abre a confirmação", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await gotoDraftAppointment(page);

    await openDrawer(page);
    await notesField(page).fill("");
    await finalizeButton(page).click();

    await expect(page.getByText("Descreva a evolução da sessão")).toBeVisible();
    await expect(confirmDialog(page)).toHaveCount(0);
  });

  test("evolução clínica curta demais não abre a confirmação", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await gotoDraftAppointment(page);

    await openDrawer(page);
    await notesField(page).fill("ok");
    await finalizeButton(page).click();

    await expect(page.getByText("Descreva a evolução da sessão")).toBeVisible();
    await expect(confirmDialog(page)).toHaveCount(0);
  });

  test("corrigir a evolução reprovada permite chegar à confirmação", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await gotoDraftAppointment(page);

    await openDrawer(page);
    await notesField(page).fill("ok");
    await finalizeButton(page).click();
    await expect(page.getByText("Descreva a evolução da sessão")).toBeVisible();

    await notesField(page).fill("Evolução corrigida antes de finalizar.");
    await finalizeButton(page).click();

    await expect(confirmDialog(page)).toBeVisible();
  });

  test("falha ao finalizar mostra o erro e mantém a confirmação aberta", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await stubFinalizeResponse(page, () => ({
      status: 500,
      body: apiError("SERVER_ERROR", "Erro interno."),
    }));
    await requestFinalize(page);

    await confirmButton(page).click();

    await expect(page.getByText("Erro interno.")).toBeVisible();
    await expect(confirmDialog(page)).toBeVisible();
    await expect(page.getByText("Prontuário finalizado.")).toHaveCount(0);
  });

  test("confirmação segue acionável depois de uma falha na finalização", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    let attempts = 0;
    await stubFinalizeResponse(page, () => {
      attempts += 1;
      return attempts === 1
        ? { status: 500, body: apiError("SERVER_ERROR", "Erro interno.") }
        : FINALIZED_RESPONSE;
    });
    await requestFinalize(page);

    await confirmButton(page).click();
    await expect(page.getByText("Erro interno.")).toBeVisible();
    await confirmButton(page).click();

    await expect(page.getByText("Prontuário finalizado.")).toBeVisible();
    expect(attempts).toBe(2);
  });

  test("PUT recusado durante a finalização mantém a confirmação aberta", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await stubDraftUpdate(page, {
      status: 500,
      body: apiError("SERVER_ERROR", "Erro interno."),
    });
    await requestFinalize(page);

    await confirmButton(page).click();

    await expect(page.getByText("Erro interno.")).toBeVisible();
    await expect(confirmDialog(page)).toBeVisible();
  });

  test("finalização em curso não aceita um segundo disparo", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    const calls = captureProxyCalls(page);
    await stubFinalizeResponse(page, () => FINALIZED_RESPONSE, 1200);
    await requestFinalize(page);

    await confirmButton(page).click();
    await expect(confirmDialog(page).getByRole("button", { name: /^Finaliza/ })).toBeDisabled();

    await expect(page.getByText("Prontuário finalizado.")).toBeVisible();
    expect(callsTo(calls, "POST", FINALIZE_PATH)).toHaveLength(1);
  });
});

// ---------------------------------------------------------------------------
// Prontuário recém-criado: segue editável e não é sobrescrito pelo refetch
// ---------------------------------------------------------------------------

test.describe("prontuário — rascunho recém-criado", () => {
  const createdEntry = {
    id: IDS.recordCreated,
    appointment_id: FRESH_APPOINTMENT,
    date: "2026-07-20T17:00:00.000000Z",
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

  /**
   * Servidor que só passa a conhecer o prontuário depois do POST de criação:
   * o histórico nasce vazio e, a partir da criação, toda consulta devolve o
   * registro — inclusive a que busca o prontuário do atendimento atual.
   */
  async function stubTimelineGainingRecord(page: Page): Promise<void> {
    let created = false;

    await page.route(
      (url) => url.pathname === TIMELINE_URL_PATH,
      async (route) => {
        if (route.request().method() !== "GET") return route.fallback();
        const data = created ? [createdEntry] : [];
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

    await page.route(
      (url) => url.pathname === CREATE_PATH,
      async (route) => {
        if (route.request().method() === "POST") created = true;
        await route.fallback();
      },
    );
  }

  test("texto digitado sobrevive ao refetch que traz o prontuário criado", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await stubTimelineGainingRecord(page);
    await page.goto(recordsUrl(FRESH_APPOINTMENT));
    await expect(page.getByText("Nenhum atendimento registrado ainda")).toBeVisible();

    await openDrawer(page);
    await notesField(page).fill("Evolução digitada agora.");
    await drawer(page).getByRole("button", { name: "Salvar prontuário" }).click();
    await expect(page.getByText("Prontuário salvo.")).toBeVisible();
    // Aguarda o rascunho chegar pelo refetch (o botão Finalizar aparece com ele).
    await expect(drawer(page).getByRole("button", { name: "Finalizar" })).toBeVisible();

    await expect(notesField(page)).toHaveValue("Evolução digitada agora.");
  });

  test("campos seguem editáveis depois de salvar o rascunho", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto(recordsUrl(FRESH_APPOINTMENT));

    await openDrawer(page);
    await notesField(page).fill("Sessão inicial de limpeza de pele.");
    await drawer(page).getByRole("button", { name: "Salvar prontuário" }).click();
    await expect(page.getByText("Prontuário salvo.")).toBeVisible();

    await expect(notesField(page)).toBeEditable();
    await expect(drawer(page).getByLabel("Produtos aplicados")).toBeEditable();
    await expect(page.getByText(/campos ficam bloqueados/i)).toHaveCount(0);
  });

  test("salvar de novo o rascunho criado usa PUT no prontuário, não outro POST", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const calls = captureProxyCalls(page);
    await page.goto(recordsUrl(FRESH_APPOINTMENT));

    await openDrawer(page);
    await notesField(page).fill("Primeira versão da evolução.");
    await drawer(page).getByRole("button", { name: "Salvar prontuário" }).click();
    await expect(page.getByText("Prontuário salvo.")).toBeVisible();

    await notesField(page).fill("Segunda versão da evolução.");
    await drawer(page).getByRole("button", { name: "Salvar alterações" }).click();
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
    await page.goto(recordsUrl(IDS.appointment));

    await openDrawer(page);

    await expect(notesField(page)).toHaveValue(FINALIZED_NOTES);
    await expect(notesField(page)).toBeDisabled();
  });

  test("campo de produtos aplicados do finalizado não aceita novas entradas", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto(recordsUrl(IDS.appointment));

    await openDrawer(page);

    await expect(drawer(page).getByLabel("Produtos aplicados")).toBeDisabled();
    await expect(drawer(page).getByText(FINALIZED_PRODUCT)).toBeVisible();
  });

  test("observações de pele do finalizado não podem ser marcadas nem desmarcadas", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto(recordsUrl(IDS.appointment));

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
    await page.goto(recordsUrl(IDS.appointment));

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

    await expect(drawer(page).getByRole("button", { name: "Salvar alterações" })).toHaveCount(0);
    await expect(drawer(page).getByRole("button", { name: "Salvar prontuário" })).toHaveCount(0);
    await expect(drawer(page).getByRole("button", { name: "Finalizar" })).toHaveCount(0);
  });

  test("abrir o finalizado não dispara nenhuma escrita no prontuário", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const calls = captureProxyCalls(page);
    await page.goto(recordsUrl(IDS.appointment));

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
  return drawer(page).getByLabel("Produtos aplicados");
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
  return drawer(page).locator("span").filter({ hasText: exactText(value) });
}

/** Salva o rascunho e devolve os produtos que foram enviados ao servidor. */
async function saveAndReadProducts(page: Page, calls: ProxyCall[]): Promise<unknown> {
  await drawer(page).getByRole("button", { name: "Salvar alterações" }).click();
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
    await drawer(page).getByRole("button", { name: "Salvar alterações" }).click();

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
    await drawer(page).getByRole("button", { name: "Salvar alterações" }).click();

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
    await finalizeButton(page).click();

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
    await page.goto(recordsUrl(FRESH_APPOINTMENT));

    await openDrawer(page);
    await notesField(page).fill(TOO_LONG_NOTES);
    await drawer(page).getByRole("button", { name: "Salvar prontuário" }).click();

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
    await drawer(page).getByRole("button", { name: "Salvar alterações" }).click();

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
    await drawer(page).getByRole("button", { name: "Salvar alterações" }).click();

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
  return drawer(page).getByRole("listitem");
}

/** Abre o prontuário finalizado que tem adendos na timeline. */
async function openFinalizedRecord(page: Page): Promise<void> {
  await page.goto(recordsUrl(IDS.appointment));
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
    await page.goto(recordsUrl(IDS.appointment));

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
    await expect(drawer(page).getByText(RECORD_ADDENDUM.notes)).toHaveCount(0);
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
    await page.goto(recordsUrl(IDS.appointmentNoAddenda));

    await openDrawer(page);
    await expect(page.getByText("Prontuário finalizado — somente leitura.")).toBeVisible();

    await expect(drawer(page).getByText("Nenhum adendo registrado.")).toBeVisible();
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

  test("adendo criado no prontuário atualiza o cartão da linha do tempo sem recarregar", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    const created: AddendumPayload = {
      id: "dddddddd-dddd-4ddd-8ddd-ddddddddddd7",
      notes: "Reavaliação da oleosidade em 15 dias.",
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

    await page.goto(recordsUrl(IDS.appointment));
    const entry = timelineEntry(page, "Limpeza de Pele");
    await expect(entry.getByText(/^\d+ adendos?$/)).toHaveText("1 adendo");
    // Marca a sessão de página atual: um reload apagaria o marcador.
    await page.evaluate(() => Object.assign(window, { __e2eSamePage: true }));

    await openDrawer(page);
    await page.getByLabel("Adendos").fill(created.notes);
    await page.getByRole("button", { name: "Adicionar adendo" }).click();
    await expect(addendumItems(page)).toHaveCount(2);
    // O cartão por baixo já acompanha a criação, antes de qualquer nova visita.
    // Com o drawer modal aberto o fundo sai da árvore de acessibilidade, então
    // aqui o cartão é alcançado pelo elemento, não pelo papel.
    const entryBehindDrawer = page.locator("article").filter({ hasText: "Limpeza de Pele" });
    await expect.soft(entryBehindDrawer.getByText(/^\d+ adendos?$/)).toHaveText("2 adendos");

    await drawer(page).getByRole("button", { name: "Fechar", exact: true }).click();
    await expect(drawer(page)).toBeHidden();

    await entry.getByRole("button", { name: "ver detalhes", exact: true }).click();
    const cardAddenda = entry.getByRole("list", { name: "Adendos" }).getByRole("listitem");
    await expect.soft(cardAddenda).toHaveCount(2);
    await expect.soft(cardAddenda.nth(1)).toContainText(created.notes);
    expect.soft(await page.evaluate(() => "__e2eSamePage" in window)).toBe(true);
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
