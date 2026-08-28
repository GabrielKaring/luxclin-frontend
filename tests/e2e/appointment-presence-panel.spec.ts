import { expect, test, type Locator, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { IDS, PROFESSIONALS, appointmentWithStatus } from "./stub/fixtures";

const TZ = "America/Sao_Paulo";
const NOW = new Date("2026-08-03T12:00:00Z");

function fromNow(minutes: number): string {
  return new Date(NOW.getTime() + minutes * 60_000).toISOString();
}

function label(iso: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: TZ,
  }).format(new Date(iso));
}

type Planned = {
  id: string;
  status: string;
  start: number;
  end?: number;
  patient: string;
};

function entry(plan: Planned): Record<string, unknown> {
  return appointmentWithStatus(plan.id, plan.status, {
    starts_at: fromNow(plan.start),
    ends_at: plan.end === undefined ? null : fromNow(plan.end),
    client: { id: IDS.client, name: plan.patient },
  });
}

async function serveAgenda(page: Page, plans: Planned[]) {
  let current = plans.map(entry);

  await page.route(
    (url) => url.pathname === "/api/proxy/api/v1/professionals",
    (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: PROFESSIONALS }),
      }),
  );

  await page.route(
    (url) => url.pathname === "/api/proxy/api/v1/appointments",
    async (route) => {
      if (route.request().method() !== "GET") return route.fallback();
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: current }),
      });
    },
  );

  return {
    replace: (next: Planned[]) => {
      current = next.map(entry);
    },
  };
}

/**
 * Observa os PATCH de uma ação sem substituir a resposta: o desfecho continua
 * vindo do stub, escolhido pelo id do agendamento.
 */
async function trackAction(
  page: Page,
  action: "confirm" | "no-show",
  onRequest?: (id: string) => void,
): Promise<string[]> {
  const ids: string[] = [];

  await page.route(
    new RegExp(`/api/proxy/api/v1/appointments/[^/]+/${action}$`),
    async (route) => {
      const id = new URL(route.request().url()).pathname.split("/").at(-2) ?? "";
      ids.push(id);
      onRequest?.(id);
      await route.continue();
    },
  );

  return ids;
}

const block = (page: Page, plan: Planned): Locator =>
  page.getByRole("button", {
    name: new RegExp(`^${label(fromNow(plan.start))} ${plan.patient}`),
  });

/** Painel de detalhes do agendamento de um paciente (o título é o nome dele). */
const panel = (page: Page, patient: string): Locator =>
  page.getByRole("dialog").filter({ has: page.getByRole("heading", { name: patient }) });

const noShowDialog = (page: Page): Locator =>
  page.getByRole("dialog").filter({ has: page.getByRole("heading", { name: "Marcar falta" }) });

const action = (page: Page, patient: string, name: string): Locator =>
  panel(page, patient).getByRole("button", { name, exact: true });

async function openPanel(page: Page, plan: Planned): Promise<void> {
  await block(page, plan).click();
  await expect(panel(page, plan.patient)).toBeVisible();
}

async function closePanel(page: Page, patient: string): Promise<void> {
  await page.keyboard.press("Escape");
  await expect(panel(page, patient)).toBeHidden();
}

const UPCOMING: Planned = {
  id: IDS.appointmentUpcoming,
  status: "pending",
  start: 60,
  end: 120,
  patient: "Pendente Por Vir",
};

test.describe("confirmação de presença pelo painel de detalhes", () => {
  test.beforeEach(async ({ page, context }) => {
    await seedAuth(context, { role: "receptionist" });
    await page.clock.setFixedTime(NOW);
  });

  test("a recepção confirma sem diálogo e o painel segue aberto já com o status novo", async ({
    page,
  }) => {
    const agenda = await serveAgenda(page, [UPCOMING]);
    // Confirmado no backend, a agenda do dia passa a devolvê-lo confirmado.
    const confirmed = await trackAction(page, "confirm", () =>
      agenda.replace([{ ...UPCOMING, status: "confirmed" }]),
    );

    await page.goto("/appointments");
    await openPanel(page, UPCOMING);
    await expect(panel(page, UPCOMING.patient).getByText("Agendado", { exact: true })).toBeVisible();

    await action(page, UPCOMING.patient, "Confirmar presença").click();

    await expect(page.getByText("Presença confirmada.")).toBeVisible();
    expect.soft(confirmed).toEqual([IDS.appointmentUpcoming]);
    // Nenhum diálogo de confirmação intermediário: só o próprio painel na tela.
    await expect.soft(page.getByRole("dialog")).toHaveCount(1);
    await expect(panel(page, UPCOMING.patient)).toBeVisible();
    await expect(
      panel(page, UPCOMING.patient).getByText("Confirmado", { exact: true }),
    ).toBeVisible();
    await expect.soft(action(page, UPCOMING.patient, "Confirmar presença")).toBeHidden();
    await expect.soft(action(page, UPCOMING.patient, "Iniciar atendimento")).toBeVisible();
  });

  test("o painel só oferece confirmar no pendente por vir e falta no aberto já vencido", async ({
    page,
  }) => {
    const cases: (Planned & { confirm: boolean; noShow: boolean })[] = [
      {
        id: "66666666-6666-4666-8666-0000000000b1",
        status: "pending",
        start: 60,
        end: 120,
        patient: "Pendente Por Vir",
        confirm: true,
        noShow: false,
      },
      {
        id: "66666666-6666-4666-8666-0000000000b2",
        status: "pending",
        start: -30,
        end: 30,
        patient: "Pendente Vencido",
        confirm: false,
        noShow: true,
      },
      {
        id: "66666666-6666-4666-8666-0000000000b3",
        status: "confirmed",
        start: 180,
        end: 240,
        patient: "Confirmado Por Vir",
        confirm: false,
        noShow: false,
      },
      {
        id: "66666666-6666-4666-8666-0000000000b4",
        status: "cancelled",
        start: 300,
        end: 360,
        patient: "Cancelado Antes",
        confirm: false,
        noShow: false,
      },
      {
        id: "66666666-6666-4666-8666-0000000000b5",
        status: "no_show",
        start: 360,
        end: 420,
        patient: "Ja Faltou",
        confirm: false,
        noShow: false,
      },
      {
        id: "66666666-6666-4666-8666-0000000000b6",
        status: "in_progress",
        start: 420,
        end: 480,
        patient: "Em Atendimento",
        confirm: false,
        noShow: false,
      },
    ];

    await serveAgenda(page, cases);
    await page.goto("/appointments");

    for (const item of cases) {
      await openPanel(page, item);

      await expect
        .soft(
          action(page, item.patient, "Confirmar presença"),
          `confirmar presença em ${item.patient}`,
        )
        [item.confirm ? "toBeVisible" : "toBeHidden"]();
      await expect
        .soft(action(page, item.patient, "Marcar falta"), `marcar falta em ${item.patient}`)
        [item.noShow ? "toBeVisible" : "toBeHidden"]();

      await closePanel(page, item.patient);
    }
  });
});

test.describe("marcação de falta pelo painel de detalhes", () => {
  const LATE: Planned = {
    id: IDS.appointmentPending,
    status: "pending",
    start: -30,
    end: 30,
    patient: "Paciente Atrasado",
  };

  test.beforeEach(async ({ page, context }) => {
    await seedAuth(context, { role: "receptionist" });
    await page.clock.setFixedTime(NOW);
  });

  test("o diálogo identifica o atendimento, voltar não registra nada e confirmar fecha o painel", async ({
    page,
  }) => {
    await serveAgenda(page, [LATE]);
    const marked = await trackAction(page, "no-show");

    await page.goto("/appointments");
    await openPanel(page, LATE);
    await action(page, LATE.patient, "Marcar falta").click();

    const dialog = noShowDialog(page);
    await expect(dialog).toBeVisible();
    await expect
      .soft(
        dialog.getByText(
          `${LATE.patient} — 03/08/2026, ${label(fromNow(LATE.start))} – ${label(fromNow(LATE.end!))}.`,
        ),
      )
      .toBeVisible();
    await expect.soft(dialog.getByText("O registro de falta não pode ser desfeito.")).toBeVisible();

    await dialog.getByRole("button", { name: "Voltar" }).click();

    await expect(dialog).toBeHidden();
    expect.soft(marked, "voltar não pode chamar a API").toEqual([]);
    await expect(panel(page, LATE.patient)).toBeVisible();

    await action(page, LATE.patient, "Marcar falta").click();
    await noShowDialog(page).getByRole("button", { name: "Marcar falta" }).click();

    await expect(page.getByText("Falta registrada.")).toBeVisible();
    expect.soft(marked).toEqual([IDS.appointmentPending]);
    await expect(noShowDialog(page)).toBeHidden();
    await expect(panel(page, LATE.patient)).toBeHidden();
  });

  test("a recusa do backend aparece no toast e mantém o diálogo e o painel na tela", async ({
    page,
  }) => {
    // Id que o stub conhece como cancelado: a grade está desatualizada e a falta
    // é recusada por estado.
    const stale: Planned = { ...LATE, id: IDS.appointmentCancelled };
    await serveAgenda(page, [stale]);
    const marked = await trackAction(page, "no-show");

    await page.goto("/appointments");
    await openPanel(page, stale);
    await action(page, stale.patient, "Marcar falta").click();
    await noShowDialog(page).getByRole("button", { name: "Marcar falta" }).click();

    await expect(
      page.getByText(
        "Apenas agendamentos pendentes ou confirmados podem ser marcados como falta.",
      ),
    ).toBeVisible();
    expect.soft(marked).toEqual([IDS.appointmentCancelled]);
    await expect.soft(page.getByText("Falta registrada.")).toBeHidden();
    await expect(noShowDialog(page)).toBeVisible();

    await noShowDialog(page).getByRole("button", { name: "Voltar" }).click();
    await expect(panel(page, stale.patient)).toBeVisible();
  });

  test("o atendimento encerrado ainda aceita falta e por isso não é somente leitura", async ({
    page,
  }) => {
    const ended: Planned = {
      id: IDS.appointmentPending,
      status: "confirmed",
      start: -60,
      end: -30,
      patient: "Nao Compareceu",
    };
    const finished: Planned = {
      id: IDS.appointment,
      status: "completed",
      start: -55,
      end: -25,
      patient: "Atendido Cedo",
    };

    await serveAgenda(page, [ended, finished]);
    await page.goto("/appointments");

    await openPanel(page, ended);
    await expect(action(page, ended.patient, "Marcar falta")).toBeVisible();
    await expect.soft(action(page, ended.patient, "Fechar")).toBeVisible();
    await expect.soft(action(page, ended.patient, "Iniciar atendimento")).toBeHidden();
    await expect.soft(action(page, ended.patient, "Cancelar agendamento")).toBeHidden();
    await expect.soft(action(page, ended.patient, "Editar")).toBeHidden();
    await expect
      .soft(panel(page, ended.patient).getByText("Somente leitura"))
      .toBeHidden();
    await closePanel(page, ended.patient);

    // Encerrado sem nenhuma ação possível: aí sim o painel se declara somente leitura.
    await openPanel(page, finished);
    await expect(panel(page, finished.patient).getByText("Somente leitura")).toBeVisible();
    await expect.soft(action(page, finished.patient, "Marcar falta")).toBeHidden();
    await expect.soft(action(page, finished.patient, "Fechar")).toBeVisible();
  });
});

test.describe("painel de detalhes para perfil sem gestão de agendamento", () => {
  test("o profissional não recebe nenhuma ação de gestão, só prontuário e fechar", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "professional" });
    await page.clock.setFixedTime(NOW);

    const late: Planned = {
      id: "66666666-6666-4666-8666-0000000000c1",
      status: "pending",
      start: -30,
      end: 30,
      patient: "Atrasado Do Profissional",
    };
    const upcoming: Planned = {
      id: "66666666-6666-4666-8666-0000000000c2",
      status: "pending",
      start: 60,
      end: 120,
      patient: "Por Vir Do Profissional",
    };
    const missed: Planned = {
      id: "66666666-6666-4666-8666-0000000000c3",
      status: "no_show",
      start: -20,
      end: 40,
      patient: "Faltou Do Profissional",
    };
    const finished: Planned = {
      id: IDS.appointment,
      status: "completed",
      start: -60,
      end: -45,
      patient: "Atendido Do Profissional",
    };

    await serveAgenda(page, [late, upcoming, finished, missed]);
    await page.goto("/appointments");

    await openPanel(page, late);
    for (const name of [
      "Iniciar atendimento",
      "Cancelar agendamento",
      "Editar",
      "Confirmar presença",
      "Marcar falta",
    ]) {
      await expect.soft(action(page, late.patient, name), `${name} em atendimento vencido`).toBeHidden();
    }
    await expect(action(page, late.patient, "Fechar")).toBeVisible();
    await closePanel(page, late.patient);

    await openPanel(page, upcoming);
    await expect.soft(action(page, upcoming.patient, "Confirmar presença")).toBeHidden();
    await expect.soft(action(page, upcoming.patient, "Editar")).toBeHidden();
    await expect(action(page, upcoming.patient, "Fechar")).toBeVisible();
    await closePanel(page, upcoming.patient);

    // Reagendar cria um agendamento novo: é gestão de agenda, não leitura.
    await openPanel(page, missed);
    await expect.soft(action(page, missed.patient, "Reagendar paciente")).toBeHidden();
    await expect(action(page, missed.patient, "Fechar")).toBeVisible();
    await closePanel(page, missed.patient);

    // A leitura do prontuário não depende da gestão da agenda.
    await openPanel(page, finished);
    await expect(
      panel(page, finished.patient).getByRole("link", { name: "Prontuário" }),
    ).toBeVisible();
    await expect.soft(action(page, finished.patient, "Marcar falta")).toBeHidden();
  });
});
