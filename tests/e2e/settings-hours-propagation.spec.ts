import { expect, test, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { atClinic, IDS } from "./stub/fixtures";


const AGENDA_PATH = "/api/proxy/api/v1/appointments";
const AVAILABILITY_PATH = "/api/proxy/api/v1/appointments/availability";

function appointment(startsAt: string, endsAt: string, patientName: string) {
  return {
    id: IDS.appointment,
    status: "confirmed",
    starts_at: startsAt,
    ends_at: endsAt,
    notes: null,
    client_id: IDS.client,
    professional_id: IDS.professional,
    procedure_id: IDS.procedure,
    room_id: IDS.room,
    equipment_id: null,
    client: { id: IDS.client, name: patientName },
    professional: { id: IDS.professional, name: "Dra. E2E" },
    procedure: { id: IDS.procedure, name: "Limpeza de Pele", duration_minutes: 60 },
    room: { id: IDS.room, name: "Sala 1" },
    created_at: "2026-08-01T12:00:00",
  };
}

const BEFORE_APPOINTMENT = appointment(
  atClinic("2026-08-03", "09:00"),
  atClinic("2026-08-03", "10:00"),
  "Paciente Da Manhã",
);
const AFTER_APPOINTMENT = appointment(
  atClinic("2026-08-03", "11:00"),
  atClinic("2026-08-03", "12:00"),
  "Paciente Da Tarde",
);

const BEFORE_SLOTS = [atClinic("2026-08-03", "10:00")];
const AFTER_SLOTS = [atClinic("2026-08-03", "15:00")];

function json(body: unknown) {
  return { status: 200, contentType: "application/json", body: JSON.stringify(body) };
}

/** Trigger de um ControlledSelect, pelo texto exato do placeholder. */
function selectTrigger(page: Page, placeholder: string) {
  return page
    .getByRole("dialog")
    .getByRole("combobox")
    .filter({ hasText: new RegExp(`^${placeholder}$`) });
}

/**
 * Abre o drawer de criação e escolhe o trio que define os horários livres
 * (procedimento + profissional + data), deixando aberta a lista de horários.
 */
async function openSlotList(page: Page) {
  await page.getByRole("button", { name: "Novo agendamento" }).click();
  await selectTrigger(page, "Selecione o procedimento").click();
  await page.getByRole("option", { name: "Limpeza de Pele (60min)" }).click();
  await page.getByLabel("Data *").fill("2026-08-03");
  await selectTrigger(page, "Selecione o profissional").click();
  await page.getByRole("option", { name: "Dra. E2E" }).click();
  await page.getByLabel("Horário *").click();
}

async function closeDrawer(page: Page) {
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Cancelar" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

test.describe("configurações — efeito da grade salva na agenda", () => {
  test("salvar a grade faz a agenda e os horários livres serem relidos ao voltar para a tela", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "owner" });

    // O backend passa a responder outra coisa a partir do momento em que o
    // teste vira esta chave — o que acontece ANTES do salvamento, de propósito.
    let changed = false;

    await page.route(
      (url) => url.pathname === AGENDA_PATH,
      async (route) => {
        if (route.request().method() !== "GET") return route.fallback();
        await route.fulfill(json({ data: [changed ? AFTER_APPOINTMENT : BEFORE_APPOINTMENT] }));
      },
    );
    await page.route(
      (url) => url.pathname === AVAILABILITY_PATH,
      async (route) => route.fulfill(json({ data: changed ? AFTER_SLOTS : BEFORE_SLOTS })),
    );

    await page.goto("/appointments");
    await page.getByRole("button", { name: "Dia", exact: true }).click();
    await expect(
      page.getByRole("button", { name: /09:00.*Paciente Da Manhã/ }),
    ).toBeVisible();

    await openSlotList(page);
    await expect(page.getByRole("option", { name: "10:00" })).toBeVisible();
    await closeDrawer(page);

    // Navegação interna: o cache do TanStack Query sobrevive à troca de tela.
    await page.getByRole("link", { name: "Configurações" }).click();
    await expect(page.getByLabel("Fechamento de Sábado")).toHaveValue("12:00");

    // Ida e volta SEM salvar, já com a resposta nova disponível no servidor: é o
    // controle que dá sentido ao resto. O cache ainda está fresco, então a tela
    // repete o que já tinha — se ela se atualizasse aqui, a asserção depois do
    // salvamento passaria mesmo sem invalidação nenhuma.
    changed = true;
    await page.getByRole("link", { name: "Agenda" }).click();
    await page.getByRole("button", { name: "Dia", exact: true }).click();
    await expect(page.getByRole("button", { name: /09:00.*Paciente Da Manhã/ })).toBeVisible();
    await page.waitForLoadState("networkidle");
    await expect.soft(page.getByRole("button", { name: /Paciente Da Tarde/ })).toHaveCount(0);

    await openSlotList(page);
    await expect.soft(page.getByRole("option", { name: "10:00" })).toBeVisible();
    await expect.soft(page.getByRole("option", { name: "15:00" })).toHaveCount(0);
    await closeDrawer(page);

    await page.getByRole("link", { name: "Configurações" }).click();
    await expect(page.getByLabel("Fechamento de Sábado")).toHaveValue("12:00");

    await page.getByLabel("Fechamento de Sábado").selectOption("16:00");
    await page.getByRole("button", { name: "Salvar", exact: true }).click();
    await expect(page.getByText("Dias de atendimento atualizados.")).toBeVisible();

    await page.getByRole("link", { name: "Agenda" }).click();
    await page.getByRole("button", { name: "Dia", exact: true }).click();

    // A agenda foi relida: o bloco exibido é o da resposta nova, não o que
    // estava em cache desde a primeira visita.
    await expect(page.getByRole("button", { name: /11:00.*Paciente Da Tarde/ })).toBeVisible();
    await expect
      .soft(page.getByRole("button", { name: /Paciente Da Manhã/ }))
      .toHaveCount(0);

    // Os horários livres do mesmo procedimento/profissional/data também: a
    // consulta anterior tem exatamente a mesma chave de cache.
    await openSlotList(page);
    await expect(page.getByRole("option", { name: "15:00" })).toBeVisible();
    await expect.soft(page.getByRole("option", { name: "10:00" })).toHaveCount(0);
  });
});
