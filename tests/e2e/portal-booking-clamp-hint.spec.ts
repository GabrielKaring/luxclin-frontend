import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { PORTAL_AVAILABILITY } from "./stub/fixtures";

/**
 * Duas correções de fuso convivem no mesmo passo de agendamento: a data vencida
 * do seletor volta para o hoje da clínica, e o resumo diz de quem é o relógio.
 * Elas operam sobre valores diferentes — o dia `YYYY-MM-DD` do campo e o
 * instante do horário escolhido — e o que estas specs guardam é que continuam
 * sem se cruzar: o dia corrigido no campo não vaza para o texto rotulado, e o
 * rótulo sai igual tenha a correção disparado ou não.
 */

const BOOKING_URL = "/portal/booking";

/** Dispositivo dez horas atrás da clínica (`America/Manaus`, UTC-4). */
const DEVICE_BEHIND = "Pacific/Honolulu";

const BEFORE_CLINIC_MIDNIGHT = "2026-08-20T03:30:00Z";
const AFTER_CLINIC_MIDNIGHT = "2026-08-20T04:30:00Z";

const EXPIRED_DAY = "2026-08-19";
const NEW_CLINIC_DAY = "2026-08-20";

const BACK_LABEL = "Voltar";
const CONFIRM_LABEL = "Confirmar agendamento";
const FIRST_SLOT_LABEL = "08:00 com Dra. E2E";

/**
 * O horário oferecido é 2026-08-27T09:00-03:00: 08:00 na clínica e 02:00 no
 * dispositivo. Diverge na hora, não no dia — e o dia é justamente o que o
 * seletor corrigiu para outro valor.
 */
const SLOT_AT_CLINIC_LABELED = "qui., 27 de ago. às 08:00 (horário da clínica)";

/** Como o dia corrigido do campo apareceria se vazasse para o resumo. */
const CORRECTED_DAY_AS_TEXT = "20 de ago";

test.use({ timezoneId: DEVICE_BEHIND });

async function openBooking(page: Page, context: BrowserContext): Promise<void> {
  await seedAuth(context, { role: "client" });
  await page.clock.setFixedTime(new Date(BEFORE_CLINIC_MIDNIGHT));
  await page.route("**/api/proxy/api/v1/portal/availability*", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ data: PORTAL_AVAILABILITY }),
    }),
  );
}

function dateField(page: Page) {
  return page.getByLabel("Data");
}

function confirmationDate(page: Page) {
  return page.getByRole("main").locator("dd").first();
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

async function goToConfirmStep(page: Page): Promise<void> {
  await page.getByRole("button", { name: FIRST_SLOT_LABEL }).click();
  await expect(page.getByRole("button", { name: CONFIRM_LABEL })).toBeVisible();
}

// ---------------------------------------------------------------------------
// O dia corrigido no campo não entra no texto que o rótulo qualifica
// ---------------------------------------------------------------------------

test.describe("resumo da confirmação depois da data vencida ser corrigida", () => {
  test("o rótulo qualifica o dia do horário escolhido, não o dia corrigido no campo", async ({
    page,
    context,
  }) => {
    await openBooking(page, context);
    await openSlotStep(page);
    await expect(dateField(page)).toHaveValue(EXPIRED_DAY);

    await crossClinicMidnight(page);
    await expect(dateField(page), "a correção da data vencida não chegou a disparar").toHaveValue(
      NEW_CLINIC_DAY,
    );

    await goToConfirmStep(page);

    await expect(confirmationDate(page)).toHaveText(SLOT_AT_CLINIC_LABELED);
    await expect(page.getByRole("main")).not.toContainText(CORRECTED_DAY_AS_TEXT);
  });
});

// ---------------------------------------------------------------------------
// O rótulo é o mesmo com e sem a correção — ela não é entrada dele
// ---------------------------------------------------------------------------

test.describe("rótulo do horário da clínica em relação à correção da data", () => {
  test("sai igual quando a correção da data vencida disparou", async ({ page, context }) => {
    await openBooking(page, context);
    await openSlotStep(page);

    await crossClinicMidnight(page);
    await expect(dateField(page), "a correção da data vencida não chegou a disparar").toHaveValue(
      NEW_CLINIC_DAY,
    );
    await goToConfirmStep(page);

    await expect(confirmationDate(page)).toHaveText(SLOT_AT_CLINIC_LABELED);
  });

  test("sai igual quando nenhuma correção de data ocorreu", async ({ page, context }) => {
    await openBooking(page, context);
    await openSlotStep(page);
    await expect(dateField(page), "a data do seletor foi mexida sem virada de dia").toHaveValue(
      EXPIRED_DAY,
    );

    await goToConfirmStep(page);

    await expect(confirmationDate(page)).toHaveText(SLOT_AT_CLINIC_LABELED);
  });
});
