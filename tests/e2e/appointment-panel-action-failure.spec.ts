import { expect, test, type Locator, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { apiError } from "./fixtures/proxy-mock";
import { CLINIC_TIMEZONE, IDS, appointmentWithStatus } from "./stub/fixtures";

const TZ = CLINIC_TIMEZONE;
const NOW = new Date("2026-08-03T12:00:00Z");
const STARTS_AT = "2026-08-03T14:00:00Z";
const ENDS_AT = "2026-08-03T15:00:00Z";
const PATIENT = "Paciente E2E";

function label(iso: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: TZ,
  }).format(new Date(iso));
}

const OPEN_APPOINTMENT = appointmentWithStatus(IDS.appointment, "confirmed", {
  starts_at: STARTS_AT,
  ends_at: ENDS_AT,
  client: { id: IDS.client, name: PATIENT },
});

/** Agenda do dia servida ao client, com troca de conteúdo após a ação dar certo. */
async function serveAgenda(page: Page): Promise<{ replace: (next: unknown[]) => void }> {
  let current: unknown[] = [OPEN_APPOINTMENT];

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

  return { replace: (next) => (current = next) };
}

type Attempt = { id: string; body: unknown };

/**
 * A primeira tentativa da ação é recusada pelo backend e a segunda aceita: é o
 * par que mostra se a recusa deixou o painel utilizável para tentar de novo.
 */
async function serveActionFailingOnce(
  page: Page,
  action: "cancel" | "check-in",
  refusal: { status: number; body: unknown },
  onSuccess: () => void,
): Promise<Attempt[]> {
  const attempts: Attempt[] = [];

  await page.route(
    new RegExp(`/api/proxy/api/v1/appointments/[^/]+/${action}$`),
    async (route) => {
      const request = route.request();
      if (request.method() !== "PATCH") return route.fallback();

      attempts.push({
        id: new URL(request.url()).pathname.split("/").at(-2) ?? "",
        body: request.postDataJSON(),
      });

      if (attempts.length === 1) {
        return route.fulfill({
          status: refusal.status,
          contentType: "application/json",
          body: JSON.stringify(refusal.body),
        });
      }

      onSuccess();
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: OPEN_APPOINTMENT }),
      });
    },
  );

  return attempts;
}

const agendaBlock = (page: Page): Locator =>
  page.getByRole("button", { name: new RegExp(`^${label(STARTS_AT)} ${PATIENT}`) });

const panel = (page: Page): Locator =>
  page.getByRole("dialog").filter({ has: page.getByRole("heading", { name: PATIENT }) });

const action = (page: Page, name: string): Locator =>
  panel(page).getByRole("button", { name, exact: true });

async function openPanel(page: Page): Promise<void> {
  await page.goto("/appointments");
  await agendaBlock(page).click();
  await expect(panel(page)).toBeVisible();
}

test.beforeEach(async ({ page, context }) => {
  await seedAuth(context, { role: "receptionist" });
  await page.clock.setFixedTime(NOW);
});

test.describe("ações do painel de detalhes recusadas pelo backend", () => {
  test("o cancelamento recusado mantém o painel aberto com o motivo digitado, e a nova tentativa fecha", async ({
    page,
  }) => {
    const agenda = await serveAgenda(page);
    const attempts = await serveActionFailingOnce(
      page,
      "cancel",
      {
        status: 422,
        body: apiError("VALIDATION_ERROR", "Os dados fornecidos são inválidos.", {
          status: ["Este agendamento já foi cancelado."],
        }),
      },
      () => agenda.replace([{ ...OPEN_APPOINTMENT, status: "cancelled" }]),
    );

    await openPanel(page);
    await action(page, "Cancelar agendamento").click();

    const reason = panel(page).getByLabel("Motivo do cancelamento *");
    await expect(reason).toBeVisible();
    // Motivo é obrigatório: sem ele não há o que enviar.
    await expect.soft(action(page, "Confirmar cancelamento")).toBeDisabled();

    await reason.fill("Paciente pediu para remarcar");
    await action(page, "Confirmar cancelamento").click();

    await expect(page.getByText("Este agendamento já foi cancelado.")).toBeVisible();
    expect
      .soft(attempts, "o motivo digitado precisa ir no corpo do PATCH")
      .toEqual([{ id: IDS.appointment, body: { reason: "Paciente pediu para remarcar" } }]);
    await expect.soft(page.getByText("Agendamento cancelado.")).toBeHidden();
    // A recusa não pode custar o que já foi digitado nem tirar o painel da tela.
    await expect(panel(page)).toBeVisible();
    await expect.soft(reason).toHaveValue("Paciente pediu para remarcar");
    await expect.soft(panel(page).getByText("Confirmado", { exact: true })).toBeVisible();

    await action(page, "Confirmar cancelamento").click();

    await expect(page.getByText("Agendamento cancelado.")).toBeVisible();
    expect.soft(attempts).toHaveLength(2);
    await expect(panel(page)).toBeHidden();
  });

  test("o início de atendimento recusado mantém o painel aberto, e a nova tentativa fecha", async ({
    page,
  }) => {
    const agenda = await serveAgenda(page);
    const attempts = await serveActionFailingOnce(
      page,
      "check-in",
      {
        status: 422,
        body: apiError("VALIDATION_ERROR", "Os dados fornecidos são inválidos.", {
          status: ["Só é possível iniciar o atendimento no horário agendado."],
        }),
      },
      () => agenda.replace([{ ...OPEN_APPOINTMENT, status: "in_progress" }]),
    );

    await openPanel(page);
    await action(page, "Iniciar atendimento").click();

    await expect(
      page.getByText("Só é possível iniciar o atendimento no horário agendado."),
    ).toBeVisible();
    expect.soft(attempts.map((a) => a.id)).toEqual([IDS.appointment]);
    await expect.soft(page.getByText("Atendimento iniciado.")).toBeHidden();
    await expect(panel(page)).toBeVisible();
    await expect.soft(action(page, "Iniciar atendimento")).toBeEnabled();

    await action(page, "Iniciar atendimento").click();

    await expect(page.getByText("Atendimento iniciado.")).toBeVisible();
    expect.soft(attempts).toHaveLength(2);
    await expect(panel(page)).toBeHidden();
  });
});
