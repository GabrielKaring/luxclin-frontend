import { expect, test, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { mockProxy } from "./fixtures/proxy-mock";
import { IDS } from "./stub/fixtures";

/*
 * Expectativas derivadas do CONTRATO / UI (não da implementação):
 *  - AgendaView/AgendaGrid: grade por profissional × hora renderiza o
 *    agendamento existente (paciente/serviço/horário) — src/features/appointments/components.
 *  - NewAppointmentDrawer: encadeamento procedimento → profissionais + salas
 *    (GET /procedures/:id/professionals e /procedures/:id/rooms), e
 *    profissional + data → slots de availability (TimeSlotField vira Select).
 *  - useCreateAppointment: POST /api/v1/appointments com sucesso dispara o toast
 *    "Agendamento criado com sucesso!"; 409 com { conflict } é tratado INLINE
 *    (ConflictSuggestions / LuxConflictBanner por recurso), sem toast genérico.
 *  - Dados canônicos: tests/e2e/stub/fixtures.ts (CLIENTS/PROCEDURES/
 *    PROFESSIONALS/ROOMS/AVAILABILITY/APPOINTMENTS).
 *
 * Radix Select (ControlledSelect): o trigger tem role="combobox" mas SEM nome
 * acessível (o placeholder fica num nó aninhado). Alvo então pelo texto do
 * trigger, ancorado (^...$) para não casar "Selecione o procedimento" com o
 * placeholder "Selecione o procedimento primeiro" dos selects ainda travados;
 * escopo no dialog para não colidir com o filtro "Todos os profissionais" da
 * toolbar. Data e Horário têm Label associado (htmlFor) -> getByLabel.
 */

// GAP DE STUB (não é bug de produção): o contrato Client (src/shared/types/client.ts)
// usa `full_name`/`is_active`, e o drawer mapeia corretamente `p.full_name`; mas a
// fixture CLIENTS do stub expõe `name`/`active`, então a option do paciente sai
// vazia. Enquanto o stub não é ajustado (papel do Main Agent), sobrescrevemos a
// resposta client-side com o SHAPE do contrato — mecanismo sancionado para respostas
// só-no-browser. Registrar ANTES de navegar: useClientOptions dispara no load.
async function stubClientsShape(page: Page): Promise<void> {
  await page.route("**/api/proxy/api/v1/clients**", async (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        data: [
          {
            id: IDS.client,
            full_name: "Paciente E2E",
            cpf: null,
            phone: null,
            email: null,
            birth_date: null,
            age: null,
            gender: null,
            notes: null,
            guardian_name: null,
            guardian_cpf: null,
            is_active: true,
            created_at: "2026-08-01T12:00:00",
            updated_at: "2026-08-01T12:00:00",
          },
        ],
        meta: { current_page: 1, last_page: 1, per_page: 15, total: 1 },
      }),
    });
  });
}

// Trigger de um ControlledSelect, localizado pelo texto exato do placeholder.
function selectTrigger(page: Page, placeholder: string) {
  return page
    .getByRole("dialog")
    .getByRole("combobox")
    .filter({ hasText: new RegExp(`^${placeholder}$`) });
}

// Abre o drawer e preenche todos os campos obrigatórios do form (sem submeter).
// A ordem respeita o encadeamento: procedimento habilita profissional/sala/horário.
async function openAndFillForm(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Novo agendamento" }).click();

  await selectTrigger(page, "Selecione o paciente").click();
  await page.getByRole("option", { name: "Paciente E2E" }).click();

  await selectTrigger(page, "Selecione o procedimento").click();
  await page.getByRole("option", { name: "Limpeza de Pele (60min)" }).click();

  await page.getByLabel("Data *").fill("2026-08-03");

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

test.describe("grade da agenda", () => {
  test("admin vê o agendamento existente com paciente e horário na grade", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.goto("/appointments");

    // Bloco na coluna do profissional/linha da hora: nome acessível concatena
    // horário + paciente + serviço (AGENDA_KEY carrega APPOINTMENTS do stub).
    await expect(
      page.getByRole("button", { name: /09:00.*Paciente E2E/ }),
    ).toBeVisible();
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
    await stubClientsShape(page);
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
      suggestions: ["2026-08-03T10:00:00"],
      message: "Sala já ocupada neste horário",
    },
  };

  test("conflito de recurso é exibido inline no drawer", async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await stubClientsShape(page);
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
    await stubClientsShape(page);
    await page.goto("/appointments");

    await openAndFillForm(page);
    await mockProxy(page, { "POST api/v1/appointments": conflict });
    await page.getByRole("button", { name: "Confirmar agendamento" }).click();

    // ConflictSuggestions renderiza slotTime("2026-08-03T10:00:00") = "10:00".
    await expect(
      page.getByRole("button", { name: "Selecionar horário 10:00" }),
    ).toBeVisible();
  });
});
