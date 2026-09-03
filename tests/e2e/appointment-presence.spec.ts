import { expect, test, type Locator, type Page } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { CLINIC_TIMEZONE, IDS, appointmentWithStatus } from "./stub/fixtures";

const TZ = CLINIC_TIMEZONE;
const NOW = new Date("2026-08-03T13:00:00Z");
const TODAY = "2026-08-03";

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
  offset: number;
  patient: string;
};

function entry({ id, status, offset, patient }: Planned): Record<string, unknown> {
  return appointmentWithStatus(id, status, {
    starts_at: fromNow(offset),
    ends_at: null,
    client: { id: IDS.client, name: patient },
  });
}

type Agenda = { replace: (entries: Record<string, unknown>[]) => void };

async function serveAgenda(
  page: Page,
  entries: Record<string, unknown>[],
): Promise<Agenda> {
  let current = entries;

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
    replace: (next) => {
      current = next;
    },
  };
}

type ConfirmOptions = {
  /** Segura a resposta até resolver, para observar a mutation em voo. */
  gate?: Promise<void>;
  onRequest?: (id: string) => void;
};

// Observa os PATCH de confirmação sem substituir a resposta: o desfecho continua
// vindo do stub, escolhido pelo id do agendamento.
async function trackConfirm(page: Page, opts: ConfirmOptions = {}): Promise<string[]> {
  const ids: string[] = [];

  await page.route(
    /\/api\/proxy\/api\/v1\/appointments\/[^/]+\/confirm$/,
    async (route) => {
      const id = new URL(route.request().url()).pathname.split("/").at(-2) ?? "";
      ids.push(id);
      opts.onRequest?.(id);
      if (opts.gate) await opts.gate;
      await route.continue();
    },
  );

  return ids;
}

/** Bloco da grade, identificado pelo horário exibido + paciente. */
function block(page: Page, iso: string, patient: string): Locator {
  return page.getByRole("button", { name: new RegExp(`^${label(iso)} ${patient}`) });
}

/** Moldura do bloco — é ela que carrega a cor de borda do status. */
function shell(target: Locator): Locator {
  return target.locator("xpath=..");
}

function confirmButton(page: Page, patient: string): Locator {
  return page.getByRole("button", { name: `Confirmar presença de ${patient}` });
}

function statusBadge(page: Page): Locator {
  return page.getByRole("dialog").getByText(/^(Agendado|Confirmado|Falta|Cancelado)$/);
}

const REFERENCE = { offset: 60, patient: "Referência Confirmada" };
const TARGET = { offset: 300, patient: "Pendente do Dia" };

const referenceEntry = entry({
  id: IDS.appointment,
  status: "confirmed",
  ...REFERENCE,
});

function targetEntry(id: string, status: string): Record<string, unknown> {
  return entry({ id, status, ...TARGET });
}

const referenceBlock = (page: Page) =>
  block(page, fromNow(REFERENCE.offset), REFERENCE.patient);
const targetBlock = (page: Page) => block(page, fromNow(TARGET.offset), TARGET.patient);

async function borderColor(target: Locator): Promise<string> {
  return shell(target).evaluate((el) => getComputedStyle(el).borderLeftColor);
}

test.describe("atalho de confirmar presença na grade", () => {
  test.beforeEach(async ({ page, context }) => {
    await seedAuth(context, { role: "receptionist" });
    await page.clock.setFixedTime(NOW);
  });

  test("recepcionista confirma a presença pelo card e o agendamento passa a confirmado sem recarregar a tela", async ({
    page,
  }) => {
    const agenda = await serveAgenda(page, [
      referenceEntry,
      targetEntry(IDS.appointmentUpcoming, "pending"),
    ]);
    // Confirmado no backend, a agenda do dia passa a devolvê-lo confirmado.
    const confirmed = await trackConfirm(page, {
      onRequest: () =>
        agenda.replace([
          referenceEntry,
          targetEntry(IDS.appointmentUpcoming, "confirmed"),
        ]),
    });

    await page.goto("/appointments");
    await expect(targetBlock(page)).toBeVisible();

    const confirmedColor = await borderColor(referenceBlock(page));
    const scheduledColor = await borderColor(targetBlock(page));
    // Sem cores distintas por status, o resto da asserção não provaria nada.
    expect(scheduledColor).not.toBe(confirmedColor);

    // Sentinela para detectar recarga de página: um reload zera a variável.
    await page.evaluate(() => {
      (window as unknown as { __kept?: boolean }).__kept = true;
    });

    await confirmButton(page, TARGET.patient).click();

    await expect(page.getByText("Presença confirmada.")).toBeVisible();
    expect.soft(confirmed).toEqual([IDS.appointmentUpcoming]);
    // O clique na ação não abre o painel de detalhes do agendamento.
    await expect.soft(page.getByRole("dialog")).toBeHidden();
    await expect(shell(targetBlock(page))).toHaveCSS("border-left-color", confirmedColor);
    await expect
      .soft(confirmButton(page, TARGET.patient))
      .toBeHidden();
    expect
      .soft(
        await page.evaluate(() => (window as unknown as { __kept?: boolean }).__kept),
      )
      .toBe(true);

    // O card segue abrindo os detalhes, agora com o status novo.
    await targetBlock(page).click();
    await expect(statusBadge(page)).toHaveText("Confirmado");
  });

  test("o atalho só é oferecido no agendamento pendente cujo horário ainda não chegou", async ({
    page,
  }) => {
    const cases = [
      { id: "55555555-5555-4555-8555-0000000000a1", status: "pending", offset: -1, patient: "Pendente Vencido" },
      { id: "55555555-5555-4555-8555-0000000000a2", status: "pending", offset: 1, patient: "Pendente Por Vir" },
      { id: "55555555-5555-4555-8555-0000000000a3", status: "confirmed", offset: 60, patient: "Já Confirmado" },
      { id: "55555555-5555-4555-8555-0000000000a4", status: "cancelled", offset: 120, patient: "Cancelado Antes" },
      { id: "55555555-5555-4555-8555-0000000000a5", status: "no_show", offset: 180, patient: "Faltou Hoje" },
      { id: "55555555-5555-4555-8555-0000000000a6", status: "in_progress", offset: 240, patient: "Em Atendimento" },
      { id: "55555555-5555-4555-8555-0000000000a7", status: "completed", offset: 300, patient: "Já Atendido" },
    ] satisfies Planned[];

    await serveAgenda(page, cases.map(entry));
    await page.goto("/appointments");

    for (const item of cases) {
      const shown = block(page, fromNow(item.offset), item.patient);
      await expect.soft(shown, `bloco de ${item.patient} na grade`).toBeVisible();

      const action = expect.soft(
        confirmButton(page, item.patient),
        `ação de confirmar em ${item.patient}`,
      );
      // Onde a confirmação não cabe, o botão não é exibido — nem desabilitado.
      if (item.status === "pending" && item.offset > 0) {
        await action.toBeVisible();
      } else {
        await action.toBeHidden();
      }
    }

    await expect(page.getByRole("button", { name: /^Confirmar presença de/ })).toHaveCount(1);
  });

  test("recusa do backend exibe a mensagem devolvida e preserva o status do card", async ({
    page,
  }) => {
    // Id que o stub conhece como já confirmado: a grade está desatualizada e a
    // confirmação é recusada por estado.
    await serveAgenda(page, [targetEntry(IDS.appointment, "pending")]);
    const confirmed = await trackConfirm(page);

    await page.goto("/appointments");
    await expect(targetBlock(page)).toBeVisible();
    const before = await borderColor(targetBlock(page));

    await confirmButton(page, TARGET.patient).click();

    await expect(
      page.getByText("Apenas agendamentos pendentes podem ser confirmados."),
    ).toBeVisible();
    expect.soft(confirmed).toEqual([IDS.appointment]);
    await expect
      .soft(page.getByText("Ocorreu um erro inesperado. Tente novamente."))
      .toBeHidden();
    await expect.soft(page.getByText("Presença confirmada.")).toBeHidden();
    await expect.soft(shell(targetBlock(page))).toHaveCSS("border-left-color", before);
    await expect.soft(confirmButton(page, TARGET.patient)).toBeVisible();

    await targetBlock(page).click();
    await expect(statusBadge(page)).toHaveText("Agendado");
  });

  test("mutation em voo desabilita o atalho e um segundo clique não repete a chamada", async ({
    page,
  }) => {
    let release = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });

    await serveAgenda(page, [targetEntry(IDS.appointmentUpcoming, "pending")]);
    const confirmed = await trackConfirm(page, { gate });

    await page.goto("/appointments");
    const action = confirmButton(page, TARGET.patient);
    await action.click();

    await expect(action).toBeDisabled();
    // Clique forçado sobre o botão desabilitado: o navegador não deve despachá-lo.
    await action.click({ force: true });

    release();
    await expect(page.getByText("Presença confirmada.")).toBeVisible();
    await expect(action).toBeEnabled();
    expect(confirmed).toEqual([IDS.appointmentUpcoming]);
  });
});

/**
 * Card da lista estreita, pelo nome acessível: começa no horário e traz o paciente.
 * Na largura de celular a grade fica com `display:none`, fora da árvore de
 * acessibilidade, então só o card da lista responde à busca por papel.
 */
function listCard(page: Page, iso: string, patient: string): Locator {
  return page.getByRole("button", { name: new RegExp(`^${label(iso)} .*${patient}`) });
}

/** Navega por Tab até o alvo receber o foco; devolve 0 se não foi alcançado. */
async function tabTo(page: Page, target: Locator, maxTabs = 40): Promise<number> {
  for (let i = 1; i <= maxTabs; i += 1) {
    await page.keyboard.press("Tab");
    if (await target.evaluate((el) => el === document.activeElement)) return i;
  }
  return 0;
}

test.describe("atalho de confirmar presença na lista mobile", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("na largura de celular a ação fica no card da lista e não abre os detalhes", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "receptionist" });
    await page.clock.setFixedTime(NOW);

    const agenda = await serveAgenda(page, [targetEntry(IDS.appointmentUpcoming, "pending")]);
    const confirmed = await trackConfirm(page, {
      onRequest: () => agenda.replace([targetEntry(IDS.appointmentUpcoming, "confirmed")]),
    });

    await page.goto("/appointments");
    const action = confirmButton(page, TARGET.patient);
    await expect(action).toBeVisible();

    await action.click();

    await expect(page.getByText("Presença confirmada.")).toBeVisible();
    expect.soft(confirmed).toEqual([IDS.appointmentUpcoming]);
    await expect.soft(page.getByRole("dialog")).toBeHidden();
    await expect.soft(action).toBeHidden();

    // O card da lista continua abrindo os detalhes, com o status atualizado.
    await page.getByText(TARGET.patient, { exact: true }).filter({ visible: true }).click();
    await expect(statusBadge(page)).toHaveText("Confirmado");
  });

  test("o card da lista é alcançado pelo Tab e abre os detalhes por Enter e por Espaço", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "receptionist" });
    await page.clock.setFixedTime(NOW);

    await serveAgenda(page, [targetEntry(IDS.appointmentUpcoming, "pending")]);
    const confirmed = await trackConfirm(page);

    await page.goto("/appointments");
    const card = listCard(page, fromNow(TARGET.offset), TARGET.patient);
    await expect(card).toBeVisible();

    expect(await tabTo(page, card), "Tabs gastos até focar o card").toBeGreaterThan(0);

    await page.keyboard.press("Enter");
    await expect(statusBadge(page)).toHaveText("Agendado");
    // A ação de confirmar é irmã do card: acionar o card pelo teclado não a dispara.
    expect.soft(confirmed).toEqual([]);
    await expect.soft(page.getByText("Presença confirmada.")).toBeHidden();

    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();

    // Espaço também aciona: é o contrato do botão nativo, que uma div com
    // handler de clique não cumpre.
    await card.press(" ");
    await expect(statusBadge(page)).toHaveText("Agendado");
  });
});

test.describe("agenda para papel sem gestão de agendamento", () => {
  test("profissional não alcança a agenda e portanto não recebe o atalho", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "professional" });
    await page.clock.setFixedTime(NOW);
    await page.goto("/appointments");

    await expect(page.getByText(/não tem acesso à agenda da clínica/)).toBeVisible();
    await expect
      .soft(page.getByRole("button", { name: /^Confirmar presença de/ }))
      .toHaveCount(0);
    await expect.soft(page.getByRole("button", { name: "Novo agendamento" })).toBeHidden();
  });
});

test.describe("grade da agenda no dia corrente", () => {
  test("o bloco do agendamento e o slot livre da mesma linha seguem acionáveis", async ({
    page,
    context,
  }) => {
    await seedAuth(context, { role: "admin" });
    await page.clock.setFixedTime(new Date(`${TODAY}T12:00:00Z`));
    await page.goto("/appointments");

    // Agendamento do stub às 09:00 — o bloco é o alvo do clique de detalhes.
    await page.getByRole("button", { name: /09:00.*Paciente E2E/ }).click();
    await expect(statusBadge(page)).toHaveText("Confirmado");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();

    // Slot vazio da linha das 11h continua sendo o primeiro botão irmão do rótulo.
    await page
      .getByText("11:00", { exact: true })
      .locator("xpath=following-sibling::button[1]")
      .click();
    await expect(page.getByLabel("Horário *")).toHaveValue("11:00");
  });
});
