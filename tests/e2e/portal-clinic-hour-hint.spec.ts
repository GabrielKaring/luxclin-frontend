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
 * O portal mostra sempre o relógio da clínica — o compromisso é presencial. O
 * que estas specs cobrem é a outra metade: dizer de quem é o relógio, e dizer
 * só quando isso muda alguma coisa.
 *
 * O critério é o VALOR na tela, não o nome do fuso: dois identificadores
 * diferentes que exibem o mesmo texto não têm ambiguidade a desfazer, e sem
 * fuso utilizável da clínica não há "horário da clínica" a alegar.
 *
 * O dispositivo destes testes está em `America/Sao_Paulo` (UTC-3) e a clínica
 * do stub em `America/Manaus` (UTC-4): uma hora de diferença, sem virada de
 * dia — é o recorte em que a hora diverge e a data não.
 */

const HINT = "(horário da clínica)";

const NOW = new Date(PORTAL_NOW);

const HOME_URL = "/portal";
const APPOINTMENTS_URL = "/portal/appointments";
const HISTORY_URL = "/portal/history";
const BOOKING_URL = "/portal/booking";

const LIST_ROUTE = "GET api/v1/portal/appointments";
const PROCEDURES_ROUTE = "GET api/v1/portal/procedures";
const AVAILABILITY_ROUTE = "GET api/v1/portal/availability";

const CANCEL_LABEL = "Cancelar agendamento";

/** 13:00 de terça na clínica; 14:00 no dispositivo. Mesmo dia nos dois. */
const AFTERNOON = "2026-08-25T17:00:00Z";
const AFTERNOON_AT_CLINIC = "ter., 25 de ago. às 13:00";
const AFTERNOON_ON_DEVICE = "ter., 25 de ago. às 14:00";

/** Atendimento realizado às 23:30 de 1º de julho na clínica; já 2 de julho no dispositivo. */
const PAST_ACROSS_MIDNIGHT = "2026-07-02T03:30:00Z";
const PAST_ACROSS_MIDNIGHT_AT_CLINIC = "01 de julho de 2026";

/** Atendimento realizado às 11:00 de 1º de julho na clínica; 12:00 do mesmo dia no dispositivo. */
const PAST_SAME_DAY = "2026-07-01T15:00:00Z";
const PAST_SAME_DAY_AT_CLINIC = "01 de julho de 2026";

/** Horário livre às 12:00Z: 08:00 na clínica, 09:00 no dispositivo. */
const SLOT = `${PORTAL_AVAILABILITY_DATE}T12:00:00Z`;
const SLOT_AT_CLINIC = "qui., 27 de ago. às 08:00";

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
async function openPortal(page: Page, context: BrowserContext, fault?: Fault): Promise<void> {
  await seedAuth(context, { role: "client", fault });
  await page.clock.setFixedTime(NOW);
}

/** Responde às duas consultas do aviso de repetição pelo `scope` que cada uma pede. */
function historyByScope(byScope: {
  upcoming?: StubbedAppointment[];
  past?: StubbedAppointment[];
}) {
  return async (route: Route) => {
    const scope = new URL(route.request().url()).searchParams.get("scope");
    await json(route, listPage(byScope[scope === "past" ? "past" : "upcoming"] ?? []));
  };
}

function bookingHandlers(overrides: Parameters<typeof mockProxy>[1] = {}) {
  return {
    [PROCEDURES_ROUTE]: { body: { data: PORTAL_PROCEDURES } },
    [AVAILABILITY_ROUTE]: async (route: Route) => {
      await json(route, {
        data: [{ starts_at: SLOT, professional: { id: IDS.professional, name: "Dra. E2E" } }],
      });
    },
    [LIST_ROUTE]: historyByScope({}),
    ...overrides,
  };
}

/** Chega ao passo de confirmação pelo primeiro procedimento do catálogo. */
async function goToConfirmStep(page: Page, slotTime: string): Promise<void> {
  await page
    .getByRole("main")
    .getByRole("button")
    .filter({ hasText: /R\$/ })
    .first()
    .click();
  await page.getByLabel("Data").fill(PORTAL_AVAILABILITY_DATE);
  await page.getByRole("button", { name: `${slotTime} com Dra. E2E` }).click();
  await expect(page.getByRole("button", { name: "Confirmar agendamento" })).toBeVisible();
}

function items(page: Page) {
  return page.getByRole("article");
}

function card(page: Page) {
  return page.getByRole("article").filter({ hasText: "Próximo agendamento" });
}

function confirmationDate(page: Page) {
  return page.getByRole("main").locator("dd").first();
}

function bookedNotice(page: Page) {
  return page.getByText(/Você já tem um agendamento de/);
}

function lastVisitNotice(page: Page) {
  return page.getByText(/Seu último atendimento de/);
}

function cancelPrompt(page: Page) {
  return page.getByRole("dialog").getByText(/será cancelado\./);
}

/** Texto como está no DOM, sem a normalização de espaços do `toHaveText`. */
async function rawText(page: Page, locator: ReturnType<Page["getByText"]>): Promise<string> {
  return (await locator.evaluate((node) => node.textContent)) ?? "";
}

async function openCancelDialog(page: Page, startsAt: string): Promise<void> {
  await mockProxy(page, {
    [LIST_ROUTE]: {
      body: listPage([
        appointment({ id: IDS.portalUpcoming, status: "confirmed", starts_at: startsAt }),
      ]),
    },
  });
  await page.goto(APPOINTMENTS_URL);
  await page.getByRole("button", { name: CANCEL_LABEL }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
}

// ---------------------------------------------------------------------------
// Hora divergente entre clínica e dispositivo: a tela diz de quem é o relógio
// ---------------------------------------------------------------------------

test.describe("horário que o dispositivo mostraria diferente", () => {
  test("o resumo da confirmação atribui o horário à clínica", async ({ page, context }) => {
    await openPortal(page, context);
    await mockProxy(page, bookingHandlers());
    await page.goto(BOOKING_URL);

    await goToConfirmStep(page, "08:00");

    await expect(confirmationDate(page)).toHaveText(`${SLOT_AT_CLINIC} ${HINT}`);
  });

  test("o aviso de agendamento já marcado atribui o horário à clínica", async ({
    page,
    context,
  }) => {
    await openPortal(page, context);
    await mockProxy(
      page,
      bookingHandlers({
        [LIST_ROUTE]: historyByScope({
          upcoming: [
            appointment({ id: IDS.portalUpcoming, status: "confirmed", starts_at: AFTERNOON }),
          ],
        }),
      }),
    );
    await page.goto(BOOKING_URL);

    await goToConfirmStep(page, "08:00");

    await expect(bookedNotice(page)).toHaveText(
      `Você já tem um agendamento de Limpeza de Pele em ${AFTERNOON_AT_CLINIC} ${HINT}.`,
    );
  });

  test("o card do próximo agendamento atribui o horário à clínica", async ({ page, context }) => {
    await openPortal(page, context);
    await mockProxy(page, {
      [LIST_ROUTE]: {
        body: listPage([
          appointment({ id: IDS.portalUpcoming, status: "confirmed", starts_at: AFTERNOON }),
        ]),
      },
    });
    await page.goto(HOME_URL);

    await expect(card(page)).toContainText(`${AFTERNOON_AT_CLINIC} ${HINT}`);
    await expect.soft(card(page)).not.toContainText(AFTERNOON_ON_DEVICE);
  });

  test("a lista de próximos agendamentos atribui o horário à clínica", async ({
    page,
    context,
  }) => {
    await openPortal(page, context);
    await mockProxy(page, {
      [LIST_ROUTE]: {
        body: listPage([
          appointment({ id: IDS.portalUpcoming, status: "confirmed", starts_at: AFTERNOON }),
        ]),
      },
    });
    await page.goto(APPOINTMENTS_URL);

    await expect(items(page)).toHaveCount(1);
    await expect(items(page).first()).toContainText(`${AFTERNOON_AT_CLINIC} ${HINT}`);
  });

  test("a aba de agendamentos anteriores atribui o horário à clínica", async ({
    page,
    context,
  }) => {
    await openPortal(page, context);
    await mockProxy(page, {
      [LIST_ROUTE]: async (route: Route) => {
        const scope = new URL(route.request().url()).searchParams.get("scope");
        await json(
          route,
          listPage(
            scope === "past"
              ? [appointment({ id: IDS.portalPast, status: "completed", starts_at: PAST_SAME_DAY })]
              : [],
          ),
        );
      },
    });
    await page.goto(APPOINTMENTS_URL);

    await page.getByRole("tab", { name: "Anteriores" }).click();

    await expect(items(page)).toHaveCount(1);
    // O que já passou também é lido como hora de porta de clínica.
    await expect(items(page).first()).toContainText(`01 de jul. às 11:00 ${HINT}`);
  });

  test("o diálogo de cancelamento atribui o horário à clínica", async ({ page, context }) => {
    await openPortal(page, context);
    await openCancelDialog(page, AFTERNOON);

    await expect(cancelPrompt(page)).toHaveText(
      `Limpeza de Pele de ${AFTERNOON_AT_CLINIC} ${HINT} será cancelado. Para remarcar, será preciso agendar de novo.`,
    );
  });
});

// ---------------------------------------------------------------------------
// Espaçamento da frase do cancelamento, com e sem o rótulo intercalado
// ---------------------------------------------------------------------------

test.describe("frase do cancelamento sem emenda visível", () => {
  test("com o rótulo, a frase não tem espaço dobrado nem palavra colada", async ({
    page,
    context,
  }) => {
    await openPortal(page, context);
    await openCancelDialog(page, AFTERNOON);

    const text = await rawText(page, cancelPrompt(page));

    expect(text).toBe(
      `Limpeza de Pele de ${AFTERNOON_AT_CLINIC} ${HINT} será cancelado. Para remarcar, será preciso agendar de novo.`,
    );
    expect(text).not.toMatch(/\s\s/);
  });

  test("sem o rótulo, a frase não tem espaço dobrado nem palavra colada", async ({
    page,
    context,
  }) => {
    await openPortal(page, context, "clinic-timezone-equivalent");
    await openCancelDialog(page, AFTERNOON);

    const text = await rawText(page, cancelPrompt(page));

    expect(text).toBe(
      `Limpeza de Pele de ${AFTERNOON_ON_DEVICE} será cancelado. Para remarcar, será preciso agendar de novo.`,
    );
    expect(text).not.toMatch(/\s\s/);
  });
});

// ---------------------------------------------------------------------------
// Nada a desambiguar: fuso equivalente por valor, ausente ou recusado
// ---------------------------------------------------------------------------

test.describe("portal sem divergência para anunciar", () => {
  test("fuso diferente do dispositivo que exibe o mesmo horário não é rotulado", async ({
    page,
    context,
  }) => {
    // `America/Fortaleza` não é `America/Sao_Paulo`, mas mostra a mesma hora:
    // rotular aqui seria comparar o nome do fuso em vez do que está na tela.
    await openPortal(page, context, "clinic-timezone-equivalent");
    await mockProxy(page, {
      [LIST_ROUTE]: {
        body: listPage([
          appointment({ id: IDS.portalUpcoming, status: "confirmed", starts_at: AFTERNOON }),
        ]),
      },
    });
    await page.goto(APPOINTMENTS_URL);

    await expect(items(page)).toHaveCount(1);
    await expect(items(page).first()).toContainText(AFTERNOON_ON_DEVICE);
    await expect(items(page).first()).not.toContainText(HINT);
  });

  test("fuso nulo da clínica não é rotulado", async ({ page, context }) => {
    await openPortal(page, context, "clinic-timezone-null");
    await mockProxy(page, {
      [LIST_ROUTE]: {
        body: listPage([
          appointment({ id: IDS.portalUpcoming, status: "confirmed", starts_at: AFTERNOON }),
        ]),
      },
    });
    await page.goto(APPOINTMENTS_URL);

    await expect(items(page)).toHaveCount(1);
    // Sem fuso da clínica a data cai no dispositivo: não há relógio da clínica a alegar.
    await expect(items(page).first()).toContainText(AFTERNOON_ON_DEVICE);
    await expect(items(page).first()).not.toContainText(HINT);
  });

  test("fuso que o navegador não conhece não é rotulado", async ({ page, context }) => {
    await openPortal(page, context, "clinic-timezone-unknown");
    await mockProxy(page, {
      [LIST_ROUTE]: {
        body: listPage([
          appointment({ id: IDS.portalUpcoming, status: "confirmed", starts_at: AFTERNOON }),
        ]),
      },
    });
    await page.goto(APPOINTMENTS_URL);

    await expect(items(page)).toHaveCount(1);
    await expect(items(page).first()).toContainText(AFTERNOON_ON_DEVICE);
    await expect(items(page).first()).not.toContainText(HINT);
  });
});

// ---------------------------------------------------------------------------
// Último atendimento: o aviso só mostra a data, então só a data decide
// ---------------------------------------------------------------------------

test.describe("aviso de último atendimento", () => {
  test("é rotulado quando o dispositivo mostraria outro dia", async ({ page, context }) => {
    await openPortal(page, context);
    await mockProxy(
      page,
      bookingHandlers({
        [LIST_ROUTE]: historyByScope({
          past: [
            appointment({
              id: IDS.portalPast,
              status: "completed",
              starts_at: PAST_ACROSS_MIDNIGHT,
            }),
          ],
        }),
      }),
    );
    await page.goto(BOOKING_URL);

    await goToConfirmStep(page, "08:00");

    await expect(lastVisitNotice(page)).toHaveText(
      `Seu último atendimento de Limpeza de Pele foi em ${PAST_ACROSS_MIDNIGHT_AT_CLINIC} ${HINT}.`,
    );
  });

  test("não é rotulado quando só a hora diverge, porque ele não mostra hora", async ({
    page,
    context,
  }) => {
    await openPortal(page, context);
    await mockProxy(
      page,
      bookingHandlers({
        [LIST_ROUTE]: historyByScope({
          past: [
            appointment({ id: IDS.portalPast, status: "completed", starts_at: PAST_SAME_DAY }),
          ],
        }),
      }),
    );
    await page.goto(BOOKING_URL);

    await goToConfirmStep(page, "08:00");

    await expect(lastVisitNotice(page)).toHaveText(
      `Seu último atendimento de Limpeza de Pele foi em ${PAST_SAME_DAY_AT_CLINIC}.`,
    );
  });
});

// ---------------------------------------------------------------------------
// Telas fora do escopo do rótulo
// ---------------------------------------------------------------------------

test.describe("telas que não recebem o rótulo", () => {
  test("a grade de horários oferece a hora crua, sem rótulo em cada botão", async ({
    page,
    context,
  }) => {
    await openPortal(page, context);
    await mockProxy(page, bookingHandlers());
    await page.goto(BOOKING_URL);

    await page
      .getByRole("main")
      .getByRole("button")
      .filter({ hasText: /R\$/ })
      .first()
      .click();
    await page.getByLabel("Data").fill(PORTAL_AVAILABILITY_DATE);

    const slot = page.getByRole("button", { name: "08:00 com Dra. E2E" });
    // Repetir o rótulo em cada botão da grade seria ruído; o passo inteiro é
    // da clínica, e quem confirma lê o resumo logo depois.
    await expect(slot).toHaveText("08:00");
    await expect(page.getByRole("main")).not.toContainText(HINT);
  });

  test("a linha do tempo do histórico não repete o rótulo em cada entrada", async ({
    page,
    context,
  }) => {
    await openPortal(page, context);
    await mockProxy(page, {
      [LIST_ROUTE]: {
        body: listPage([
          appointment({ id: IDS.portalPast, status: "completed", starts_at: PAST_SAME_DAY }),
        ]),
      },
    });
    await page.goto(HISTORY_URL);

    const entries = page.getByRole("main").getByRole("listitem");
    await expect(entries).toHaveCount(1);
    await expect(entries.first()).toContainText(`${PAST_SAME_DAY_AT_CLINIC} às 11:00`);
    await expect(page.getByRole("main")).not.toContainText(HINT);
  });
});

// ---------------------------------------------------------------------------
// Tela estreita: o rótulo alonga a linha da data e ela não pode ser cortada
// ---------------------------------------------------------------------------

/**
 * Duas larguras porque só uma delas tem dente. Em 360px a linha com rótulo
 * ocupa exatamente a caixa, sem folga nenhuma — serve de guarda de borda. Em
 * 320px ela não cabe de jeito nenhum, e é aí que se vê se a data pode quebrar
 * a linha ou se ela é aparada em reticências e o cliente perde o rótulo.
 */
const NARROW_WIDTHS = [360, 320] as const;

for (const width of NARROW_WIDTHS) {
  test.describe(`confirmação em tela de ${width}px`, () => {
    test.use({ viewport: { width, height: 780 } });

    test("a data com rótulo cabe inteira na caixa", async ({ page, context }) => {
      await openPortal(page, context);
      await mockProxy(page, bookingHandlers());
      await page.goto(BOOKING_URL);

      await goToConfirmStep(page, "08:00");

      const date = confirmationDate(page);
      await expect(date).toHaveText(`${SLOT_AT_CLINIC} ${HINT}`);

      // O texto continua no `textContent` mesmo aparado por CSS: o que denuncia
      // o corte é a caixa ter menos largura do que o conteúdo pede.
      const box = await date.evaluate((node) => ({
        scrollWidth: node.scrollWidth,
        clientWidth: node.clientWidth,
      }));

      expect(box.scrollWidth, "há texto da data fora da caixa").toBeLessThanOrEqual(
        box.clientWidth,
      );
    });
  });
}
