import { expect, test, type Locator, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { atClinic, IDS } from "./stub/fixtures";

// O backend devolve para `pending` o agendamento que voltou para revisão, e a UI
// mapeia `pending` para "Agendado". Então os dois agendamentos deste dia têm o
// MESMO status: só a marca de revisão os separa.
const DAY = "2026-08-03";

const IN_REVIEW = {
  id: "55555555-5555-4555-8555-5555555555a1",
  status: "pending",
  starts_at: atClinic(DAY, "09:00"),
  ends_at: atClinic(DAY, "10:00"),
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
  starts_at: atClinic(DAY, "10:00"),
  ends_at: atClinic(DAY, "11:00"),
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

// "Em revisão" também aparece na legenda e nos cards, que continuam no DOM sob o
// overlay do Sheet — daí o escopo pelo drawer.
const drawer = (page: Page, patient: string) =>
  page.getByRole("dialog").filter({ has: page.getByRole("heading", { name: patient, exact: true }) });

const detailValue = (scope: Locator, label: string) =>
  scope
    .locator("dt")
    .filter({ hasText: new RegExp(`^${label}$`) })
    .locator("xpath=following-sibling::dd[1]");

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
    const legend = page.getByRole("group", { name: "Legenda dos status da agenda" });
    await expect.soft(legend.getByText("Em revisão")).toBeVisible();

    for (const status of [
      "Agendado",
      "Confirmado",
      "Em andamento",
      "Concluído",
      "Cancelado",
      "Falta",
    ]) {
      await expect.soft(legend.getByText(status, { exact: true })).toBeVisible();
    }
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

// A frase é redigida pela clínica e chega pronta da API: o teste usa uma
// sentença longa justamente para provar que o front não a reescreve nem a corta.
const LONG_REASON =
  "A clínica encurtou o atendimento nas quartas e este horário ficou de fora. Combine um novo horário com o cliente.";

test.describe("motivo da revisão no detalhe do agendamento", () => {
  test.beforeEach(async ({ page, context }) => {
    await seedAuth(context, { role: "admin" });
    await page.clock.setFixedTime(new Date(`${DAY}T12:00:00Z`));
  });

  test("o detalhe mostra a frase do motivo na íntegra, sem ação de resolver nem dispensar", async ({
    page,
  }) => {
    await stubAgenda(page, [{ ...IN_REVIEW, review_reason: LONG_REASON }]);
    await page.goto("/appointments");

    await atTime(page, "09:00").click();

    const details = drawer(page, "Ana Revisada");
    await expect(details).toBeVisible();

    const banner = markerIn(details);
    await expect(banner).toBeVisible();
    await expect.soft(banner).toContainText("Motivo da revisão");

    // A frase da API, palavra por palavra: nada de resumo, reordenação ou "...".
    const message = details.getByText(LONG_REASON, { exact: true });
    await expect.soft(message).toBeVisible();

    // Texto completo no DOM ainda pode estar cortado por line-clamp/truncate.
    const clipped = await message.evaluate(
      (el) => el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1,
    );
    expect.soft(clipped, "a frase do motivo está visualmente cortada").toBe(false);

    // O banner só informa: resolver a revisão não é feito daqui.
    await expect.soft(banner.getByRole("button")).toHaveCount(0);

    // A extração da linha de detalhe não mexeu nos quatro campos do drawer.
    await expect.soft(detailValue(details, "Horário")).toHaveText("09:00 – 10:00");
    await expect.soft(detailValue(details, "Procedimento")).toHaveText("Limpeza de Pele");
    await expect.soft(detailValue(details, "Profissional")).toHaveText("Dra. E2E");
    await expect.soft(detailValue(details, "Sala")).toHaveText("Sala 1");
  });

  test("agendamento sem motivo abre o detalhe sem banner e sem espaço reservado", async ({
    page,
  }) => {
    await stubAgenda(page, [{ ...AWAITING, ends_at: null, procedure: null, room: null }]);
    await page.goto("/appointments");

    await atTime(page, "10:00").click();

    const details = drawer(page, "Bruno Aguardando");
    await expect(details).toBeVisible();

    await expect.soft(markerIn(details)).toHaveCount(0);
    await expect.soft(details.getByText("Em revisão")).toHaveCount(0);
    await expect.soft(details.getByText(/revisão/i)).toHaveCount(0);

    // O detalhe segue completo, com "—" onde a API não expandiu o relacionamento.
    await expect.soft(details.getByText("Agendado")).toBeVisible();
    await expect.soft(detailValue(details, "Horário")).toHaveText("10:00");
    await expect.soft(detailValue(details, "Procedimento")).toHaveText("—");
    await expect.soft(detailValue(details, "Profissional")).toHaveText("Dra. E2E");
    await expect.soft(detailValue(details, "Sala")).toHaveText("—");
  });
});
