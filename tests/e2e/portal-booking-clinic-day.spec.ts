import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { mockProxy } from "./fixtures/proxy-mock";
import {
  CLINIC_TIMEZONE,
  IDS,
  PORTAL_AVAILABILITY_DATE,
  PORTAL_PROCEDURES,
  type Fault,
} from "./stub/fixtures";

const BOOKING_URL = "/portal/booking";

const PROCEDURES_ROUTE = "GET api/v1/portal/procedures";
const AVAILABILITY_ROUTE = "GET api/v1/portal/availability";

const NO_SLOTS_TITLE = "Nenhum horário livre neste dia";
const CONFIRM_LABEL = "Confirmar agendamento";

const DEVICE_AHEAD = "Asia/Tokyo";

const DEVICE_BEHIND = "Pacific/Honolulu";

const MIDDAY_AT_CLINIC = "2026-08-19T15:30:00Z";
const CLINIC_DAY = "2026-08-19";
const TOKYO_DAY = "2026-08-20";

const AFTER_MIDNIGHT_AT_CLINIC = "2026-08-19T05:30:00Z";
const HONOLULU_DAY = "2026-08-18";

const DISTANT_INSTANT = "2027-03-14T15:30:00Z";
const DISTANT_CLINIC_DAY = "2027-03-14";
const DISTANT_TOKYO_DAY = "2027-03-15";

type DateFieldState = {
  value: string;
  min: string;
  rangeUnderflow: boolean;
};

async function openBooking(
  page: Page,
  context: BrowserContext,
  instant: string,
  fault?: Fault,
): Promise<void> {
  await seedAuth(context, { role: "client", fault });
  await page.clock.setFixedTime(new Date(instant));
}

function collectPageErrors(page: Page): string[] {
  const errors: string[] = [];

  page.on("pageerror", (error) => errors.push(`${error.name}: ${error.message}`));

  return errors;
}

function recordAvailabilityDates(page: Page): string[] {
  const dates: string[] = [];

  page.on("request", (request) => {
    const url = request.url();

    if (request.method() !== "GET") return;
    if (!url.includes("/api/proxy/api/v1/portal/availability")) return;

    dates.push(new URL(url).searchParams.get("date") ?? "");
  });

  return dates;
}

function dateField(page: Page) {
  return page.getByLabel("Data");
}

async function dateFieldState(page: Page): Promise<DateFieldState> {
  return dateField(page).evaluate((element) => {
    const input = element as HTMLInputElement;

    return {
      value: input.value,
      min: input.min,
      rangeUnderflow: input.validity.rangeUnderflow,
    };
  });
}

async function goToSlotStep(page: Page): Promise<void> {
  await page
    .getByRole("main")
    .getByRole("button")
    .filter({ hasText: /R\$/ })
    .first()
    .click();
  await expect(dateField(page)).toBeVisible();
}

function realClinicDay(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: CLINIC_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

// ---------------------------------------------------------------------------
// Dispositivo à frente da clínica
// ---------------------------------------------------------------------------

test.describe("seletor de data com o dispositivo à frente da clínica", () => {
  test.use({ timezoneId: DEVICE_AHEAD });

  test("o seletor abre no dia da clínica, não no dia já virado do dispositivo", async ({
    page,
    context,
  }) => {
    await openBooking(page, context, MIDDAY_AT_CLINIC);
    await page.goto(BOOKING_URL);
    await goToSlotStep(page);

    const state = await dateFieldState(page);

    expect(state.value).toBe(CLINIC_DAY);
    // O dia do dispositivo é o seguinte: abrir nele faria o cliente pular um dia
    // de agenda que a clínica ainda tem aberto.
    expect(state.value).not.toBe(TOKYO_DAY);
  });

  test("o piso do seletor é o dia da clínica, que segue alcançável", async ({
    page,
    context,
  }) => {
    await openBooking(page, context, MIDDAY_AT_CLINIC);
    await page.goto(BOOKING_URL);
    await goToSlotStep(page);

    expect((await dateFieldState(page)).min).toBe(CLINIC_DAY);

    await dateField(page).fill(CLINIC_DAY);

    const state = await dateFieldState(page);
    expect(state.value).toBe(CLINIC_DAY);
    // Com o piso no dia do dispositivo, o hoje da clínica cairia abaixo do
    // mínimo e o browser o recusaria — era o dia inteiro escondido do cliente.
    expect(state.rangeUnderflow, "o hoje da clínica está abaixo do piso").toBe(false);
  });

  test("a primeira consulta de disponibilidade pede o dia da clínica", async ({
    page,
    context,
  }) => {
    await openBooking(page, context, MIDDAY_AT_CLINIC);
    const dates = recordAvailabilityDates(page);
    await page.goto(BOOKING_URL);
    await goToSlotStep(page);

    await expect(page.getByText(NO_SLOTS_TITLE)).toBeVisible();
    expect(dates).toEqual([CLINIC_DAY]);
  });
});

// ---------------------------------------------------------------------------
// Dispositivo atrás da clínica
// ---------------------------------------------------------------------------

test.describe("seletor de data com o dispositivo atrás da clínica", () => {
  test.use({ timezoneId: DEVICE_BEHIND });

  test("o seletor abre no dia da clínica, não no dia anterior do dispositivo", async ({
    page,
    context,
  }) => {
    await openBooking(page, context, AFTER_MIDNIGHT_AT_CLINIC);
    await page.goto(BOOKING_URL);
    await goToSlotStep(page);

    const state = await dateFieldState(page);

    expect(state.value).toBe(CLINIC_DAY);
    expect(state.value).not.toBe(HONOLULU_DAY);
  });

  test("o dia que na clínica já acabou não fica no campo: volta para o hoje da clínica", async ({
    page,
    context,
  }) => {
    await openBooking(page, context, AFTER_MIDNIGHT_AT_CLINIC);
    const dates = recordAvailabilityDates(page);
    await page.goto(BOOKING_URL);
    await goToSlotStep(page);

    expect((await dateFieldState(page)).min).toBe(CLINIC_DAY);

    await dateField(page).fill(HONOLULU_DAY);

    const state = await dateFieldState(page);
    expect(state.value).toBe(CLINIC_DAY);
    expect(state.rangeUnderflow, "o campo aceitou um dia abaixo do próprio piso").toBe(false);
    expect(dates, "a grade foi pedida para um dia que na clínica já terminou").not.toContain(
      HONOLULU_DAY,
    );
  });
});

// ---------------------------------------------------------------------------
// Determinismo sob relógio congelado
// ---------------------------------------------------------------------------

test.describe("dia da clínica sob relógio congelado", () => {
  test.use({ timezoneId: DEVICE_AHEAD });

  test("o dia inicial vem do instante congelado, não do calendário do processo", async ({
    page,
    context,
  }) => {
    await openBooking(page, context, DISTANT_INSTANT);
    const dates = recordAvailabilityDates(page);
    await page.goto(BOOKING_URL);
    await goToSlotStep(page);

    const state = await dateFieldState(page);

    // A resolução do dia tem de partir do instante que o teste fixou. Lida a
    // hora intrínseca do ambiente, o seletor abriria no dia real e a asserção
    // passaria a derivar com o calendário.
    expect(state.value).toBe(DISTANT_CLINIC_DAY);
    expect(state.min).toBe(DISTANT_CLINIC_DAY);
    expect(state.value).not.toBe(DISTANT_TOKYO_DAY);
    expect(state.value, "o dia veio do calendário real, não do relógio fixado").not.toBe(
      realClinicDay(),
    );
    expect(dates).toEqual([DISTANT_CLINIC_DAY]);
  });
});

// ---------------------------------------------------------------------------
// Degradação: sem fuso utilizável da clínica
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

test.describe("seletor de data sem fuso utilizável da clínica", () => {
  test.use({ timezoneId: DEVICE_AHEAD });

  for (const { name, fault } of WITHOUT_TIMEZONE) {
    test(`com ${name} o seletor continua de pé, no dia do dispositivo`, async ({
      page,
      context,
    }) => {
      const errors = collectPageErrors(page);
      await openBooking(page, context, MIDDAY_AT_CLINIC, fault);
      const dates = recordAvailabilityDates(page);
      await page.goto(BOOKING_URL);
      await goToSlotStep(page);

      const state = await dateFieldState(page);

      // Sem fuso utilizável sobra o do aparelho — é o pior piso possível, mas
      // continua sendo um seletor funcional, e não uma tela derrubada.
      expect(state.value).toBe(TOKYO_DAY);
      expect(state.min).toBe(TOKYO_DAY);
      expect(dates).toEqual([TOKYO_DAY]);
      expect(errors, "erro não tratado no browser").toEqual([]);
    });
  }
});

// ---------------------------------------------------------------------------
// O fluxo inteiro segue fechando com o dispositivo em outro fuso
// ---------------------------------------------------------------------------

test.describe("agendamento completo com o dispositivo em outro fuso", () => {
  test.use({ timezoneId: DEVICE_AHEAD });

  test("escolher procedimento, dia e horário conclui o agendamento", async ({
    page,
    context,
  }) => {
    await openBooking(page, context, MIDDAY_AT_CLINIC);
    const created: Record<string, unknown>[] = [];

    page.on("request", (request) => {
      if (request.method() !== "POST") return;
      if (!request.url().includes("/api/proxy/api/v1/portal/appointments")) return;

      created.push((request.postDataJSON() ?? {}) as Record<string, unknown>);
    });

    await page.goto(BOOKING_URL);
    await goToSlotStep(page);
    await dateField(page).fill(PORTAL_AVAILABILITY_DATE);

    await page.getByRole("button", { name: "08:00 com Dra. E2E" }).click();
    await expect(page.getByRole("main")).toContainText("às 08:00");

    await page.getByRole("button", { name: CONFIRM_LABEL }).click();

    await expect(page).toHaveURL(/\/portal\/appointments$/);
    await expect(page.getByText("Agendamento confirmado.")).toBeVisible();
    expect(created).toEqual([
      {
        procedure_id: IDS.procedure,
        professional_id: IDS.professional,
        starts_at: "2026-08-27T09:00:00-03:00",
      },
    ]);
  });

  test("voltar ao catálogo e escolher outro procedimento mantém o dia da clínica", async ({
    page,
    context,
  }) => {
    await openBooking(page, context, MIDDAY_AT_CLINIC);
    await mockProxy(page, {
      [PROCEDURES_ROUTE]: { body: { data: PORTAL_PROCEDURES } },
      [AVAILABILITY_ROUTE]: { body: { data: [] } },
    });
    await page.goto(BOOKING_URL);
    await goToSlotStep(page);

    await page.getByRole("button", { name: "Voltar" }).click();
    await page
      .getByRole("main")
      .getByRole("button")
      .filter({ hasText: /R\$/ })
      .last()
      .click();

    const state = await dateFieldState(page);
    expect(state.value).toBe(CLINIC_DAY);
    expect(state.min).toBe(CLINIC_DAY);
  });
});
