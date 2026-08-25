import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import {
  IDS,
  PORTAL_AVAILABILITY,
  PORTAL_AVAILABILITY_DATE,
} from "./stub/fixtures";

const BOOKING_URL = "/portal/booking";

const DEVICE_BEHIND = "Pacific/Honolulu";

const BEFORE_CLINIC_MIDNIGHT = "2026-08-20T03:30:00Z";

const AFTER_CLINIC_MIDNIGHT = "2026-08-20T04:30:00Z";

const EXPIRED_DAY = "2026-08-19";
const NEW_CLINIC_DAY = "2026-08-20";
const FUTURE_DAY = PORTAL_AVAILABILITY_DATE;

const NO_SLOTS_TITLE = "Nenhum horário livre neste dia";
const CONFIRM_LABEL = "Confirmar agendamento";
const BACK_LABEL = "Voltar";

const FIRST_SLOT_LABEL = "08:00 com Dra. E2E";
const FIRST_SLOT_STARTS_AT = "2026-08-27T09:00:00-03:00";

type DateFieldState = {
  value: string;
  min: string;
  rangeUnderflow: boolean;
};

async function openBooking(page: Page, context: BrowserContext): Promise<void> {
  await seedAuth(context, { role: "client" });
  await page.clock.setFixedTime(new Date(BEFORE_CLINIC_MIDNIGHT));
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

function recordCreated(page: Page): Record<string, unknown>[] {
  const created: Record<string, unknown>[] = [];

  page.on("request", (request) => {
    if (request.method() !== "POST") return;
    if (!request.url().includes("/api/proxy/api/v1/portal/appointments")) return;

    created.push((request.postDataJSON() ?? {}) as Record<string, unknown>);
  });

  return created;
}

async function chooseProcedure(page: Page): Promise<void> {
  await page
    .getByRole("main")
    .getByRole("button")
    .filter({ hasText: /R\$/ })
    .first()
    .click();
  await expect(dateField(page)).toBeVisible();
}

async function openSlotStep(page: Page): Promise<void> {
  await page.goto(BOOKING_URL);
  await chooseProcedure(page);
}

async function crossClinicMidnight(page: Page): Promise<void> {
  await page.clock.setFixedTime(new Date(AFTER_CLINIC_MIDNIGHT));
  await page.getByRole("button", { name: BACK_LABEL }).click();
  await chooseProcedure(page);
}

async function slotsOnEveryDay(page: Page): Promise<void> {
  await page.route("**/api/proxy/api/v1/portal/availability*", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ data: PORTAL_AVAILABILITY }),
    }),
  );
}

test.use({ timezoneId: DEVICE_BEHIND });

test.describe("virada da meia-noite com o dia escolhido já vencido", () => {
  test("o campo passa a mostrar o novo hoje da clínica, e o piso acompanha", async ({
    page,
    context,
  }) => {
    await openBooking(page, context);
    await openSlotStep(page);

    const before = await dateFieldState(page);
    expect(before.value).toBe(EXPIRED_DAY);
    expect(before.min).toBe(EXPIRED_DAY);

    await crossClinicMidnight(page);

    const after = await dateFieldState(page);
    expect(after.value).toBe(NEW_CLINIC_DAY);
    expect(after.min).toBe(NEW_CLINIC_DAY);
    expect(after.value).not.toBe(EXPIRED_DAY);
  });

  test("a correção é silenciosa, sem aviso na tela", async ({ page, context }) => {
    await openBooking(page, context);
    await openSlotStep(page);

    await crossClinicMidnight(page);

    await expect(dateField(page)).toHaveValue(NEW_CLINIC_DAY);
    expect(await page.getByRole("main").getByRole("alert").count()).toBe(0);
  });

  test("a disponibilidade passa a ser pedida para o dia novo, nunca mais para o vencido", async ({
    page,
    context,
  }) => {
    await openBooking(page, context);
    const dates = recordAvailabilityDates(page);
    await openSlotStep(page);

    await expect(page.getByText(NO_SLOTS_TITLE)).toBeVisible();
    expect(dates).toEqual([EXPIRED_DAY]);
    const untilCrossing = dates.length;

    await crossClinicMidnight(page);

    await expect.poll(() => dates.length).toBeGreaterThan(untilCrossing);
    const afterCrossing = dates.slice(untilCrossing);
    expect(afterCrossing.at(-1)).toBe(NEW_CLINIC_DAY);
    expect(afterCrossing, "a grade voltou a ser pedida para o dia vencido").not.toContain(
      EXPIRED_DAY,
    );
  });

  test("o campo nunca fica com valor abaixo do próprio piso", async ({ page, context }) => {
    await openBooking(page, context);
    await openSlotStep(page);

    await crossClinicMidnight(page);

    const state = await dateFieldState(page);
    expect(state.rangeUnderflow, "o campo ficou com a data abaixo do mínimo").toBe(false);
    expect(state.value >= state.min, `${state.value} está antes de ${state.min}`).toBe(true);
  });
});

test.describe("virada da meia-noite com um dia futuro escolhido", () => {
  test("a escolha do cliente permanece exatamente onde estava", async ({ page, context }) => {
    await openBooking(page, context);
    await openSlotStep(page);
    await dateField(page).fill(FUTURE_DAY);
    await expect(page.getByRole("button", { name: FIRST_SLOT_LABEL })).toBeVisible();

    await crossClinicMidnight(page);

    const state = await dateFieldState(page);
    expect(state.value).toBe(FUTURE_DAY);
    expect(state.min).toBe(NEW_CLINIC_DAY);
    await expect(page.getByRole("button", { name: FIRST_SLOT_LABEL })).toBeVisible();
  });

  test("a disponibilidade continua sendo pedida para o dia escolhido", async ({
    page,
    context,
  }) => {
    await openBooking(page, context);
    const dates = recordAvailabilityDates(page);
    await openSlotStep(page);
    await dateField(page).fill(FUTURE_DAY);
    await expect(page.getByRole("button", { name: FIRST_SLOT_LABEL })).toBeVisible();

    const untilCrossing = dates.length;
    await crossClinicMidnight(page);

    await expect.poll(() => dates.length).toBeGreaterThan(untilCrossing);
    const afterCrossing = dates.slice(untilCrossing);
    expect(afterCrossing.at(-1)).toBe(FUTURE_DAY);
    expect(afterCrossing, "a grade trocou para o hoje da clínica sozinha").not.toContain(
      NEW_CLINIC_DAY,
    );
  });
});

test.describe("data apagada no seletor", () => {
  test("apagar a data devolve o campo ao hoje da clínica em vez de deixá-lo em branco", async ({
    page,
    context,
  }) => {
    await openBooking(page, context);
    const dates = recordAvailabilityDates(page);
    await openSlotStep(page);
    await dateField(page).fill(FUTURE_DAY);
    await expect(page.getByRole("button", { name: FIRST_SLOT_LABEL })).toBeVisible();

    await dateField(page).fill("");

    await expect(dateField(page)).toHaveValue(EXPIRED_DAY);
    await expect(page.getByText(NO_SLOTS_TITLE)).toBeVisible();
    expect(dates, "a disponibilidade foi consultada com a data vazia").not.toContain("");
  });
});

test.describe("agendamento concluído depois da virada", () => {
  test("o horário escolhido define o starts_at enviado, não o dia do campo", async ({
    page,
    context,
  }) => {
    await openBooking(page, context);
    await slotsOnEveryDay(page);
    const created = recordCreated(page);
    await openSlotStep(page);

    await crossClinicMidnight(page);
    await expect(dateField(page)).toHaveValue(NEW_CLINIC_DAY);

    await page.getByRole("button", { name: FIRST_SLOT_LABEL }).click();
    await expect(page.getByRole("button", { name: CONFIRM_LABEL })).toBeVisible();
    await page.getByRole("button", { name: CONFIRM_LABEL }).click();

    await expect(page).toHaveURL(/\/portal\/appointments$/);
    await expect(page.getByText("Agendamento confirmado.")).toBeVisible();
    expect(created).toEqual([
      {
        procedure_id: IDS.procedure,
        professional_id: IDS.professional,
        starts_at: FIRST_SLOT_STARTS_AT,
      },
    ]);
  });
});
