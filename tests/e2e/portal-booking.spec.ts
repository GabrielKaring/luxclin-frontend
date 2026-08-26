import { expect, test, type BrowserContext, type Page, type Route } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { apiError, mockProxy } from "./fixtures/proxy-mock";
import {
  IDS,
  PORTAL_AVAILABILITY,
  PORTAL_AVAILABILITY_DATE,
  PORTAL_CLOSED_DATE,
  PORTAL_NOW,
  PORTAL_PROCEDURES,
  PORTAL_TAKEN_SLOT,
} from "./stub/fixtures";

// As horas esperadas nas asserções são as do fuso da clínica (UTC-4 em
// CLINIC_TIMEZONE), não as do offset -03:00 que as fixtures usam no payload
// nem as do dispositivo: é a clínica que manda no que o portal exibe.

const NOW = new Date(PORTAL_NOW);

const TODAY = "2026-08-19";

const BOOKING_URL = "/portal/booking";

const PROCEDURES_ROUTE = "GET api/v1/portal/procedures";
const AVAILABILITY_ROUTE = "GET api/v1/portal/availability";
const CREATE_ROUTE = "POST api/v1/portal/appointments";

const CONFIRM_LABEL = "Confirmar agendamento";
const BACK_LABEL = "Voltar";
const RETRY_LABEL = "Tentar novamente";

const NO_SLOTS_TITLE = "Nenhum horário livre neste dia";
const SLOTS_FAILED_TITLE = "Não foi possível carregar os horários";
const NO_PROCEDURES_TITLE = "Nenhum procedimento disponível para agendamento online";

type Handlers = Parameters<typeof mockProxy>[1];

async function openBooking(page: Page, context: BrowserContext): Promise<void> {
  await seedAuth(context, { role: "client" });
  await page.clock.setFixedTime(NOW);
}

type Recorder = {
  availabilityDates: string[];
  availabilityProcedures: string[];
  created: Record<string, unknown>[];
};

function recordRequests(page: Page): Recorder {
  const recorder: Recorder = {
    availabilityDates: [],
    availabilityProcedures: [],
    created: [],
  };

  page.on("request", (request) => {
    const url = request.url();

    if (!url.includes("/api/proxy/api/v1/portal/")) return;

    if (request.method() === "GET" && url.includes("/portal/availability")) {
      const params = new URL(url).searchParams;
      recorder.availabilityDates.push(params.get("date") ?? "");
      recorder.availabilityProcedures.push(params.get("procedure_id") ?? "");
    }

    if (request.method() === "POST" && url.includes("/portal/appointments")) {
      recorder.created.push((request.postDataJSON() ?? {}) as Record<string, unknown>);
    }
  });

  return recorder;
}

async function json(route: Route, body: unknown, status = 200): Promise<void> {
  await route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
}

function bookingHandlers(overrides: Handlers = {}): Handlers {
  return {
    [PROCEDURES_ROUTE]: { body: { data: PORTAL_PROCEDURES } },
    [AVAILABILITY_ROUTE]: async (route) => {
      const date = new URL(route.request().url()).searchParams.get("date");
      const data = date === PORTAL_AVAILABILITY_DATE ? PORTAL_AVAILABILITY : [];
      await json(route, { data });
    },
    ...overrides,
  };
}

function stepAnnouncement(page: Page) {
  return page.getByRole("main").getByRole("status").filter({ hasText: "Passo" });
}

function procedureOptions(page: Page) {
  return page
    .getByRole("main")
    .getByRole("button")
    .filter({ hasText: /R\$/ });
}

function slotButtons(page: Page) {
  return page.getByRole("list", { name: "Horários disponíveis" }).getByRole("button");
}

async function chooseDate(page: Page, date: string): Promise<void> {
  await page.getByLabel("Data").fill(date);
}

// ---------------------------------------------------------------------------
// Os três passos, de ponta a ponta
// ---------------------------------------------------------------------------

test.describe("agendamento online em três passos", () => {
  test("escolher procedimento, dia e horário conclui o agendamento com o profissional do horário", async ({
    page,
    context,
  }) => {
    await openBooking(page, context);
    const requests = recordRequests(page);
    await page.goto(BOOKING_URL);

    await expect(page.getByRole("heading", { name: "Agendar procedimento" })).toBeVisible();
    await expect(stepAnnouncement(page)).toHaveText("Passo 1 de 3: Procedimento");

    const options = procedureOptions(page);
    await expect(options).toHaveText([/^Limpeza de Pele/, /^Massagem Relaxante/]);
    await expect.soft(options.first()).toContainText("Limpeza de pele profunda");
    await expect.soft(options.first()).toContainText("1h");
    await expect.soft(options.first()).toContainText(/R\$\s*150,00/);
    await expect.soft(options.last()).toContainText("30 min");
    await expect.soft(options.last()).toContainText(/R\$\s*80,00/);
    expect.soft(requests.availabilityDates).toEqual([]);

    await options.first().click();

    await expect(stepAnnouncement(page)).toHaveText("Passo 2 de 3: Data e horário");
    const dateField = page.getByLabel("Data");
    await expect(dateField).toHaveValue(TODAY);
    await expect.soft(dateField).toHaveAttribute("min", TODAY);
    await expect(page.getByText(NO_SLOTS_TITLE)).toBeVisible();
    expect.soft(requests.availabilityDates).toEqual([TODAY]);
    expect.soft(requests.availabilityProcedures).toEqual([IDS.procedure]);

    await chooseDate(page, PORTAL_AVAILABILITY_DATE);

    await expect(slotButtons(page)).toHaveCount(3);
    await expect.soft(page.getByRole("button", { name: "08:00 com Dra. E2E" })).toBeVisible();
    await expect.soft(page.getByRole("button", { name: "09:00 com Dra. E2E" })).toBeVisible();
    await expect
      .soft(page.getByRole("button", { name: "13:00 com Dr. E2E Segundo" }))
      .toBeVisible();
    expect.soft(requests.availabilityDates).toEqual([TODAY, PORTAL_AVAILABILITY_DATE]);

    await page.getByRole("button", { name: "08:00 com Dra. E2E" }).click();

    await expect(stepAnnouncement(page)).toHaveText("Passo 3 de 3: Confirmação");
    const summary = page.getByRole("main");
    await expect.soft(summary.getByRole("heading", { name: "Limpeza de Pele" })).toBeVisible();
    await expect.soft(summary).toContainText("27 de ago");
    await expect.soft(summary).toContainText("às 08:00");
    await expect.soft(summary).toContainText("1h");
    await expect.soft(summary).toContainText("Dra. E2E");
    await expect.soft(summary).toContainText(/R\$\s*150,00/);

    await page.getByRole("button", { name: CONFIRM_LABEL }).click();

    await expect(page).toHaveURL(/\/portal\/appointments$/);
    await expect(page.getByText("Agendamento confirmado.")).toBeVisible();
    expect(requests.created).toEqual([
      {
        procedure_id: IDS.procedure,
        professional_id: IDS.professional,
        starts_at: "2026-08-27T09:00:00-03:00",
      },
    ]);
  });

  test("o horário de outro profissional envia o profissional daquele horário, não o do primeiro slot", async ({
    page,
    context,
  }) => {
    await openBooking(page, context);
    const requests = recordRequests(page);
    await page.goto(BOOKING_URL);

    await procedureOptions(page).first().click();
    await chooseDate(page, PORTAL_AVAILABILITY_DATE);
    await page.getByRole("button", { name: "13:00 com Dr. E2E Segundo" }).click();

    const summary = page.getByRole("main");
    await expect(summary).toContainText("Dr. E2E Segundo");
    await expect.soft(summary).not.toContainText("Dra. E2E");

    await page.getByRole("button", { name: CONFIRM_LABEL }).click();

    await expect(page).toHaveURL(/\/portal\/appointments$/);
    expect(requests.created).toEqual([
      {
        procedure_id: IDS.procedure,
        professional_id: IDS.professionalSecond,
        starts_at: "2026-08-27T14:00:00-03:00",
      },
    ]);
  });
});

// ---------------------------------------------------------------------------
// Escolha do dia
// ---------------------------------------------------------------------------

test.describe("escolha do dia e do horário", () => {
  test("dia sem grade mostra que não há horário livre em vez de falha de carregamento", async ({
    page,
    context,
  }) => {
    await openBooking(page, context);
    const requests = recordRequests(page);
    await page.goto(BOOKING_URL);

    await procedureOptions(page).first().click();
    await chooseDate(page, PORTAL_AVAILABILITY_DATE);
    await expect(slotButtons(page)).toHaveCount(3);

    await chooseDate(page, PORTAL_CLOSED_DATE);

    await expect(page.getByText(NO_SLOTS_TITLE)).toBeVisible();
    await expect
      .soft(page.getByText("Escolha outra data para ver os horários disponíveis."))
      .toBeVisible();
    await expect.soft(page.getByText(SLOTS_FAILED_TITLE)).toHaveCount(0);
    await expect.soft(page.getByRole("button", { name: RETRY_LABEL })).toHaveCount(0);
    await expect.soft(slotButtons(page)).toHaveCount(0);
    expect.soft(requests.availabilityDates).toContain(PORTAL_CLOSED_DATE);

    await chooseDate(page, PORTAL_AVAILABILITY_DATE);

    await expect(slotButtons(page)).toHaveCount(3);
    await expect.soft(page.getByText(NO_SLOTS_TITLE)).toHaveCount(0);
  });

  test("falha ao carregar a grade avisa do erro e o botão de tentar de novo traz os horários", async ({
    page,
    context,
  }) => {
    await openBooking(page, context);

    let attempts = 0;
    await mockProxy(
      page,
      bookingHandlers({
        [AVAILABILITY_ROUTE]: async (route) => {
          const date = new URL(route.request().url()).searchParams.get("date");

          if (date !== PORTAL_AVAILABILITY_DATE) {
            await json(route, { data: [] });
            return;
          }

          attempts += 1;
          if (attempts <= 2) {
            await json(route, apiError("SERVER_ERROR", "boom"), 500);
            return;
          }
          await json(route, { data: PORTAL_AVAILABILITY });
        },
      })
    );
    await page.goto(BOOKING_URL);

    await procedureOptions(page).first().click();
    await chooseDate(page, PORTAL_AVAILABILITY_DATE);

    await expect(page.getByText(SLOTS_FAILED_TITLE)).toBeVisible();
    await expect.soft(page.getByText(NO_SLOTS_TITLE)).toHaveCount(0);

    await page.getByRole("button", { name: RETRY_LABEL }).click();

    await expect(slotButtons(page)).toHaveCount(3);
    await expect.soft(page.getByText(SLOTS_FAILED_TITLE)).toHaveCount(0);
  });
});

// ---------------------------------------------------------------------------
// Horário tomado entre a consulta e a confirmação
// ---------------------------------------------------------------------------

test.describe("horário recusado na confirmação", () => {
  test("horário tomado devolve ao passo do horário, avisa em toast e consulta a grade de novo", async ({
    page,
    context,
  }) => {
    await openBooking(page, context);
    const requests = recordRequests(page);
    await page.goto(BOOKING_URL);

    await procedureOptions(page).first().click();
    await chooseDate(page, PORTAL_AVAILABILITY_DATE);
    await page.getByRole("button", { name: "09:00 com Dra. E2E" }).click();
    await expect(stepAnnouncement(page)).toHaveText("Passo 3 de 3: Confirmação");

    const consultasAntes = requests.availabilityDates.length;
    await page.getByRole("button", { name: CONFIRM_LABEL }).click();
    await expect(
      page.getByText("Este horário não está mais disponível para o profissional.")
    ).toBeVisible();
    await expect(stepAnnouncement(page)).toHaveText("Passo 2 de 3: Data e horário");
    await expect.soft(page.getByLabel("Data")).toHaveValue(PORTAL_AVAILABILITY_DATE);
    await expect.soft(page.getByRole("button", { name: CONFIRM_LABEL })).toHaveCount(0);
    await expect.soft(page.getByRole("main").getByRole("alert")).toHaveCount(0);
    await expect
      .poll(() => requests.availabilityDates.length)
      .toBeGreaterThan(consultasAntes);
    expect(requests.availabilityDates.at(-1)).toBe(PORTAL_AVAILABILITY_DATE);
    expect(requests.created).toHaveLength(1);
    expect(requests.created[0]).toMatchObject({ starts_at: PORTAL_TAKEN_SLOT });
  });

  test("enquanto a grade é relida ela continua na tela, anunciada como ocupada e sem aceitar clique", async ({
    page,
    context,
  }) => {
    await openBooking(page, context);

    let consultas = 0;
    let release: () => void = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });

    await mockProxy(
      page,
      bookingHandlers({
        [AVAILABILITY_ROUTE]: async (route) => {
          const date = new URL(route.request().url()).searchParams.get("date");

          if (date !== PORTAL_AVAILABILITY_DATE) {
            await json(route, { data: [] });
            return;
          }

          consultas += 1;
          if (consultas === 1) {
            await json(route, { data: PORTAL_AVAILABILITY });
            return;
          }

          await held;
          await json(route, {
            data: PORTAL_AVAILABILITY.filter((slot) => slot.starts_at !== PORTAL_TAKEN_SLOT),
          });
        },
        [CREATE_ROUTE]: {
          status: 422,
          body: apiError("VALIDATION_ERROR", "Os dados fornecidos são inválidos.", {
            starts_at: ["Este horário não está mais disponível para o profissional."],
          }),
        },
      })
    );
    await page.goto(BOOKING_URL);

    await procedureOptions(page).first().click();
    await chooseDate(page, PORTAL_AVAILABILITY_DATE);
    await expect(slotButtons(page)).toHaveCount(3);

    await page.getByRole("button", { name: "09:00 com Dra. E2E" }).click();
    await page.getByRole("button", { name: CONFIRM_LABEL }).click();

    const grade = page.getByRole("list", { name: "Horários disponíveis" });

    // Trocar a grade por um esqueleto faria o dia parecer vazio no intervalo;
    // ela fica visível, mas nenhum horário dali ainda vale ser clicado.
    await expect(grade).toHaveAttribute("aria-busy", "true");
    await expect.soft(slotButtons(page)).toHaveCount(3);
    await expect.soft(page.getByRole("button", { name: "09:00 com Dra. E2E" })).toBeDisabled();
    await expect.soft(page.getByRole("button", { name: "08:00 com Dra. E2E" })).toBeDisabled();
    await expect.soft(page.getByText(NO_SLOTS_TITLE)).toHaveCount(0);

    release();

    await expect(slotButtons(page)).toHaveCount(2);
    await expect.soft(grade).toHaveAttribute("aria-busy", "false");
    await expect.soft(page.getByRole("button", { name: "08:00 com Dra. E2E" })).toBeEnabled();
  });

  test("a grade recarregada deixa de oferecer o horário recusado e mantém os demais", async ({
    page,
    context,
  }) => {
    await openBooking(page, context);
    let consultas = 0;
    await mockProxy(
      page,
      bookingHandlers({
        [AVAILABILITY_ROUTE]: async (route) => {
          const date = new URL(route.request().url()).searchParams.get("date");

          if (date !== PORTAL_AVAILABILITY_DATE) {
            await json(route, { data: [] });
            return;
          }

          consultas += 1;
          const data =
            consultas === 1
              ? PORTAL_AVAILABILITY
              : PORTAL_AVAILABILITY.filter((slot) => slot.starts_at !== PORTAL_TAKEN_SLOT);
          await json(route, { data });
        },
        [CREATE_ROUTE]: {
          status: 422,
          body: apiError("VALIDATION_ERROR", "Os dados fornecidos são inválidos.", {
            starts_at: ["Este horário não está mais disponível para o profissional."],
          }),
        },
      })
    );
    await page.goto(BOOKING_URL);

    await procedureOptions(page).first().click();
    await chooseDate(page, PORTAL_AVAILABILITY_DATE);
    await expect(slotButtons(page)).toHaveCount(3);

    await page.getByRole("button", { name: "09:00 com Dra. E2E" }).click();
    await page.getByRole("button", { name: CONFIRM_LABEL }).click();

    await expect(slotButtons(page)).toHaveCount(2);
    await expect.soft(page.getByRole("button", { name: "09:00 com Dra. E2E" })).toHaveCount(0);
    await expect.soft(page.getByRole("button", { name: "08:00 com Dra. E2E" })).toBeVisible();
    await expect
      .soft(page.getByRole("button", { name: "13:00 com Dr. E2E Segundo" }))
      .toBeVisible();
  });

  test("recusa que não é de horário mantém o resumo no lugar e avisa ali mesmo", async ({
    page,
    context,
  }) => {
    await openBooking(page, context);
    await mockProxy(
      page,
      bookingHandlers({
        [CREATE_ROUTE]: {
          status: 422,
          body: apiError("VALIDATION_ERROR", "Os dados fornecidos são inválidos.", {
            procedure_id: ["Este procedimento não está disponível para agendamento online."],
          }),
        },
      })
    );
    await page.goto(BOOKING_URL);

    await procedureOptions(page).first().click();
    await chooseDate(page, PORTAL_AVAILABILITY_DATE);
    await page.getByRole("button", { name: "08:00 com Dra. E2E" }).click();
    await page.getByRole("button", { name: CONFIRM_LABEL }).click();

    const alerta = page.getByRole("main").getByRole("alert");
    await expect(alerta).toContainText(
      "Este procedimento não está disponível para agendamento online."
    );
    await expect(stepAnnouncement(page)).toHaveText("Passo 3 de 3: Confirmação");
    await expect.soft(page.getByRole("main")).toContainText("às 08:00");
    await expect.soft(page.getByRole("button", { name: CONFIRM_LABEL })).toBeEnabled();

    await mockProxy(
      page,
      bookingHandlers({
        [CREATE_ROUTE]: { status: 500, body: apiError("SERVER_ERROR", "") },
      })
    );
    await page.getByRole("button", { name: CONFIRM_LABEL }).click();

    await expect(alerta).toContainText(
      "Não foi possível concluir o agendamento. Tente novamente."
    );
    await expect.soft(stepAnnouncement(page)).toHaveText("Passo 3 de 3: Confirmação");
  });
});

// ---------------------------------------------------------------------------
// Navegação entre os passos
// ---------------------------------------------------------------------------

test.describe("voltar dentro do fluxo", () => {
  test("voltar desce um passo por vez e, no primeiro, sai do agendamento para o portal", async ({
    page,
    context,
  }) => {
    await openBooking(page, context);
    const requests = recordRequests(page);
    await page.goto(BOOKING_URL);

    await procedureOptions(page).first().click();
    await chooseDate(page, PORTAL_AVAILABILITY_DATE);
    await page.getByRole("button", { name: "08:00 com Dra. E2E" }).click();
    await expect(stepAnnouncement(page)).toHaveText("Passo 3 de 3: Confirmação");

    await page.getByRole("button", { name: BACK_LABEL }).click();

    // Do resumo volta para a grade, com o dia já escolhido preservado.
    await expect(stepAnnouncement(page)).toHaveText("Passo 2 de 3: Data e horário");
    await expect.soft(page.getByLabel("Data")).toHaveValue(PORTAL_AVAILABILITY_DATE);
    await expect.soft(page.getByRole("button", { name: CONFIRM_LABEL })).toHaveCount(0);

    await page.getByRole("button", { name: BACK_LABEL }).click();

    await expect(stepAnnouncement(page)).toHaveText("Passo 1 de 3: Procedimento");
    await expect(procedureOptions(page)).toHaveCount(2);

    // Trocar de procedimento consulta a grade do procedimento novo.
    await procedureOptions(page).last().click();

    await expect(stepAnnouncement(page)).toHaveText("Passo 2 de 3: Data e horário");
    await expect.poll(() => requests.availabilityProcedures.at(-1)).toBe(IDS.procedureSecond);

    await page.getByRole("button", { name: BACK_LABEL }).click();
    await expect(stepAnnouncement(page)).toHaveText("Passo 1 de 3: Procedimento");

    await page.getByRole("button", { name: BACK_LABEL }).click();

    await expect(page).toHaveURL(/\/portal$/);
    await expect(page.getByRole("heading", { name: "Olá!" })).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Catálogo sem procedimento agendável
// ---------------------------------------------------------------------------

test.describe("catálogo de procedimentos", () => {
  test("sem procedimento agendável a tela manda ligar para a clínica, e falha ao carregar não vira lista vazia", async ({
    page,
    context,
  }) => {
    await openBooking(page, context);
    await mockProxy(page, bookingHandlers({ [PROCEDURES_ROUTE]: { body: { data: [] } } }));
    await page.goto(BOOKING_URL);

    await expect(page.getByText(NO_PROCEDURES_TITLE)).toBeVisible();
    await expect
      .soft(page.getByText("Fale com a clínica por telefone para marcar seu atendimento."))
      .toBeVisible();
    await expect.soft(procedureOptions(page)).toHaveCount(0);
    await expect.soft(stepAnnouncement(page)).toHaveText("Passo 1 de 3: Procedimento");

    await mockProxy(
      page,
      bookingHandlers({
        [PROCEDURES_ROUTE]: { status: 500, body: apiError("SERVER_ERROR", "boom") },
      })
    );
    await page.reload();

    await expect(page.getByText("Não foi possível carregar os procedimentos")).toBeVisible();
    await expect.soft(page.getByText("Verifique a conexão e tente de novo.")).toBeVisible();
    // Falha de carregamento não pode se passar por "a clínica não agenda online".
    await expect.soft(page.getByText(NO_PROCEDURES_TITLE)).toHaveCount(0);
    await expect.soft(procedureOptions(page)).toHaveCount(0);

    // O primeiro passo sem saída travaria o agendamento inteiro: quem falhou
    // aqui não tem lista para clicar nem passo anterior para voltar.
    await mockProxy(page, bookingHandlers());
    await page.getByRole("button", { name: RETRY_LABEL }).click();

    await expect(procedureOptions(page)).toHaveCount(PORTAL_PROCEDURES.length);
    await expect
      .soft(page.getByText("Não foi possível carregar os procedimentos"))
      .toHaveCount(0);
    await expect.soft(stepAnnouncement(page)).toHaveText("Passo 1 de 3: Procedimento");
  });
});

// ---------------------------------------------------------------------------
// No celular, e sem o financeiro da clínica
// ---------------------------------------------------------------------------

test.describe("agendamento no celular", () => {
  test("o fluxo cabe na tela do celular, anuncia o passo atual e não expõe comissão", async ({
    page,
    context,
  }) => {
    await openBooking(page, context);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(BOOKING_URL);

    const main = page.getByRole("main");
    const passos = page.getByRole("list", { name: "Passos do agendamento" });

    // Um passo marcado por vez, e o marcado é o que o anúncio diz.
    await expect(passos.locator('[aria-current="step"]')).toHaveText("Procedimento");
    await expect.soft(stepAnnouncement(page)).toHaveText("Passo 1 de 3: Procedimento");
    // O preço do procedimento é do cliente; a comissão do profissional não.
    await expect.soft(main).toContainText(/R\$\s*150,00/);
    await expect.soft(main).not.toContainText(/[Cc]omissão/);

    await procedureOptions(page).first().click();
    await chooseDate(page, PORTAL_AVAILABILITY_DATE);

    await expect(slotButtons(page)).toHaveCount(3);
    await expect(passos.locator('[aria-current="step"]')).toHaveText("Data e horário");

    // Grade de horário no polegar: nada transborda a largura, e o alvo é tocável.
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    expect.soft(overflow).toBeLessThanOrEqual(1);
    const primeiro = (await slotButtons(page).first().boundingBox())!;
    expect.soft(primeiro.height).toBeGreaterThanOrEqual(40);
    expect.soft(primeiro.x + primeiro.width).toBeLessThanOrEqual(390);

    await slotButtons(page).first().click();

    await expect(passos.locator('[aria-current="step"]')).toHaveText("Confirmação");
    await expect.soft(stepAnnouncement(page)).toHaveText("Passo 3 de 3: Confirmação");
    await expect.soft(main).not.toContainText(/[Cc]omissão/);
    const botao = (await page.getByRole("button", { name: CONFIRM_LABEL }).boundingBox())!;
    expect.soft(botao.height).toBeGreaterThanOrEqual(40);
    expect(botao.x + botao.width).toBeLessThanOrEqual(390);
  });
});
