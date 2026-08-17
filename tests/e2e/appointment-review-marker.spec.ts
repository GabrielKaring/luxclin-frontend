import { expect, test, type Locator, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { IDS } from "./stub/fixtures";

// O backend devolve para `pending` o agendamento que voltou para revisão, e a UI
// mapeia `pending` para "Agendado". Então os dois agendamentos deste dia têm o
// MESMO status: só a marca de revisão os separa.
const DAY = "2026-08-03";

const IN_REVIEW = {
  id: "55555555-5555-4555-8555-5555555555a1",
  status: "pending",
  starts_at: `${DAY}T09:00:00`,
  ends_at: `${DAY}T10:00:00`,
  notes: null,
  review_reason: "Documentação incompleta",
  client_id: IDS.client,
  professional_id: IDS.professional,
  procedure_id: IDS.procedure,
  room_id: IDS.room,
  equipment_id: null,
  client: { id: IDS.client, name: "Ana Revisada" },
  professional: { id: IDS.professional, name: "Dra. E2E" },
  procedure: { id: IDS.procedure, name: "Limpeza de Pele", duration_minutes: 60 },
  room: { id: IDS.room, name: "Sala 1" },
  created_at: `${DAY}T08:00:00`,
};

const AWAITING = {
  ...IN_REVIEW,
  id: "55555555-5555-4555-8555-5555555555a2",
  review_reason: null,
  starts_at: `${DAY}T10:00:00`,
  ends_at: `${DAY}T11:00:00`,
  client: { id: IDS.client, name: "Bruno Aguardando" },
};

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

// A superfície exibida (grade no desktop, lista no mobile) é a única no
// accessibility tree, e o nome acessível de cada agendamento começa no horário —
// o que descarta o botão de confirmar presença, que também cita o paciente.
const atTime = (page: Page, time: string) =>
  page.getByRole("button", { name: new RegExp(`^${time}`) });

// Assinatura visual do marcador de revisão: o token do badge de alerta. Serve
// para provar a ausência — inclusive de um espaço reservado sem rótulo.
const markerIn = (appointment: Locator) => appointment.locator("[class*='bg-warning-bg']");

test.describe("marcador de revisão na agenda", () => {
  test.beforeEach(async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await page.clock.setFixedTime(new Date(`${DAY}T12:00:00Z`));
  });

  test("na grade, o agendamento em revisão se distingue do que só aguarda confirmação", async ({
    page,
  }) => {
    await stubAgenda(page, [IN_REVIEW, AWAITING]);
    await page.goto("/appointments");

    const inReview = atTime(page, "09:00");
    const awaiting = atTime(page, "10:00");

    await expect(inReview).toBeVisible();
    await expect(awaiting).toBeVisible();

    // A célula estreita esconde o rótulo, mas ele continua sendo o nome acessível.
    await expect.soft(inReview).toHaveAccessibleName(/Em revisão/);
    await expect.soft(inReview).toHaveAccessibleName(/Ana Revisada/);
    await expect.soft(markerIn(inReview)).toBeVisible();

    // Sem revisão não há indicador nem espaço reservado ao lado do horário.
    await expect.soft(awaiting).toHaveAccessibleName(/Bruno Aguardando/);
    await expect.soft(awaiting).not.toHaveAccessibleName(/Em revisão/);
    await expect.soft(markerIn(awaiting)).toHaveCount(0);

    // A legenda da agenda explica a marca.
    const legend = page.getByText("Legenda:").locator("..");
    await expect.soft(legend.getByText("Em revisão")).toBeVisible();
  });

  test("na lista mobile, o rótulo de revisão aparece ao lado do mesmo status dos dois", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 639, height: 900 });
    await stubAgenda(page, [IN_REVIEW, AWAITING]);
    await page.goto("/appointments");

    const inReview = atTime(page, "09:00");
    const awaiting = atTime(page, "10:00");

    // Os dois chegam como `pending` e aparecem como "Agendado": o status não
    // distingue nada aqui.
    await expect.soft(inReview.getByText("Agendado")).toBeVisible();
    await expect.soft(awaiting.getByText("Agendado")).toBeVisible();

    // Na lista o rótulo é legível, não apenas acessível.
    const label = inReview.getByText("Em revisão");
    await expect.soft(label).toBeVisible();
    await expect.soft(label).not.toHaveClass(/sr-only/);

    await expect.soft(markerIn(awaiting)).toHaveCount(0);
    await expect.soft(awaiting).not.toHaveAccessibleName(/Em revisão/);
  });

  test("agendamento sem a chave de revisão no payload renderiza a grade sem marca", async ({
    page,
  }) => {
    const withoutKey: Record<string, unknown> = { ...IN_REVIEW };
    delete withoutKey.review_reason;
    await stubAgenda(page, [withoutKey]);
    await page.goto("/appointments");

    const appointment = atTime(page, "09:00");

    await expect(appointment).toBeVisible();
    await expect.soft(appointment).toHaveAccessibleName(/Ana Revisada/);
    await expect.soft(appointment).not.toHaveAccessibleName(/Em revisão/);
    await expect.soft(markerIn(appointment)).toHaveCount(0);
  });
});
