import { expect, test, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { mockProxy } from "./fixtures/proxy-mock";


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
        starts_at: "2026-08-03T09:00:00",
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
      suggestions: ["2026-08-03T10:00:00"],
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

    // ConflictSuggestions renderiza slotTime("2026-08-03T10:00:00") = "10:00".
    await expect(
      page.getByRole("button", { name: "Selecionar horário 10:00" }),
    ).toBeVisible();
  });
});
