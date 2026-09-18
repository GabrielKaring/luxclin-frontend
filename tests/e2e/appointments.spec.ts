import { expect, test, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { blockProxy, mockProxy } from "./fixtures/proxy-mock";
import { atClinic, IDS } from "./stub/fixtures";


// Trigger de um ControlledSelect, localizado pelo texto exato do placeholder.
function selectTrigger(page: Page, placeholder: string) {
  return page
    .getByRole("dialog")
    .getByRole("combobox")
    .filter({ hasText: new RegExp(`^${placeholder}$`) });
}

// Abre o drawer e preenche todos os campos obrigatórios do form (sem submeter).
// A ordem respeita o encadeamento: procedimento habilita profissional/sala/horário.
async function openAndFillForm(page: Page, date = "2026-08-03"): Promise<void> {
  await page.getByRole("button", { name: "Novo agendamento" }).click();

  await selectTrigger(page, "Selecione o paciente").click();
  await page.getByRole("option", { name: "Paciente E2E" }).click();

  await selectTrigger(page, "Selecione o procedimento").click();
  await page.getByRole("option", { name: "Limpeza de Pele (60min)" }).click();

  await page.getByLabel("Data *").fill(date);

  await selectTrigger(page, "Selecione o profissional").click();
  await page.getByRole("option", { name: "Dra. E2E" }).click();

  await selectTrigger(page, "Selecione a sala").click();
  await page.getByRole("option", { name: "Sala 1" }).click();

  // Com procedimento + profissional + data, o TimeSlotField vira Select de slots.
  await page.getByLabel("Horário *").click();
  await page.getByRole("option", { name: "10:00" }).click();
}

// ---------------------------------------------------------------------------
// Grade da agenda — renderiza o agendamento existente do stub para admin
// ---------------------------------------------------------------------------

// Dia do agendamento canônico do stub. A agenda abre no dia de hoje e pede ao
// backend só esse dia, então o relógio precisa cair sobre o dado.
const STUB_DAY = "2026-08-03";
const STUB_DAY_NOON = new Date(`${STUB_DAY}T12:00:00Z`);

test.describe("grade da agenda", () => {
  test("admin vê o agendamento existente com paciente e horário na grade", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.clock.setFixedTime(STUB_DAY_NOON);
    await page.goto("/appointments");

    // Bloco na coluna do profissional/linha da hora: nome acessível concatena
    // horário + paciente + serviço (AGENDA_KEY carrega APPOINTMENTS do stub).
    await expect(
      page.getByRole("button", { name: /09:00.*Paciente E2E/ }),
    ).toBeVisible();
  });
});

function detailValue(page: Page, label: string) {
  return page
    .getByRole("dialog")
    .locator("dt")
    .filter({ hasText: new RegExp(`^${label}$`) })
    .locator("xpath=following-sibling::dd[1]");
}

const existingBlock = (page: Page) =>
  page.getByRole("button", { name: /09:00.*Paciente E2E/ });

// Override client-side apenas do GET da agenda; os demais lookups continuam
// resolvendo pelo stub.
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

test.describe("detalhes do agendamento existente", () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(STUB_DAY_NOON);
  });

  test("abrir o agendamento da grade exibe o procedimento vindo da API", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/appointments");

    await existingBlock(page).click();

    await expect(detailValue(page, "Procedimento")).toHaveText("Limpeza de Pele");
  });

  test("o intervalo exibido deriva de starts_at/ends_at do agendamento", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/appointments");

    await existingBlock(page).click();

    // starts_at 09:00 / ends_at 10:00 no stub.
    await expect(detailValue(page, "Horário")).toHaveText("09:00 – 10:00");
  });

  test("profissional e sala do agendamento aparecem nos detalhes", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/appointments");

    await existingBlock(page).click();

    await expect(detailValue(page, "Profissional")).toHaveText("Dra. E2E");
    await expect(detailValue(page, "Sala")).toHaveText("Sala 1");
  });

  test("agendamento sem procedimento e sala expandidos não quebra os detalhes", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    // Contrato: `procedure`/`room`/`ends_at` são anuláveis no DTO da API.
    await stubAgenda(page, [
      {
        id: "55555555-5555-4555-8555-555555555555",
        status: "confirmed",
        starts_at: atClinic("2026-08-03", "09:00"),
        ends_at: null,
        notes: null,
        client_id: "11111111-1111-4111-8111-111111111111",
        professional_id: "33333333-3333-4333-8333-333333333333",
        procedure_id: "22222222-2222-4222-8222-222222222222",
        room_id: null,
        equipment_id: null,
        client: { id: "11111111-1111-4111-8111-111111111111", name: "Paciente E2E" },
        professional: { id: "33333333-3333-4333-8333-333333333333", name: "Dra. E2E" },
        procedure: null,
        room: null,
        created_at: "2026-08-01T12:00:00",
      },
    ]);
    await page.goto("/appointments");

    await existingBlock(page).click();

    await expect(detailValue(page, "Procedimento")).toHaveText("—");
    await expect(detailValue(page, "Sala")).toHaveText("—");
    await expect(detailValue(page, "Horário")).toHaveText("09:00");
  });
});

// ---------------------------------------------------------------------------
// Encadeamento no drawer de criação (procedimento → profissionais/salas/slots)
// ---------------------------------------------------------------------------

test.describe("drawer de criação — encadeamento por procedimento", () => {
  test("escolher procedimento carrega os profissionais do procedimento", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/appointments");

    await page.getByRole("button", { name: "Novo agendamento" }).click();
    await selectTrigger(page, "Selecione o procedimento").click();
    await page.getByRole("option", { name: "Limpeza de Pele (60min)" }).click();

    // GET /procedures/:id/professionals -> PROFESSIONALS (Dra. E2E).
    await selectTrigger(page, "Selecione o profissional").click();
    await expect(page.getByRole("option", { name: "Dra. E2E" })).toBeVisible();
  });

  test("escolher procedimento carrega as salas compatíveis", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/appointments");

    await page.getByRole("button", { name: "Novo agendamento" }).click();
    await selectTrigger(page, "Selecione o procedimento").click();
    await page.getByRole("option", { name: "Limpeza de Pele (60min)" }).click();

    // GET /procedures/:id/rooms -> ROOMS (Sala 1).
    await selectTrigger(page, "Selecione a sala").click();
    await expect(page.getByRole("option", { name: "Sala 1" })).toBeVisible();
  });

  test("procedimento + profissional + data carregam os slots de availability", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/appointments");

    await page.getByRole("button", { name: "Novo agendamento" }).click();
    await selectTrigger(page, "Selecione o procedimento").click();
    await page.getByRole("option", { name: "Limpeza de Pele (60min)" }).click();
    await selectTrigger(page, "Selecione o profissional").click();
    await page.getByRole("option", { name: "Dra. E2E" }).click();
    await page.getByLabel("Data *").fill("2026-08-03");

    // GET /appointments/availability -> AVAILABILITY (09:00/10:00/11:00).
    await page.getByLabel("Horário *").click();
    await expect(page.getByRole("option", { name: "10:00" })).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Criação com sucesso — POST bate no stub (201) e dispara o toast de sucesso
// ---------------------------------------------------------------------------

test.describe("criação de agendamento", () => {
  test("form preenchido e submetido exibe o toast de sucesso", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/appointments");

    await openAndFillForm(page);
    await page.getByRole("button", { name: "Confirmar agendamento" }).click();

    await expect(page.getByText("Agendamento criado com sucesso!")).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Conflito 409 — tratamento inline por recurso (sem toast genérico)
// Override client-side só do POST; os lookups (GET) já resolveram pelo stub
// antes de instalar o mockProxy, então o form é preenchido normalmente.
// ---------------------------------------------------------------------------

test.describe("criação com conflito 409", () => {
  const conflict = {
    status: 409,
    body: {
      conflict: "room",
      suggestions: [atClinic("2026-08-03", "10:00")],
      message: "Sala já ocupada neste horário",
    },
  };

  test("conflito de recurso é exibido inline no drawer", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/appointments");

    await openAndFillForm(page);
    await mockProxy(page, { "POST api/v1/appointments": conflict });
    await page.getByRole("button", { name: "Confirmar agendamento" }).click();

    // conflictLabel("room") = "Sala já ocupada neste horário" no banner inline.
    await expect(page.getByText("Sala já ocupada neste horário")).toBeVisible();
  });

  test("conflito oferece os horários sugeridos como botões inline", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/appointments");

    await openAndFillForm(page);
    await mockProxy(page, { "POST api/v1/appointments": conflict });
    await page.getByRole("button", { name: "Confirmar agendamento" }).click();

    await expect(
      page.getByRole("button", { name: "Selecionar horário 10:00" }),
    ).toBeVisible();
  });
});

const SUGGESTED = atClinic("2026-08-03", "10:00");

async function stubConflictOnCreate(page: Page): Promise<void> {
  await page.route(
    (url) => url.pathname === "/api/proxy/api/v1/appointments",
    async (route) => {
      if (route.request().method() !== "POST") return route.fallback();
      await route.fulfill({
        status: 409,
        contentType: "application/json",
        body: JSON.stringify({
          conflict: "room",
          suggestions: [SUGGESTED],
          message: "Sala já ocupada neste horário",
        }),
      });
    },
  );
}

// Preenche o form numa data diferente da sugerida, submete e obtém o 409.
async function reachConflict(page: Page): Promise<void> {
  await openAndFillForm(page, "2026-08-04");
  await stubConflictOnCreate(page);
  await page.getByRole("button", { name: "Confirmar agendamento" }).click();
  await expect(
    page.getByRole("button", { name: "Selecionar horário 10:00" }),
  ).toBeVisible();
}

test.describe("aplicar horário sugerido após conflito", () => {
  test("a data do formulário passa a ser a da sugestão", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/appointments");

    await reachConflict(page);
    await page.getByRole("button", { name: "Selecionar horário 10:00" }).click();

    await expect(page.getByLabel("Data *")).toHaveValue("2026-08-03");
  });

  test("o horário do formulário passa a ser o da sugestão", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/appointments");

    await reachConflict(page);
    await page.getByRole("button", { name: "Selecionar horário 10:00" }).click();

    await expect(page.getByLabel("Horário *")).toContainText("10:00");
  });

  test("aplicar a sugestão consulta a disponibilidade da nova data", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });

    const availabilityUrls: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("/api/v1/appointments/availability")) {
        availabilityUrls.push(request.url());
      }
    });

    await page.goto("/appointments");
    await reachConflict(page);
    // Antes de aplicar, só houve consulta para a data preenchida (04).
    expect(availabilityUrls.some((u) => u.includes("date=2026-08-03"))).toBe(false);

    await page.getByRole("button", { name: "Selecionar horário 10:00" }).click();

    await expect
      .poll(() => availabilityUrls.some((u) => u.includes("date=2026-08-03")))
      .toBe(true);
  });

  test("o banner de conflito some ao aplicar a sugestão", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/appointments");

    await reachConflict(page);
    await page.getByRole("button", { name: "Selecionar horário 10:00" }).click();

    await expect(page.getByText("Sala já ocupada neste horário")).toBeHidden();
  });
});

// ---------------------------------------------------------------------------
// Prefill pela grade: clicar num slot livre abre o drawer já preenchido.
// Relógio fixo porque a agenda abre no dia corrente.
// ---------------------------------------------------------------------------

const TODAY = "2026-08-03";

// Botão de slot livre da linha da hora informada (o rótulo da hora precede as
// células do mesmo horário na grade).
function freeSlotAt(page: Page, hour: string) {
  return page
    .getByText(hour, { exact: true })
    .locator("xpath=following-sibling::button[1]");
}

test.describe("prefill a partir da grade", () => {
  test.beforeEach(async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await page.clock.setFixedTime(new Date(`${TODAY}T12:00:00Z`));
  });

  test("clicar num slot livre pré-preenche a data do dia exibido", async ({ page }) => {
    await page.goto("/appointments");

    await freeSlotAt(page, "11:00").click();

    await expect(page.getByLabel("Data *")).toHaveValue(TODAY);
  });

  test("clicar num slot livre pré-preenche o horário da linha clicada", async ({ page }) => {
    await page.goto("/appointments");

    await freeSlotAt(page, "11:00").click();

    // Sem procedimento ainda, o campo de horário é input livre.
    await expect(page.getByLabel("Horário *")).toHaveValue("11:00");
  });

  test("o profissional pré-preenchido sobrevive ao carregar a lista do procedimento", async ({
    page,
  }) => {
    await page.goto("/appointments");
    await page.getByRole("button", { name: "Dia", exact: true }).click();

    await freeSlotAt(page, "11:00").click();
    // Escolher o procedimento dispara a busca dos profissionais e a revalidação
    // das seleções dependentes — que não pode descartar o prefill válido.
    await selectTrigger(page, "Selecione o procedimento").click();
    await page.getByRole("option", { name: "Limpeza de Pele (60min)" }).click();

    await expect(
      page.getByRole("dialog").getByRole("combobox").filter({ hasText: /^Dra\. E2E$/ }),
    ).toBeVisible();
  });

  test("reabrir pelo botão do cabeçalho limpa o prefill do slot anterior", async ({ page }) => {
    await page.goto("/appointments");

    await freeSlotAt(page, "11:00").click();
    await page.getByRole("button", { name: "Cancelar" }).click();
    await page.getByRole("button", { name: "Novo agendamento" }).click();

    await expect(page.getByLabel("Horário *")).toHaveValue("");
  });
});

// ---------------------------------------------------------------------------
// Troca de procedimento: revalida profissional e sala já escolhidos.
// O stub tem um único procedimento, então o encadeamento de dois procedimentos
// é fornecido por override client-side (instalado ANTES do goto, pois a lista
// de procedimentos é buscada no carregamento da agenda).
// ---------------------------------------------------------------------------

const PROC_A = "22222222-2222-4222-8222-222222222222";
const PROC_B = "22222222-2222-4222-8222-2222222222b2";
const PROF_A = { id: "33333333-3333-4333-8333-333333333333", name: "Dra. E2E" };
const PROF_B = { id: "33333333-3333-4333-8333-3333333333b3", name: "Dr. Substituto E2E" };
const ROOM_A = { id: "44444444-4444-4444-8444-444444444444", name: "Sala 1" };
const ROOM_B = { id: "44444444-4444-4444-8444-4444444444b4", name: "Sala 2" };

type Chain = { professionals: { id: string; name: string }[]; rooms: { id: string; name: string }[] };

async function stubTwoProcedures(page: Page, chain: Record<string, Chain>): Promise<void> {
  await page.route(
    (url) => url.pathname.startsWith("/api/proxy/api/v1/procedures"),
    async (route) => {
      const { pathname } = new URL(route.request().url());
      if (route.request().method() !== "GET") return route.fallback();

      if (pathname === "/api/proxy/api/v1/procedures") {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            data: [
              { id: PROC_A, name: "Limpeza de Pele", duration_minutes: 60, is_active: true },
              { id: PROC_B, name: "Massagem Relaxante", duration_minutes: 45, is_active: true },
            ],
            meta: { current_page: 1, last_page: 1, per_page: 15, total: 2 },
          }),
        });
      }

      const match = /\/procedures\/([^/]+)\/(professionals|rooms)$/.exec(pathname);
      if (!match) return route.fallback();
      const entry = chain[match[1]];
      if (!entry) return route.fallback();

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

// Abre o drawer e escolhe procedimento A + profissional e sala dele.
async function pickProcedureAWithResources(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Novo agendamento" }).click();

  await selectTrigger(page, "Selecione o procedimento").click();
  await page.getByRole("option", { name: "Limpeza de Pele (60min)" }).click();

  await selectTrigger(page, "Selecione o profissional").click();
  await page.getByRole("option", { name: PROF_A.name }).click();

  await selectTrigger(page, "Selecione a sala").click();
  await page.getByRole("option", { name: ROOM_A.name }).click();
}

async function switchToProcedureB(page: Page): Promise<void> {
  await page
    .getByRole("dialog")
    .getByRole("combobox")
    .filter({ hasText: /^Limpeza de Pele \(60min\)$/ })
    .click();
  await page.getByRole("option", { name: "Massagem Relaxante (45min)" }).click();
}

test.describe("troca de procedimento revalida as seleções dependentes", () => {
  test("profissional que não executa o novo procedimento é limpo", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await stubTwoProcedures(page, {
      [PROC_A]: { professionals: [PROF_A], rooms: [ROOM_A] },
      [PROC_B]: { professionals: [PROF_B], rooms: [ROOM_A] },
    });
    await page.goto("/appointments");

    await pickProcedureAWithResources(page);
    await switchToProcedureB(page);

    await expect(selectTrigger(page, "Selecione o profissional")).toBeVisible();
  });

  test("profissional que também executa o novo procedimento é preservado", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await stubTwoProcedures(page, {
      [PROC_A]: { professionals: [PROF_A], rooms: [ROOM_A] },
      [PROC_B]: { professionals: [PROF_B, PROF_A], rooms: [ROOM_A] },
    });
    await page.goto("/appointments");

    await pickProcedureAWithResources(page);
    await switchToProcedureB(page);

    await expect(
      page.getByRole("dialog").getByRole("combobox").filter({ hasText: /^Dra\. E2E$/ }),
    ).toBeVisible();
  });

  test("sala incompatível com o novo procedimento é limpa", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await stubTwoProcedures(page, {
      [PROC_A]: { professionals: [PROF_A], rooms: [ROOM_A] },
      [PROC_B]: { professionals: [PROF_A], rooms: [ROOM_B] },
    });
    await page.goto("/appointments");

    await pickProcedureAWithResources(page);
    await switchToProcedureB(page);

    await expect(selectTrigger(page, "Selecione a sala")).toBeVisible();
  });

  test("sala compatível com o novo procedimento é preservada", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await stubTwoProcedures(page, {
      [PROC_A]: { professionals: [PROF_A], rooms: [ROOM_A] },
      [PROC_B]: { professionals: [PROF_A], rooms: [ROOM_B, ROOM_A] },
    });
    await page.goto("/appointments");

    await pickProcedureAWithResources(page);
    await switchToProcedureB(page);

    await expect(
      page.getByRole("dialog").getByRole("combobox").filter({ hasText: /^Sala 1$/ }),
    ).toBeVisible();
  });
});

test.describe("lookups do drawer carregados com a agenda", () => {
  async function loadAgendaThenCutNetwork(page: Page): Promise<void> {
    const clients = page.waitForResponse(
      (r) => r.url().includes("/api/proxy/api/v1/clients") && r.status() === 200,
    );
    const procedures = page.waitForResponse(
      (r) => r.url().includes("/api/proxy/api/v1/procedures") && r.status() === 200,
    );
    await page.goto("/appointments");
    await clients;
    await procedures;
    await blockProxy(page);
  }

  test("a lista de pacientes está disponível na primeira abertura do drawer", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await loadAgendaThenCutNetwork(page);

    await page.getByRole("button", { name: "Novo agendamento" }).click();
    await selectTrigger(page, "Selecione o paciente").click();

    await expect(page.getByRole("option", { name: "Paciente E2E" })).toBeVisible();
  });

  test("a lista de procedimentos está disponível na primeira abertura do drawer", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await loadAgendaThenCutNetwork(page);

    await page.getByRole("button", { name: "Novo agendamento" }).click();
    await selectTrigger(page, "Selecione o procedimento").click();

    await expect(
      page.getByRole("option", { name: "Limpeza de Pele (60min)" }),
    ).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Corpo do POST de criação — contrato do backend (client_id identifica o
// paciente; o horário vai em UTC a partir da data + hora escolhidas no fuso da clínica).
// ---------------------------------------------------------------------------

test.describe("payload da criação", () => {
  const created = {
    id: IDS.appointment,
    status: "pending",
    starts_at: "2026-08-03T13:00:00Z",
    ends_at: "2026-08-03T14:00:00Z",
    notes: null,
    client_id: IDS.client,
    professional_id: IDS.professional,
    procedure_id: IDS.procedure,
    room_id: IDS.room,
    equipment_id: null,
    created_at: "2026-08-01T12:00:00",
  };

  // Intercepta só o POST da criação, guardando o corpo enviado.
  async function captureCreate(page: Page): Promise<Record<string, unknown>[]> {
    const bodies: Record<string, unknown>[] = [];
    await page.route(
      (url) => url.pathname === "/api/proxy/api/v1/appointments",
      async (route) => {
        if (route.request().method() !== "POST") return route.fallback();
        bodies.push(route.request().postDataJSON() as Record<string, unknown>);
        await route.fulfill({
          status: 201,
          contentType: "application/json",
          body: JSON.stringify({ data: created }),
        });
      },
    );
    return bodies;
  }

  async function submitCreation(
    page: Page,
    fill?: (page: Page) => Promise<void>,
  ): Promise<Record<string, unknown>> {
    const bodies = await captureCreate(page);
    await page.goto("/appointments");
    await openAndFillForm(page);
    if (fill) await fill(page);
    await page.getByRole("button", { name: "Confirmar agendamento" }).click();
    await expect.poll(() => bodies.length).toBe(1);
    return bodies[0];
  }

  test.beforeEach(async ({ context }) => {
    await seedAuth(context, { role: "admin" });
  });

  test("o paciente selecionado vai no corpo como client_id", async ({ page }) => {
    const body = await submitCreation(page);

    expect(body.client_id).toBe(IDS.client);
  });

  test("os recursos escolhidos vão no corpo", async ({ page }) => {
    const body = await submitCreation(page);

    expect(body).toMatchObject({
      professional_id: IDS.professional,
      procedure_id: IDS.procedure,
      room_id: IDS.room,
    });
  });

  test("o starts_at é a data e o horário escolhidos no fuso da clínica", async ({ page }) => {
    const body = await submitCreation(page);

    // 10:00 em America/Manaus (fuso da clínica) = 14:00Z; no do dispositivo seria 13:00Z.
    expect(new Date(body.starts_at as string).toISOString()).toBe("2026-08-03T14:00:00.000Z");
  });

  test("as observações digitadas vão no corpo", async ({ page }) => {
    const body = await submitCreation(page, async (p) => {
      await p.getByRole("dialog").getByLabel("Observações").fill("Paciente alérgico a lidocaína");
    });

    expect(body.notes).toBe("Paciente alérgico a lidocaína");
  });
});
