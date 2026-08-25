import { expect, test, type BrowserContext, type Page, type Route } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { mockProxy } from "./fixtures/proxy-mock";
import {
  IDS,
  PORTAL_AVAILABILITY_DATE,
  PORTAL_NOW,
  PORTAL_PROCEDURES,
  type Fault,
} from "./stub/fixtures";

/**
 * A data que o portal mostra é a da clínica, não a do aparelho do cliente.
 *
 * O stub responde `America/Manaus` (UTC-4) em `/me`, enquanto o dispositivo dos
 * testes vive em outro fuso — é essa divergência que separa "formatou no fuso
 * da clínica" de "formatou no fuso do dispositivo e por sorte deu igual".
 * Todos os instantes abaixo estão em UTC de propósito: assim o offset do
 * payload não empresta a resposta à tela.
 */

const NOW = new Date(PORTAL_NOW);

const LIST_ROUTE = "GET api/v1/portal/appointments";
const PROCEDURES_ROUTE = "GET api/v1/portal/procedures";
const AVAILABILITY_ROUTE = "GET api/v1/portal/availability";

const APPOINTMENTS_URL = "/portal/appointments";
const HISTORY_URL = "/portal/history";
const BOOKING_URL = "/portal/booking";
const HOME_URL = "/portal";

const CANCEL_LABEL = "Cancelar agendamento";

/** Dispositivo à frente da clínica: em Tóquio (UTC+9) já é o dia seguinte. */
const DEVICE_AHEAD = "Asia/Tokyo";

/** Dispositivo atrás da clínica: em Honolulu (UTC-10) ainda é o dia anterior. */
const DEVICE_BEHIND = "Pacific/Honolulu";

/** 21:30 de terça em Manaus; 10:30 de quarta em Tóquio. */
const LATE_NIGHT = "2026-08-26T01:30:00Z";
const LATE_NIGHT_AT_CLINIC = "ter., 25 de ago. às 21:30";
const LATE_NIGHT_ON_TOKYO = "qua., 26 de ago. às 10:30";

/** 01:30 de terça em Manaus; 19:30 de segunda em Honolulu. */
const EARLY_MORNING = "2026-08-25T05:30:00Z";
const EARLY_MORNING_AT_CLINIC = "ter., 25 de ago. às 01:30";
const EARLY_MORNING_ON_HONOLULU = "seg., 24 de ago. às 19:30";

/** Atendimento passado: 21:30 de 1º de julho na clínica; 2 de julho em Tóquio. */
const PAST_LATE_NIGHT = "2026-07-02T01:30:00Z";
const PAST_LATE_NIGHT_AT_CLINIC = "01 de julho de 2026";
const PAST_LATE_NIGHT_ON_TOKYO = "02 de julho de 2026";

type StubbedAppointment = {
  id: string;
  status: string;
  starts_at: string;
  ends_at?: string | null;
  price?: string | null;
  procedure?: { id: string; name: string; duration_minutes?: number | null } | null;
  professional?: { id: string; name: string } | null;
};

function appointment(overrides: StubbedAppointment): StubbedAppointment {
  return {
    ends_at: new Date(new Date(overrides.starts_at).getTime() + 3_600_000).toISOString(),
    price: "150.00",
    procedure: { id: IDS.procedure, name: "Limpeza de Pele", duration_minutes: 60 },
    professional: { id: IDS.professional, name: "Dra. E2E" },
    ...overrides,
  };
}

function listPage(appointments: readonly StubbedAppointment[]) {
  return {
    data: {
      data: appointments,
      current_page: 1,
      last_page: 1,
      per_page: 15,
      total: appointments.length,
    },
  };
}

async function json(route: Route, body: unknown, status = 200): Promise<void> {
  await route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
}

/** Sessão de cliente e relógio congelado: o recorte futuro/passado depende de "agora". */
async function openPortal(
  page: Page,
  context: BrowserContext,
  fault?: Fault,
): Promise<void> {
  await seedAuth(context, { role: "client", fault });
  await page.clock.setFixedTime(NOW);
}

/** Erros não tratados no browser — um `RangeError` de fuso inválido cai aqui. */
function collectPageErrors(page: Page): string[] {
  const errors: string[] = [];

  page.on("pageerror", (error) => errors.push(`${error.name}: ${error.message}`));

  return errors;
}

function items(page: Page) {
  return page.getByRole("article");
}

function entries(page: Page) {
  return page.getByRole("main").getByRole("listitem");
}

function card(page: Page) {
  return page.getByRole("article").filter({ hasText: "Próximo agendamento" });
}

// ---------------------------------------------------------------------------
// Virada de dia — dispositivo à frente da clínica
// ---------------------------------------------------------------------------

test.describe("data do agendamento com o dispositivo à frente da clínica", () => {
  test.use({ timezoneId: DEVICE_AHEAD });

  test("a lista mostra a data e a hora da clínica, não a do dispositivo", async ({
    page,
    context,
  }) => {
    await openPortal(page, context);
    await mockProxy(page, {
      [LIST_ROUTE]: {
        body: listPage([appointment({ id: IDS.portalUpcoming, status: "confirmed", starts_at: LATE_NIGHT })]),
      },
    });
    await page.goto(APPOINTMENTS_URL);

    await expect(items(page)).toHaveCount(1);
    await expect(items(page).first()).toContainText(LATE_NIGHT_AT_CLINIC);
    // O dia do dispositivo é outro: se ele vazar, o cliente vem no dia errado.
    await expect.soft(items(page).first()).not.toContainText(LATE_NIGHT_ON_TOKYO);
  });

  test("o diálogo de cancelamento repete a data da clínica", async ({ page, context }) => {
    await openPortal(page, context);
    await mockProxy(page, {
      [LIST_ROUTE]: {
        body: listPage([appointment({ id: IDS.portalUpcoming, status: "confirmed", starts_at: LATE_NIGHT })]),
      },
    });
    await page.goto(APPOINTMENTS_URL);

    await page.getByRole("button", { name: CANCEL_LABEL }).click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    // É o texto que o cliente lê antes de confirmar algo irreversível.
    await expect(dialog).toContainText(LATE_NIGHT_AT_CLINIC);
    await expect.soft(dialog).not.toContainText(LATE_NIGHT_ON_TOKYO);
  });

  test("o destaque da home mostra a data da clínica", async ({ page, context }) => {
    await openPortal(page, context);
    await mockProxy(page, {
      [LIST_ROUTE]: {
        body: listPage([appointment({ id: IDS.portalUpcoming, status: "confirmed", starts_at: LATE_NIGHT })]),
      },
    });
    await page.goto(HOME_URL);

    await expect(card(page)).toBeVisible();
    await expect(card(page)).toContainText(LATE_NIGHT_AT_CLINIC);
    await expect.soft(card(page)).not.toContainText(LATE_NIGHT_ON_TOKYO);
  });

  test("a data por extenso do histórico é a do dia da clínica", async ({ page, context }) => {
    await openPortal(page, context);
    await mockProxy(page, {
      [LIST_ROUTE]: {
        body: listPage([
          appointment({ id: IDS.portalPast, status: "completed", starts_at: PAST_LATE_NIGHT }),
        ]),
      },
    });
    await page.goto(HISTORY_URL);

    await expect(entries(page)).toHaveCount(1);
    await expect(entries(page).first()).toContainText(PAST_LATE_NIGHT_AT_CLINIC);
    await expect.soft(entries(page).first()).toContainText("às 21:30");
    await expect.soft(entries(page).first()).not.toContainText(PAST_LATE_NIGHT_ON_TOKYO);
  });
});

// ---------------------------------------------------------------------------
// Virada de dia — dispositivo atrás da clínica
// ---------------------------------------------------------------------------

test.describe("data do agendamento com o dispositivo atrás da clínica", () => {
  test.use({ timezoneId: DEVICE_BEHIND });

  test("a lista mostra a data e a hora da clínica, não a do dispositivo", async ({
    page,
    context,
  }) => {
    await openPortal(page, context);
    await mockProxy(page, {
      [LIST_ROUTE]: {
        body: listPage([
          appointment({ id: IDS.portalUpcoming, status: "confirmed", starts_at: EARLY_MORNING }),
        ]),
      },
    });
    await page.goto(APPOINTMENTS_URL);

    await expect(items(page)).toHaveCount(1);
    await expect(items(page).first()).toContainText(EARLY_MORNING_AT_CLINIC);
    await expect.soft(items(page).first()).not.toContainText(EARLY_MORNING_ON_HONOLULU);
  });

  test("o destaque da home mostra a data da clínica", async ({ page, context }) => {
    await openPortal(page, context);
    await mockProxy(page, {
      [LIST_ROUTE]: {
        body: listPage([
          appointment({ id: IDS.portalUpcoming, status: "confirmed", starts_at: EARLY_MORNING }),
        ]),
      },
    });
    await page.goto(HOME_URL);

    await expect(card(page)).toBeVisible();
    await expect(card(page)).toContainText(EARLY_MORNING_AT_CLINIC);
    await expect.soft(card(page)).not.toContainText(EARLY_MORNING_ON_HONOLULU);
  });
});

// ---------------------------------------------------------------------------
// Aviso de procedimento repetido
// ---------------------------------------------------------------------------

/** 21:30 de sábado em Manaus; 10:30 de domingo em Tóquio. */
const BOOKED_LATE_NIGHT = "2026-08-30T01:30:00Z";

/** Horário livre às 21:30 de quinta na clínica; 10:30 de sexta em Tóquio. */
const SLOT_LATE_NIGHT = "2026-08-28T01:30:00Z";

function historyByScope(byScope: { upcoming?: unknown[]; past?: unknown[] }) {
  return async (route: Route) => {
    const scope = new URL(route.request().url()).searchParams.get("scope");
    await json(route, listPage((byScope[scope === "past" ? "past" : "upcoming"] ?? []) as StubbedAppointment[]));
  };
}

function bookingHandlers(overrides: Parameters<typeof mockProxy>[1] = {}) {
  return {
    [PROCEDURES_ROUTE]: { body: { data: PORTAL_PROCEDURES } },
    [AVAILABILITY_ROUTE]: async (route: Route) => {
      await json(route, {
        data: [
          {
            starts_at: SLOT_LATE_NIGHT,
            professional: { id: IDS.professional, name: "Dra. E2E" },
          },
        ],
      });
    },
    ...overrides,
  };
}

/** Chega ao passo de confirmação pelo primeiro procedimento do catálogo. */
async function goToConfirmStep(page: Page): Promise<void> {
  await page
    .getByRole("main")
    .getByRole("button")
    .filter({ hasText: /R\$/ })
    .first()
    .click();
  await page.getByLabel("Data").fill(PORTAL_AVAILABILITY_DATE);
  await page.getByRole("button", { name: "21:30 com Dra. E2E" }).click();
  await expect(page.getByRole("button", { name: "Confirmar agendamento" })).toBeVisible();
}

test.describe("avisos de procedimento repetido no fuso da clínica", () => {
  test.use({ timezoneId: DEVICE_AHEAD });

  test("o agendamento já marcado é anunciado com a data da clínica", async ({
    page,
    context,
  }) => {
    await openPortal(page, context);
    await mockProxy(
      page,
      bookingHandlers({
        [LIST_ROUTE]: historyByScope({
          upcoming: [
            appointment({
              id: IDS.portalUpcoming,
              status: "confirmed",
              starts_at: BOOKED_LATE_NIGHT,
            }),
          ],
        }),
      }),
    );
    await page.goto(BOOKING_URL);
    await goToConfirmStep(page);

    await expect(page.getByText(/Você já tem um agendamento de/)).toHaveText(
      "Você já tem um agendamento de Limpeza de Pele em sáb., 29 de ago. às 21:30 (horário da clínica).",
    );
  });

  test("o último atendimento é anunciado com a data da clínica", async ({ page, context }) => {
    await openPortal(page, context);
    await mockProxy(
      page,
      bookingHandlers({
        [LIST_ROUTE]: historyByScope({
          past: [
            appointment({
              id: IDS.portalPast,
              status: "completed",
              starts_at: PAST_LATE_NIGHT,
            }),
          ],
        }),
      }),
    );
    await page.goto(BOOKING_URL);
    await goToConfirmStep(page);

    await expect(page.getByText(/Seu último atendimento de/)).toHaveText(
      `Seu último atendimento de Limpeza de Pele foi em ${PAST_LATE_NIGHT_AT_CLINIC} (horário da clínica).`,
    );
    await expect
      .soft(page.getByRole("main"))
      .not.toContainText(PAST_LATE_NIGHT_ON_TOKYO);
  });

  test("o resumo da confirmação repete o horário da clínica", async ({ page, context }) => {
    await openPortal(page, context);
    await mockProxy(page, bookingHandlers({ [LIST_ROUTE]: historyByScope({}) }));
    await page.goto(BOOKING_URL);
    await goToConfirmStep(page);

    await expect(page.getByRole("main")).toContainText("qui., 27 de ago. às 21:30");
    await expect.soft(page.getByRole("main")).not.toContainText("28 de ago");
  });
});

// ---------------------------------------------------------------------------
// Passo do horário — rótulo acessível e texto visível no mesmo fuso
// ---------------------------------------------------------------------------

test.describe("grade de horários no fuso da clínica", () => {
  test.use({ timezoneId: DEVICE_AHEAD });

  test("o horário oferecido é o da clínica e o rótulo acessível diz o mesmo", async ({
    page,
    context,
  }) => {
    await openPortal(page, context);
    await mockProxy(page, bookingHandlers({ [LIST_ROUTE]: historyByScope({}) }));
    await page.goto(BOOKING_URL);

    await page
      .getByRole("main")
      .getByRole("button")
      .filter({ hasText: /R\$/ })
      .first()
      .click();
    await page.getByLabel("Data").fill(PORTAL_AVAILABILITY_DATE);

    const slot = page.getByRole("button", { name: "21:30 com Dra. E2E" });
    await expect(slot).toBeVisible();
    // Quem usa leitor de tela e quem lê a tela precisam ouvir/ver o mesmo horário.
    await expect(slot).toHaveText("21:30");
    await expect.soft(page.getByRole("button", { name: /^10:30 com/ })).toHaveCount(0);
  });
});

// ---------------------------------------------------------------------------
// Degradação: sem fuso utilizável, a tela fica de pé no fuso do dispositivo
// ---------------------------------------------------------------------------

/**
 * Dois faults, porque são dois os caminhos que sobram sem fuso da clínica: o
 * campo chega vazio, ou chega preenchido com algo que o `Intl` recusa. As
 * outras formas de payload sem fuso (clínica ausente, campo ausente) desembocam
 * no primeiro e são cobertas onde o perfil é mapeado, em
 * `portal-clinic-timezone.spec.ts`.
 */
const WITHOUT_TIMEZONE: readonly { name: string; fault: Fault }[] = [
  { name: "fuso nulo no payload da clínica", fault: "clinic-timezone-null" },
  { name: "fuso que o navegador não conhece", fault: "clinic-timezone-unknown" },
];

test.describe("portal sem fuso utilizável da clínica", () => {
  test.use({ timezoneId: DEVICE_AHEAD });

  for (const { name, fault } of WITHOUT_TIMEZONE) {
    test(`com ${name} a lista continua de pé, formatando no dispositivo`, async ({
      page,
      context,
    }) => {
      const errors = collectPageErrors(page);
      await openPortal(page, context, fault);
      await mockProxy(page, {
        [LIST_ROUTE]: {
          body: listPage([
            appointment({ id: IDS.portalUpcoming, status: "confirmed", starts_at: LATE_NIGHT }),
          ]),
        },
      });
      await page.goto(APPOINTMENTS_URL);

      await expect(page.getByRole("heading", { name: "Meus agendamentos" })).toBeVisible();
      await expect(items(page)).toHaveCount(1);
      // Sem fuso utilizável a data cai no dispositivo — é o pior fuso possível,
      // mas continua sendo uma data na tela, e não uma tela em branco.
      await expect(items(page).first()).toContainText(LATE_NIGHT_ON_TOKYO);
      expect(errors, "erro não tratado no browser").toEqual([]);
    });
  }

  test("o fuso desconhecido não impede o aviso de procedimento repetido", async ({
    page,
    context,
  }) => {
    const errors = collectPageErrors(page);
    await openPortal(page, context, "clinic-timezone-unknown");
    await mockProxy(
      page,
      bookingHandlers({
        [LIST_ROUTE]: historyByScope({
          upcoming: [
            appointment({
              id: IDS.portalUpcoming,
              status: "confirmed",
              starts_at: BOOKED_LATE_NIGHT,
            }),
          ],
        }),
      }),
    );
    await page.goto(BOOKING_URL);

    await page
      .getByRole("main")
      .getByRole("button")
      .filter({ hasText: /R\$/ })
      .first()
      .click();
    await page.getByLabel("Data").fill(PORTAL_AVAILABILITY_DATE);
    // A grade também formata: com o fuso recusado, o horário sai no dispositivo.
    await page.getByRole("button", { name: "10:30 com Dra. E2E" }).click();

    await expect(page.getByText(/Você já tem um agendamento de/)).toHaveText(
      "Você já tem um agendamento de Limpeza de Pele em dom., 30 de ago. às 10:30.",
    );
    expect(errors, "erro não tratado no browser").toEqual([]);
  });
});
