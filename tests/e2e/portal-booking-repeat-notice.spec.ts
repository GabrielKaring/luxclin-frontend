import { expect, test, type BrowserContext, type Page, type Route } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { apiError, mockProxy } from "./fixtures/proxy-mock";
import {
  IDS,
  PORTAL_AVAILABILITY,
  PORTAL_AVAILABILITY_DATE,
  PORTAL_NOW,
  PORTAL_PROCEDURES,
} from "./stub/fixtures";

// As horas esperadas nas asserções são as do fuso da clínica (UTC-4 em
// CLINIC_TIMEZONE), não as do offset -03:00 que as fixtures usam no payload
// nem as do dispositivo: é a clínica que manda no que o portal exibe. Como o
// dispositivo destes testes está uma hora à frente, o horário vem sempre
// acompanhado do rótulo que diz de quem é o relógio.

const CLINIC_HINT = "(horário da clínica)";

const NOW = new Date(PORTAL_NOW);

const BOOKING_URL = "/portal/booking";

const PROCEDURES_ROUTE = "GET api/v1/portal/procedures";
const AVAILABILITY_ROUTE = "GET api/v1/portal/availability";
const APPOINTMENTS_ROUTE = "GET api/v1/portal/appointments";
const CREATE_ROUTE = "POST api/v1/portal/appointments";

const CONFIRM_LABEL = "Confirmar agendamento";
const BACK_LABEL = "Voltar";

const SLOT_LABEL = "08:00 com Dra. E2E";

type Handlers = Parameters<typeof mockProxy>[1];

async function openBooking(page: Page, context: BrowserContext): Promise<void> {
  await seedAuth(context, { role: "client" });
  await page.clock.setFixedTime(NOW);
}

async function json(route: Route, body: unknown, status = 200): Promise<void> {
  await route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
}

/** O paginador do backend: os itens moram em `data.data`. */
function page1(items: unknown[]) {
  return {
    data: {
      data: items,
      current_page: 1,
      last_page: 1,
      per_page: 15,
      total: items.length,
    },
  };
}

function bookingHandlers(overrides: Handlers = {}): Handlers {
  return {
    [PROCEDURES_ROUTE]: { body: { data: PORTAL_PROCEDURES } },
    [AVAILABILITY_ROUTE]: async (route) => {
      const date = new URL(route.request().url()).searchParams.get("date");
      const data = date === PORTAL_AVAILABILITY_DATE ? PORTAL_AVAILABILITY : [];
      await json(route, { data });
    },
    [CREATE_ROUTE]: {
      status: 201,
      body: {
        data: {
          id: IDS.portalCreated,
          status: "pending",
          starts_at: `${PORTAL_AVAILABILITY_DATE}T09:00:00-03:00`,
          ends_at: `${PORTAL_AVAILABILITY_DATE}T10:00:00-03:00`,
          price: "150.00",
        },
      },
    },
    ...overrides,
  };
}

/** Responde às duas consultas do aviso pelo `scope` que cada uma pede. */
function historyHandler(byScope: { upcoming?: unknown[]; past?: unknown[] }) {
  return async (route: Route) => {
    const scope = new URL(route.request().url()).searchParams.get("scope");
    await json(route, page1(byScope[scope === "past" ? "past" : "upcoming"] ?? []));
  };
}

function futureAppointment(id: string, status: string, startsAt: string) {
  return {
    id,
    status,
    starts_at: startsAt,
    ends_at: null,
    price: "150.00",
    procedure: { id: IDS.procedure, name: "Limpeza de Pele", duration_minutes: 60 },
    professional: { id: IDS.professional, name: "Dra. E2E" },
  };
}

type HistoryQuery = {
  scope: string | null;
  status: string | null;
  procedure_id: string | null;
  per_page: string | null;
};

/** Guarda as consultas que o aviso dispara, para conferir o recorte pedido. */
function recordHistoryQueries(page: Page): HistoryQuery[] {
  const queries: HistoryQuery[] = [];

  page.on("request", (request) => {
    const url = request.url();

    if (request.method() !== "GET") return;
    if (!url.includes("/api/proxy/api/v1/portal/appointments")) return;

    const params = new URL(url).searchParams;
    queries.push({
      scope: params.get("scope"),
      status: params.get("status"),
      procedure_id: params.get("procedure_id"),
      per_page: params.get("per_page"),
    });
  });

  return queries;
}

function bookedNotice(page: Page) {
  return page.getByText(/Você já tem um agendamento de/);
}

function lastVisitNotice(page: Page) {
  return page.getByText(/Seu último atendimento de/);
}

function confirmButton(page: Page) {
  return page.getByRole("button", { name: CONFIRM_LABEL });
}

async function goToConfirmStep(page: Page, procedure: "first" | "last"): Promise<void> {
  const options = page
    .getByRole("main")
    .getByRole("button")
    .filter({ hasText: /R\$/ });

  await (procedure === "first" ? options.first() : options.last()).click();
  await page.getByLabel("Data").fill(PORTAL_AVAILABILITY_DATE);
  await page.getByRole("button", { name: SLOT_LABEL }).click();
  await expect(confirmButton(page)).toBeVisible();
}

// ---------------------------------------------------------------------------
// Os dois sinais na mesma tela, sem travar a conclusão
// ---------------------------------------------------------------------------

test.describe("aviso de procedimento repetido na confirmação", () => {
  test("agendamento futuro e último atendimento do mesmo procedimento aparecem juntos e ainda assim dá para concluir", async ({
    page,
    context,
  }) => {
    await openBooking(page, context);
    const queries = recordHistoryQueries(page);
    await page.goto(BOOKING_URL);

    await page
      .getByRole("main")
      .getByRole("button")
      .filter({ hasText: /R\$/ })
      .first()
      .click();
    await page.getByLabel("Data").fill(PORTAL_AVAILABILITY_DATE);

    // O aviso é do passo de confirmação: antes dele nada é perguntado nem exibido.
    await expect(page.getByRole("button", { name: SLOT_LABEL })).toBeVisible();
    await expect.soft(bookedNotice(page)).toHaveCount(0);
    await expect.soft(lastVisitNotice(page)).toHaveCount(0);
    expect.soft(queries).toEqual([]);

    await page.getByRole("button", { name: SLOT_LABEL }).click();

    // Um bloco só, com um sinal de cada — nada de mensagem repetida.
    await expect(bookedNotice(page)).toHaveCount(1);
    await expect
      .soft(
        page
          .getByRole("main")
          .getByRole("status")
          .filter({ hasText: /Você já tem um agendamento de/ })
      )
      .toHaveCount(1);
    await expect
      .soft(bookedNotice(page))
      .toHaveText(
        `Você já tem um agendamento de Limpeza de Pele em ter., 25 de ago. às 13:00 ${CLINIC_HINT}.`
      );
    await expect(lastVisitNotice(page)).toHaveCount(1);
    await expect
      .soft(lastVisitNotice(page))
      .toHaveText("Seu último atendimento de Limpeza de Pele foi em 01 de julho de 2026.");
    // O cancelado de 15/06 é do mesmo procedimento e não pode virar atendimento.
    await expect.soft(page.getByRole("main")).not.toContainText("15 de junho");

    // Avisar, não bloquear: nada de ciência a marcar e o botão continua à mão.
    await expect.soft(page.getByRole("checkbox")).toHaveCount(0);
    await expect.soft(confirmButton(page)).toBeEnabled();
    await expect.soft(confirmButton(page)).toBeInViewport();

    await expect.poll(() => queries.length).toBe(2);
    expect.soft(queries).toContainEqual({
      scope: "upcoming",
      status: null,
      procedure_id: IDS.procedure,
      per_page: null,
    });
    expect.soft(queries).toContainEqual({
      scope: "past",
      status: "completed",
      procedure_id: IDS.procedure,
      per_page: "1",
    });

    await confirmButton(page).click();

    await expect(page).toHaveURL(/\/portal\/appointments$/);
    await expect(page.getByText("Agendamento confirmado.")).toBeVisible();
  });

  test("cada procedimento traz o seu próprio aviso, e quem nunca fez aquele procedimento não vê data de atendimento", async ({
    page,
    context,
  }) => {
    await openBooking(page, context);
    await page.goto(BOOKING_URL);

    await goToConfirmStep(page, "last");

    // Massagem tem futuro marcado, mas nenhum atendimento realizado.
    await expect(bookedNotice(page)).toHaveText(
      `Você já tem um agendamento de Massagem Relaxante em qui., 20 de ago. às 08:00 ${CLINIC_HINT}.`
    );
    await expect.soft(lastVisitNotice(page)).toHaveCount(0);
    await expect.soft(confirmButton(page)).toBeEnabled();

    await page.getByRole("button", { name: BACK_LABEL }).click();
    await page.getByRole("button", { name: BACK_LABEL }).click();
    await goToConfirmStep(page, "first");

    // Trocar de procedimento troca o aviso: nada da Massagem sobra na tela.
    await expect(bookedNotice(page)).toHaveText(
      `Você já tem um agendamento de Limpeza de Pele em ter., 25 de ago. às 13:00 ${CLINIC_HINT}.`
    );
    await expect.soft(lastVisitNotice(page)).toHaveText(
      "Seu último atendimento de Limpeza de Pele foi em 01 de julho de 2026."
    );
    await expect.soft(page.getByRole("main")).not.toContainText("Massagem Relaxante");
  });

  test("cliente sem nenhum agendamento daquele procedimento chega ao resumo sem aviso algum", async ({
    page,
    context,
  }) => {
    await openBooking(page, context);
    const queries = recordHistoryQueries(page);
    await mockProxy(
      page,
      bookingHandlers({ [APPOINTMENTS_ROUTE]: historyHandler({ upcoming: [], past: [] }) })
    );
    await page.goto(BOOKING_URL);

    await goToConfirmStep(page, "first");

    await expect.soft(bookedNotice(page)).toHaveCount(0);
    await expect.soft(lastVisitNotice(page)).toHaveCount(0);
    // A ausência é resposta vazia, não pergunta que deixou de ser feita.
    await expect.poll(() => queries.length).toBe(2);
    await expect.soft(confirmButton(page)).toBeEnabled();

    await confirmButton(page).click();
    await expect(page).toHaveURL(/\/portal\/appointments$/);
  });

  test("cancelamento e falta no futuro não passam por agendamento já marcado", async ({
    page,
    context,
  }) => {
    await openBooking(page, context);
    await mockProxy(
      page,
      bookingHandlers({
        [APPOINTMENTS_ROUTE]: historyHandler({
          // O recorte `upcoming` é de tempo e devolve o cancelado junto: quem
          // desmarcou não tem agendamento a repetir.
          upcoming: [
            futureAppointment(IDS.portalUpcoming, "cancelled", "2026-08-25T14:00:00-03:00"),
            futureAppointment(IDS.portalSoon, "no_show", "2026-08-26T14:00:00-03:00"),
          ],
          past: [],
        }),
      })
    );
    await page.goto(BOOKING_URL);

    await goToConfirmStep(page, "first");

    await expect.soft(bookedNotice(page)).toHaveCount(0);
    await expect.soft(page.getByRole("main")).not.toContainText("25 de ago");
    await expect.soft(confirmButton(page)).toBeEnabled();
  });

  test("um agendamento futuro em andamento ou pendente conta como já marcado", async ({
    page,
    context,
  }) => {
    await openBooking(page, context);
    await mockProxy(
      page,
      bookingHandlers({
        [APPOINTMENTS_ROUTE]: historyHandler({
          upcoming: [
            futureAppointment(IDS.portalUpcoming, "cancelled", "2026-08-25T14:00:00-03:00"),
            futureAppointment(IDS.portalSoon, "pending", "2026-08-26T16:30:00-03:00"),
          ],
          past: [],
        }),
      })
    );
    await page.goto(BOOKING_URL);

    await goToConfirmStep(page, "first");

    // O aviso aponta o agendamento de pé, não o cancelado que veio antes dele.
    await expect(bookedNotice(page)).toHaveText(
      `Você já tem um agendamento de Limpeza de Pele em qua., 26 de ago. às 15:30 ${CLINIC_HINT}.`
    );

    await mockProxy(
      page,
      bookingHandlers({
        [APPOINTMENTS_ROUTE]: historyHandler({
          upcoming: [
            futureAppointment(IDS.portalUpcoming, "cancelled", "2026-08-25T14:00:00-03:00"),
            futureAppointment(IDS.portalSoon, "in_progress", "2026-08-27T09:30:00-03:00"),
          ],
          past: [],
        }),
      })
    );
    await page.reload();

    await goToConfirmStep(page, "first");

    await expect(bookedNotice(page)).toHaveText(
      `Você já tem um agendamento de Limpeza de Pele em qui., 27 de ago. às 08:30 ${CLINIC_HINT}.`
    );
  });

  test("falha ao consultar o histórico não vira aviso nem impede a confirmação", async ({
    page,
    context,
  }) => {
    await openBooking(page, context);
    await mockProxy(
      page,
      bookingHandlers({
        [APPOINTMENTS_ROUTE]: { status: 500, body: apiError("SERVER_ERROR", "boom") },
      })
    );
    await page.goto(BOOKING_URL);

    await goToConfirmStep(page, "first");

    await expect.soft(bookedNotice(page)).toHaveCount(0);
    await expect.soft(lastVisitNotice(page)).toHaveCount(0);
    // Nem erro na cara do cliente: o histórico é acessório do resumo.
    await expect.soft(page.getByRole("main").getByRole("alert")).toHaveCount(0);
    await expect(confirmButton(page)).toBeEnabled();

    await confirmButton(page).click();

    await expect(page).toHaveURL(/\/portal\/appointments$/);
  });
});
