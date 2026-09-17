import { expect, test, type Locator, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { IDS } from "./stub/fixtures";

const NOW = "2026-08-03T11:00:00Z";
const AGENDA_DATE = "2026-08-03";

const PROC_B = "22222222-2222-4222-8222-2222222222b2";
const PROF_B = { id: "33333333-3333-4333-8333-3333333333b3", name: "Dr. Substituto E2E" };
const ROOM_B = { id: "44444444-4444-4444-8444-4444444444b4", name: "Sala 2" };

const APPOINTMENT = {
  id: IDS.appointment,
  status: "confirmed",
  starts_at: "2026-08-03T14:00:00Z",
  ends_at: "2026-08-03T15:00:00Z",
  notes: "Trazer exames anteriores",
  client_id: IDS.client,
  professional_id: IDS.professional,
  procedure_id: IDS.procedure,
  room_id: IDS.room,
  equipment_id: null,
  client: { id: IDS.client, name: "Paciente E2E" },
  professional: { id: IDS.professional, name: "Dra. E2E" },
  procedure: { id: IDS.procedure, name: "Limpeza de Pele", duration_minutes: 60 },
  room: { id: IDS.room, name: "Sala 1" },
  created_at: "2026-08-01T12:00:00",
};

// A availability do backend NÃO ignora o próprio agendamento: as 10:00 (que ele
// ocupa) não voltam na lista. Offset da clínica, como o backend responde.
const AVAILABILITY_WITHOUT_OWN_SLOT = [
  "2026-08-03T09:00:00-04:00",
  "2026-08-03T11:00:00-04:00",
];

// --- helpers de stub client-side -------------------------------------------

async function stubAgenda(page: Page, appointments: unknown[]): Promise<void> {
  await page.route(
    (url) => url.pathname === "/api/proxy/api/v1/appointments",
    async (route) => {
      if (route.request().method() !== "GET") return route.fallback();
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: appointments }),
      });
    },
  );
}

async function stubAvailability(page: Page, slots: string[]): Promise<void> {
  await page.route(
    (url) => url.pathname === "/api/proxy/api/v1/appointments/availability",
    async (route) => {
      if (route.request().method() !== "GET") return route.fallback();
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: slots }),
      });
    },
  );
}

type PutResponse = { status: number; body: unknown };

// Intercepta o PUT do agendamento, guardando os corpos enviados em `sink`.
async function stubUpdate(
  page: Page,
  response: PutResponse,
  sink?: Record<string, unknown>[],
): Promise<void> {
  await page.route(
    (url) => /^\/api\/proxy\/api\/v1\/appointments\/[^/]+$/.test(url.pathname),
    async (route) => {
      if (route.request().method() !== "PUT") return route.fallback();
      sink?.push(route.request().postDataJSON() as Record<string, unknown>);
      await route.fulfill({
        status: response.status,
        contentType: "application/json",
        body: JSON.stringify(response.body),
      });
    },
  );
}

const updateOk: PutResponse = { status: 200, body: { data: APPOINTMENT } };

// Encadeamento procedimento -> profissionais/salas para os testes que trocam
// recursos (o stub base só tem um procedimento).
type Chain = { professionals: { id: string; name: string }[]; rooms: { id: string; name: string }[] };

async function stubProcedureChain(
  page: Page,
  procedures: { id: string; name: string; duration_minutes: number }[],
  chain: Record<string, Chain>,
): Promise<void> {
  await page.route(
    (url) => url.pathname.startsWith("/api/proxy/api/v1/procedures"),
    async (route) => {
      if (route.request().method() !== "GET") return route.fallback();
      const { pathname } = new URL(route.request().url());

      if (pathname === "/api/proxy/api/v1/procedures") {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            data: procedures.map((p) => ({ ...p, is_active: true })),
            meta: { current_page: 1, last_page: 1, per_page: 15, total: procedures.length },
          }),
        });
      }

      const match = /\/procedures\/([^/]+)\/(professionals|rooms)$/.exec(pathname);
      const entry = match ? chain[match[1]] : undefined;
      if (!match || !entry) return route.fallback();

      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: match[2] === "professionals" ? entry.professionals : entry.rooms,
        }),
      });
    },
  );
}

// --- helpers de UI ----------------------------------------------------------

const editDrawer = (page: Page): Locator =>
  page.getByRole("dialog").filter({ hasText: "Editar agendamento" });

const detailsDrawer = (page: Page): Locator =>
  page.getByRole("dialog").filter({ hasText: "Iniciar atendimento" });

const agendaBlock = (page: Page): Locator =>
  page.getByRole("button", { name: /10:00.*Paciente E2E/ });

// Combobox do drawer identificado pelo texto exibido (valor ou placeholder).
function comboboxWith(page: Page, text: string): Locator {
  return editDrawer(page)
    .getByRole("combobox")
    .filter({ hasText: new RegExp(`^${text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`) });
}

async function openEdit(page: Page): Promise<void> {
  await page.goto("/appointments");
  await agendaBlock(page).click();
  await page.getByRole("button", { name: "Editar", exact: true }).click();
  await expect(editDrawer(page)).toBeVisible();
}

async function timeOptions(page: Page): Promise<Locator> {
  await editDrawer(page).getByLabel("Horário *").click();
  return page.getByRole("option");
}

test.beforeEach(async ({ page, context }) => {
  await seedAuth(context, { role: "admin" });
  await page.clock.setFixedTime(new Date(NOW));
  await stubAgenda(page, [APPOINTMENT]);
  await stubAvailability(page, AVAILABILITY_WITHOUT_OWN_SLOT);
});

// ---------------------------------------------------------------------------
// Entrada na edição pelo drawer de detalhes
// ---------------------------------------------------------------------------

test.describe("acesso à edição pelo drawer de detalhes", () => {
  test("agendamento futuro e confirmado oferece o botão Editar", async ({ page }) => {
    await page.goto("/appointments");
    await agendaBlock(page).click();

    await expect(page.getByRole("button", { name: "Editar", exact: true })).toBeVisible();
  });

  test("agendamento cancelado não oferece o botão Editar", async ({ page }) => {
    await stubAgenda(page, [{ ...APPOINTMENT, status: "cancelled" }]);
    await page.goto("/appointments");
    await agendaBlock(page).click();

    await expect(page.getByRole("button", { name: "Editar", exact: true })).toBeHidden();
  });

  test("agendamento que já terminou não oferece o botão Editar", async ({ page }) => {
    // Mesmo agendamento (10:00–11:00 na clínica), mas com o agora às 14:00 na clínica.
    await page.clock.setFixedTime(new Date("2026-08-03T18:00:00Z"));
    await page.goto("/appointments");
    await agendaBlock(page).click();

    await expect(page.getByRole("button", { name: "Editar", exact: true })).toBeHidden();
  });

  test("clicar em Editar abre o drawer de edição", async ({ page }) => {
    await openEdit(page);

    await expect(
      editDrawer(page).getByRole("heading", { name: "Editar agendamento" }),
    ).toBeVisible();
  });

  test("clicar em Editar fecha o drawer de detalhes", async ({ page }) => {
    await openEdit(page);

    await expect(detailsDrawer(page)).toBeHidden();
  });
});

test.describe("pré-preenchimento do formulário de edição", () => {
  test.beforeEach(async ({ page }) => {
    await openEdit(page);
  });

  test("o paciente do agendamento é exibido no campo travado", async ({ page }) => {
    await expect(comboboxWith(page, "Paciente E2E")).toBeVisible();
  });

  test("o campo de paciente fica desabilitado", async ({ page }) => {
    await expect(comboboxWith(page, "Paciente E2E")).toBeDisabled();
  });

  test("o campo de paciente explica que ele não pode ser alterado", async ({ page }) => {
    await expect(
      editDrawer(page).getByText("O paciente não pode ser alterado na edição."),
    ).toBeVisible();
  });

  test("o procedimento do agendamento vem selecionado", async ({ page }) => {
    await expect(comboboxWith(page, "Limpeza de Pele (60min)")).toBeVisible();
  });

  test("a data vem preenchida com o dia do agendamento", async ({ page }) => {
    await expect(editDrawer(page).getByLabel("Data *")).toHaveValue(AGENDA_DATE);
  });

  test("o horário vem preenchido com a hora do agendamento no fuso da clínica", async ({ page }) => {
    await expect(editDrawer(page).getByLabel("Horário *")).toContainText("10:00");
  });

  test("o profissional do agendamento vem selecionado", async ({ page }) => {
    await expect(comboboxWith(page, "Dra. E2E")).toBeVisible();
  });

  test("a sala do agendamento vem selecionada", async ({ page }) => {
    await expect(comboboxWith(page, "Sala 1")).toBeVisible();
  });

  test("as observações vêm preenchidas com as do agendamento", async ({ page }) => {
    await expect(editDrawer(page).getByLabel("Observações")).toHaveValue(
      "Trazer exames anteriores",
    );
  });

  test("reabrir a edição descarta as alterações não salvas", async ({ page }) => {
    await editDrawer(page).getByLabel("Observações").fill("rascunho descartado");
    await editDrawer(page).getByRole("button", { name: "Cancelar" }).click();

    await agendaBlock(page).click();
    await page.getByRole("button", { name: "Editar", exact: true }).click();

    await expect(editDrawer(page).getByLabel("Observações")).toHaveValue(
      "Trazer exames anteriores",
    );
  });
});

test.describe("agendamento sem observações", () => {
  test("o campo de observações abre vazio", async ({ page }) => {
    await stubAgenda(page, [{ ...APPOINTMENT, notes: null }]);
    await openEdit(page);

    await expect(editDrawer(page).getByLabel("Observações")).toHaveValue("");
  });
});

// ---------------------------------------------------------------------------
// Horário do próprio agendamento mesclado na lista de slots
// ---------------------------------------------------------------------------

test.describe("horário ocupado pelo próprio agendamento", () => {
  test("continua selecionável mesmo fora da availability", async ({ page }) => {
    await openEdit(page);

    await expect((await timeOptions(page)).filter({ hasText: "10:00" })).toHaveCount(1);
  });

  test("aparece na posição cronológica correta entre os slots livres", async ({ page }) => {
    await openEdit(page);

    // A availability vem em -04:00 e o agendamento em UTC: ordenar as strings
    // jogaria o 10:00 (14:00Z) para o fim da lista.
    await expect(await timeOptions(page)).toHaveText(["09:00", "10:00", "11:00"]);
  });

  test("não é duplicado quando a availability já o inclui", async ({ page }) => {
    await stubAvailability(page, [
      "2026-08-03T09:00:00-04:00",
      "2026-08-03T10:00:00-04:00",
      "2026-08-03T11:00:00-04:00",
    ]);
    await openEdit(page);

    await expect((await timeOptions(page)).filter({ hasText: "10:00" })).toHaveCount(1);
  });

  test("deixa de ser oferecido ao trocar o profissional", async ({ page }) => {
    await stubProcedureChain(
      page,
      [{ id: IDS.procedure, name: "Limpeza de Pele", duration_minutes: 60 }],
      {
        [IDS.procedure]: {
          professionals: [{ id: IDS.professional, name: "Dra. E2E" }, PROF_B],
          rooms: [{ id: IDS.room, name: "Sala 1" }],
        },
      },
    );
    await openEdit(page);
    // Guarda: com os recursos originais o horário está mesclado na lista.
    await expect(await timeOptions(page)).toHaveText(["09:00", "10:00", "11:00"]);
    await page.keyboard.press("Escape");

    await comboboxWith(page, "Dra. E2E").click();
    await page.getByRole("option", { name: PROF_B.name }).click();

    await expect(await timeOptions(page)).toHaveText(["09:00", "11:00"]);
  });

  test("deixa de ser oferecido ao trocar o procedimento", async ({ page }) => {
    const sameResources: Chain = {
      professionals: [{ id: IDS.professional, name: "Dra. E2E" }],
      rooms: [{ id: IDS.room, name: "Sala 1" }],
    };
    await stubProcedureChain(
      page,
      [
        { id: IDS.procedure, name: "Limpeza de Pele", duration_minutes: 60 },
        { id: PROC_B, name: "Massagem Relaxante", duration_minutes: 45 },
      ],
      { [IDS.procedure]: sameResources, [PROC_B]: sameResources },
    );
    await openEdit(page);
    await expect(await timeOptions(page)).toHaveText(["09:00", "10:00", "11:00"]);
    await page.keyboard.press("Escape");

    await comboboxWith(page, "Limpeza de Pele (60min)").click();
    await page.getByRole("option", { name: "Massagem Relaxante (45min)" }).click();

    await expect(await timeOptions(page)).toHaveText(["09:00", "11:00"]);
  });

  test("deixa de ser oferecido ao trocar a data", async ({ page }) => {
    await openEdit(page);
    await expect(await timeOptions(page)).toHaveText(["09:00", "10:00", "11:00"]);
    await page.keyboard.press("Escape");

    await editDrawer(page).getByLabel("Data *").fill("2026-08-04");

    await expect(await timeOptions(page)).toHaveText(["09:00", "11:00"]);
  });
});

// ---------------------------------------------------------------------------
// Corpo do PUT
// ---------------------------------------------------------------------------

test.describe("payload do PUT de edição", () => {
  async function saveAndCapture(
    page: Page,
    prepare?: (page: Page) => Promise<void>,
  ): Promise<Record<string, unknown>> {
    const bodies: Record<string, unknown>[] = [];
    await stubUpdate(page, updateOk, bodies);
    await openEdit(page);
    if (prepare) await prepare(page);
    await editDrawer(page).getByRole("button", { name: "Salvar alterações" }).click();
    await expect.poll(() => bodies.length).toBe(1);
    return bodies[0];
  }

  test("o PUT vai para o endpoint do agendamento editado", async ({ page }) => {
    const urls: string[] = [];
    page.on("request", (r) => {
      if (r.method() === "PUT") urls.push(new URL(r.url()).pathname);
    });
    await saveAndCapture(page);

    expect(urls).toContain(`/api/proxy/api/v1/appointments/${IDS.appointment}`);
  });

  test("o corpo não envia client_id", async ({ page }) => {
    const body = await saveAndCapture(page);

    expect(body).not.toHaveProperty("client_id");
  });

  test("o corpo envia os recursos selecionados", async ({ page }) => {
    const body = await saveAndCapture(page);

    expect(body).toMatchObject({
      professional_id: IDS.professional,
      procedure_id: IDS.procedure,
      room_id: IDS.room,
    });
  });

  test("o starts_at reflete o horário escolhido no formulário", async ({ page }) => {
    const body = await saveAndCapture(page, async (p) => {
      await p.getByLabel("Horário *").click();
      await p.getByRole("option", { name: "11:00" }).click();
    });

    // 11:00 no fuso da clínica (America/Manaus) = 15:00Z.
    expect(new Date(body.starts_at as string).toISOString()).toBe("2026-08-03T15:00:00.000Z");
  });

  test("as observações são enviadas sem espaços nas pontas", async ({ page }) => {
    const body = await saveAndCapture(page, async (p) => {
      await editDrawer(p).getByLabel("Observações").fill("   Revisar alergias   ");
    });

    expect(body.notes).toBe("Revisar alergias");
  });

  test("observação esvaziada é enviada como null", async ({ page }) => {
    const body = await saveAndCapture(page, async (p) => {
      await editDrawer(p).getByLabel("Observações").fill("");
    });

    expect(body.notes).toBeNull();
  });

  test("a chave notes está sempre presente no corpo", async ({ page }) => {
    const body = await saveAndCapture(page, async (p) => {
      await editDrawer(p).getByLabel("Observações").fill("");
    });

    expect(Object.keys(body)).toContain("notes");
  });

  test("observação só com espaços é enviada como null", async ({ page }) => {
    const body = await saveAndCapture(page, async (p) => {
      await editDrawer(p).getByLabel("Observações").fill("   ");
    });

    expect(body.notes).toBeNull();
  });

  test("agendamento sem observações salvo sem tocar no campo envia notes null", async ({
    page,
  }) => {
    await stubAgenda(page, [{ ...APPOINTMENT, notes: null }]);
    const body = await saveAndCapture(page);

    expect(body.notes).toBeNull();
  });

  // A antecedência mínima de 1h só é cobrada quando o horário muda: corrigir
  // apenas a sala precisa reenviar o starts_at original intacto.
  test("corrigir só a sala preserva o horário original", async ({ page }) => {
    await stubProcedureChain(
      page,
      [{ id: IDS.procedure, name: "Limpeza de Pele", duration_minutes: 60 }],
      {
        [IDS.procedure]: {
          professionals: [{ id: IDS.professional, name: "Dra. E2E" }],
          rooms: [
            { id: IDS.room, name: "Sala 1" },
            { id: ROOM_B.id, name: ROOM_B.name },
          ],
        },
      },
    );
    const body = await saveAndCapture(page, async (p) => {
      await comboboxWith(p, "Sala 1").click();
      await p.getByRole("option", { name: ROOM_B.name }).click();
    });

    expect(body).toMatchObject({
      room_id: ROOM_B.id,
      starts_at: "2026-08-03T14:00:00.000Z",
    });
  });

  test("mudar o dia leva o starts_at para a nova data", async ({ page }) => {
    const body = await saveAndCapture(page, async (p) => {
      await editDrawer(p).getByLabel("Data *").fill("2026-08-04");
      await p.getByLabel("Horário *").click();
      await p.getByRole("option", { name: "09:00" }).click();
    });

    // 09:00 na clínica (-04:00) = 13:00Z.
    expect(body).toMatchObject({ starts_at: "2026-08-04T13:00:00.000Z" });
  });

  test("o corpo tem exatamente os campos do contrato de edição", async ({ page }) => {
    const body = await saveAndCapture(page);

    expect(Object.keys(body).sort()).toEqual([
      "notes",
      "procedure_id",
      "professional_id",
      "room_id",
      "starts_at",
    ]);
  });
});

// ---------------------------------------------------------------------------
// Sucesso
// ---------------------------------------------------------------------------

test.describe("edição salva com sucesso", () => {
  test("exibe o toast de sucesso", async ({ page }) => {
    await stubUpdate(page, updateOk);
    await openEdit(page);

    await editDrawer(page).getByRole("button", { name: "Salvar alterações" }).click();

    await expect(page.getByText(/atualizado com sucesso/i)).toBeVisible();
  });

  test("fecha o drawer de edição", async ({ page }) => {
    await stubUpdate(page, updateOk);
    await openEdit(page);

    await editDrawer(page).getByRole("button", { name: "Salvar alterações" }).click();

    await expect(editDrawer(page)).toBeHidden();
  });

  test("recarrega a agenda do dia", async ({ page }) => {
    const agendaRequests: string[] = [];
    page.on("request", (r) => {
      const url = new URL(r.url());
      if (r.method() === "GET" && url.pathname === "/api/proxy/api/v1/appointments") {
        agendaRequests.push(url.search);
      }
    });
    await stubUpdate(page, updateOk);
    await openEdit(page);
    const before = agendaRequests.length;

    await editDrawer(page).getByRole("button", { name: "Salvar alterações" }).click();

    await expect.poll(() => agendaRequests.length).toBeGreaterThan(before);
  });
});

// ---------------------------------------------------------------------------
// A agenda depois do salvamento
// ---------------------------------------------------------------------------

// Reagendar rebaixa o status no backend: um agendamento confirmado volta para
// pending quando o starts_at muda. O `pending` chega à UI como "scheduled".
const RESCHEDULED = {
  ...APPOINTMENT,
  status: "pending",
  starts_at: "2026-08-03T13:00:00Z",
  ends_at: "2026-08-03T14:00:00Z",
};

const NEW_NOTES = "Paciente remarcou por telefone";
const EDITED_IN_PLACE = { ...APPOINTMENT, notes: NEW_NOTES };

// A agenda só passa a responder o estado novo depois que o PUT é aceito — é
// isso que o refetch disparado pela invalidação enxerga.
async function stubAgendaChangingOnSave(page: Page, updated: unknown): Promise<void> {
  let saved = false;

  await page.route(
    (url) => url.pathname === "/api/proxy/api/v1/appointments",
    async (route) => {
      if (route.request().method() !== "GET") return route.fallback();
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: [saved ? updated : APPOINTMENT] }),
      });
    },
  );

  await page.route(
    (url) => /^\/api\/proxy\/api\/v1\/appointments\/[^/]+$/.test(url.pathname),
    async (route) => {
      if (route.request().method() !== "PUT") return route.fallback();
      saved = true;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: updated }),
      });
    },
  );
}

const saveButton = (page: Page): Locator =>
  editDrawer(page).getByRole("button", { name: "Salvar alterações" });

test.describe("a grade reflete o estado salvo", () => {
  test("o agendamento reagendado aparece no novo horário", async ({ page }) => {
    await stubAgendaChangingOnSave(page, RESCHEDULED);
    await openEdit(page);
    await editDrawer(page).getByLabel("Horário *").click();
    await page.getByRole("option", { name: "09:00" }).click();

    await saveButton(page).click();

    await expect(page.getByRole("button", { name: /09:00.*Paciente E2E/ })).toBeVisible();
  });

  test("o agendamento reagendado deixa o horário antigo", async ({ page }) => {
    await stubAgendaChangingOnSave(page, RESCHEDULED);
    await openEdit(page);
    await editDrawer(page).getByLabel("Horário *").click();
    await page.getByRole("option", { name: "09:00" }).click();

    await saveButton(page).click();

    await expect(agendaBlock(page)).toBeHidden();
  });

  test("editar sem mexer no horário mantém o bloco onde estava", async ({ page }) => {
    await stubAgendaChangingOnSave(page, EDITED_IN_PLACE);
    await openEdit(page);
    await editDrawer(page).getByLabel("Observações").fill(NEW_NOTES);

    await saveButton(page).click();

    await expect(agendaBlock(page)).toBeVisible();
  });

  test("os dados novos chegam sem recarregar a página", async ({ page }) => {
    await stubAgendaChangingOnSave(page, EDITED_IN_PLACE);
    let reloaded = false;
    page.on("framenavigated", (f) => {
      if (f === page.mainFrame()) reloaded = true;
    });
    await openEdit(page);
    await editDrawer(page).getByLabel("Observações").fill(NEW_NOTES);
    reloaded = false;

    await saveButton(page).click();
    await agendaBlock(page).click();

    await expect(detailsDrawer(page).getByText(NEW_NOTES)).toBeVisible();
    expect(reloaded).toBe(false);
  });
});

// O status só aparece como texto na lista estreita da agenda; a grade larga o
// distingue por cor de borda.
test.describe("o status exibido na agenda depois de salvar", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  // Na largura estreita o bloco da grade continua no DOM, porém oculto — daí o
  // filtro por visibilidade. O nome do paciente é um span dentro do botão do
  // card, e o clique nele borbulha para o botão.
  const patientOnList = (page: Page): Locator =>
    page.getByText("Paciente E2E", { exact: true }).filter({ visible: true });

  // Ancorado no nome do paciente: a StatusLegend exibe todos os status o tempo
  // todo, então procurar o rótulo na página inteira nunca falharia.
  const statusOnList = (page: Page, label: string): Locator =>
    patientOnList(page).locator("xpath=..").getByText(label, { exact: true });

  async function openEditFromList(page: Page): Promise<void> {
    await page.goto("/appointments");
    await patientOnList(page).click();
    await page.getByRole("button", { name: "Editar", exact: true }).click();
    await expect(editDrawer(page)).toBeVisible();
  }

  test("o agendamento confirmado é exibido como tal antes da edição", async ({ page }) => {
    await stubAgendaChangingOnSave(page, RESCHEDULED);
    await page.goto("/appointments");

    await expect(statusOnList(page, "Confirmado")).toBeVisible();
  });

  test("reagendar rebaixa o status exibido", async ({ page }) => {
    await stubAgendaChangingOnSave(page, RESCHEDULED);
    await openEditFromList(page);
    await editDrawer(page).getByLabel("Horário *").click();
    await page.getByRole("option", { name: "09:00" }).click();

    await saveButton(page).click();

    await expect(statusOnList(page, "Agendado")).toBeVisible();
    await expect(statusOnList(page, "Confirmado")).toBeHidden();
  });

  test("editar sem mexer no horário preserva o status", async ({ page }) => {
    await stubAgendaChangingOnSave(page, EDITED_IN_PLACE);
    await openEditFromList(page);
    await editDrawer(page).getByLabel("Observações").fill(NEW_NOTES);

    await saveButton(page).click();

    await expect(statusOnList(page, "Confirmado")).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Erros ao salvar
// ---------------------------------------------------------------------------

const conflictResponse: PutResponse = {
  status: 409,
  body: {
    conflict: "room",
    suggestions: ["2026-08-03T15:00:00Z"],
    message: "Sala já ocupada neste horário",
  },
};

async function submitWithConflict(page: Page): Promise<void> {
  await stubUpdate(page, conflictResponse);
  await openEdit(page);
  await editDrawer(page).getByRole("button", { name: "Salvar alterações" }).click();
}

test.describe("conflito 409 na edição", () => {
  test("o conflito é exibido inline no drawer", async ({ page }) => {
    await submitWithConflict(page);

    await expect(editDrawer(page).getByText("Sala já ocupada neste horário")).toBeVisible();
  });

  test("o drawer de edição permanece aberto", async ({ page }) => {
    await submitWithConflict(page);

    await expect(editDrawer(page)).toBeVisible();
  });

  test("o conflito não vira toast", async ({ page }) => {
    await submitWithConflict(page);
    await expect(editDrawer(page).getByText("Sala já ocupada neste horário")).toBeVisible();

    await expect(page.locator("[data-sonner-toast]")).toHaveCount(0);
  });

  test("os horários sugeridos são oferecidos como botões", async ({ page }) => {
    await submitWithConflict(page);

    // 15:00Z = 11:00 na clínica.
    await expect(
      editDrawer(page).getByRole("button", { name: "Selecionar horário 11:00" }),
    ).toBeVisible();
  });

  test("aplicar a sugestão preenche o horário do formulário", async ({ page }) => {
    await submitWithConflict(page);

    await editDrawer(page).getByRole("button", { name: "Selecionar horário 11:00" }).click();

    await expect(editDrawer(page).getByLabel("Horário *")).toContainText("11:00");
  });

  test("aplicar a sugestão preenche a data do formulário", async ({ page }) => {
    await stubUpdate(page, {
      status: 409,
      body: {
        conflict: "professional",
        suggestions: ["2026-08-04T13:00:00Z"],
        message: "Profissional indisponível neste horário",
      },
    });
    await openEdit(page);
    await editDrawer(page).getByRole("button", { name: "Salvar alterações" }).click();

    await editDrawer(page).getByRole("button", { name: "Selecionar horário 09:00" }).click();

    await expect(editDrawer(page).getByLabel("Data *")).toHaveValue("2026-08-04");
  });

  test("o banner some ao aplicar a sugestão", async ({ page }) => {
    await submitWithConflict(page);

    await editDrawer(page).getByRole("button", { name: "Selecionar horário 11:00" }).click();

    await expect(editDrawer(page).getByText("Sala já ocupada neste horário")).toBeHidden();
  });
});

test.describe("conflito 409 sem horários sugeridos", () => {
  test("conflito sem horários livres explica o problema mesmo assim", async ({ page }) => {
    await stubUpdate(page, {
      status: 409,
      body: {
        conflict: "equipment",
        suggestions: [],
        message: "Equipamento em uso neste horário",
      },
    });
    await openEdit(page);

    await saveButton(page).click();

    await expect(editDrawer(page).getByText("Equipamento em uso neste horário")).toBeVisible();
  });

  test("conflito sem horários livres não oferece botão de sugestão", async ({ page }) => {
    await stubUpdate(page, {
      status: 409,
      body: {
        conflict: "equipment",
        suggestions: [],
        message: "Equipamento em uso neste horário",
      },
    });
    await openEdit(page);

    await saveButton(page).click();
    await expect(editDrawer(page).getByText("Equipamento em uso neste horário")).toBeVisible();

    await expect(editDrawer(page).getByRole("button", { name: /Selecionar horário/ })).toHaveCount(0);
  });
});

test.describe("envio do formulário de edição", () => {
  // Guarda o corpo e segura a resposta, para o segundo clique acontecer com o
  // primeiro PUT ainda em voo.
  async function stubSlowUpdate(page: Page, sink: Record<string, unknown>[]): Promise<void> {
    await page.route(
      (url) => /^\/api\/proxy\/api\/v1\/appointments\/[^/]+$/.test(url.pathname),
      async (route) => {
        if (route.request().method() !== "PUT") return route.fallback();
        sink.push(route.request().postDataJSON() as Record<string, unknown>);
        await new Promise((resolve) => setTimeout(resolve, 700));
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ data: APPOINTMENT }),
        });
      },
    );
  }

  const savingButton = (page: Page): Locator =>
    editDrawer(page).getByRole("button", { name: "Salvando..." });

  test("o botão avisa que o envio está em andamento", async ({ page }) => {
    await stubSlowUpdate(page, []);
    await openEdit(page);

    await saveButton(page).click();

    await expect(savingButton(page)).toBeVisible();
  });

  test("o botão fica indisponível enquanto o envio está em voo", async ({ page }) => {
    await stubSlowUpdate(page, []);
    await openEdit(page);

    await saveButton(page).click();

    await expect(savingButton(page)).toBeDisabled();
  });

  test("clicar duas vezes em Salvar envia um único PUT", async ({ page }) => {
    const bodies: Record<string, unknown>[] = [];
    await stubSlowUpdate(page, bodies);
    await openEdit(page);

    await saveButton(page).click();
    // O botão some junto com o drawer ao fim do envio; o timeout curto evita
    // que a segunda tentativa fique esperando ele reaparecer.
    await saveButton(page).click({ force: true, timeout: 1500 }).catch(() => {});

    await expect(editDrawer(page)).toBeHidden();
    expect(bodies).toHaveLength(1);
  });

  test("fechar o drawer sem salvar não envia PUT", async ({ page }) => {
    const bodies: Record<string, unknown>[] = [];
    await stubUpdate(page, updateOk, bodies);
    await openEdit(page);
    await editDrawer(page).getByLabel("Observações").fill("Alteração descartada");

    await page.keyboard.press("Escape");

    await expect(editDrawer(page)).toBeHidden();
    expect(bodies).toHaveLength(0);
  });
});

test.describe("regra de negócio recusada (422)", () => {
  const message = "Agendamento que já ocorreu não pode ser editado.";

  test("a mensagem do backend é exibida ao usuário", async ({ page }) => {
    await stubUpdate(page, {
      status: 422,
      body: { error: true, code: "UNPROCESSABLE_ENTITY", message, details: {} },
    });
    await openEdit(page);

    await editDrawer(page).getByRole("button", { name: "Salvar alterações" }).click();

    await expect(page.getByText(message)).toBeVisible();
  });

  test("o drawer permanece aberto para correção", async ({ page }) => {
    await stubUpdate(page, {
      status: 422,
      body: { error: true, code: "UNPROCESSABLE_ENTITY", message, details: {} },
    });
    await openEdit(page);

    await editDrawer(page).getByRole("button", { name: "Salvar alterações" }).click();
    await expect(page.getByText(message)).toBeVisible();

    await expect(editDrawer(page)).toBeVisible();
  });
});

test.describe("falha de rede ao salvar", () => {
  test("erro inesperado do servidor vira toast de erro", async ({ page }) => {
    await stubUpdate(page, {
      status: 500,
      body: { error: true, code: "SERVER_ERROR", message: "", details: {} },
    });
    await openEdit(page);

    await editDrawer(page).getByRole("button", { name: "Salvar alterações" }).click();

    await expect(page.locator("[data-sonner-toast]")).toHaveCount(1);
  });
});
