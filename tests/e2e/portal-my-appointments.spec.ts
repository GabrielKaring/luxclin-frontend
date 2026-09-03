import { expect, test, type BrowserContext, type Page, type Route } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { apiError, mockProxy } from "./fixtures/proxy-mock";
import { IDS, PORTAL_NOW } from "./stub/fixtures";

// As horas esperadas nas asserções são as do fuso da clínica (UTC-4 em
// CLINIC_TIMEZONE), não as do offset -03:00 que as fixtures usam no payload
// nem as do dispositivo: é a clínica que manda no que o portal exibe.

const NOW = new Date(PORTAL_NOW);

const LIST_ROUTE = "GET api/v1/portal/appointments";

const APPOINTMENTS_URL = "/portal/appointments";

const CANCEL_LABEL = "Cancelar agendamento";

const RETRY_LABEL = "Tentar novamente";

const LOAD_MORE_LABEL = "Carregar mais";

function hoursFromNow(hours: number): string {
  return new Date(NOW.getTime() + hours * 3_600_000).toISOString();
}

type StubbedAppointment = {
  id: string;
  status: string;
  starts_at: string;
  ends_at?: string | null;
  price?: string | null;
  procedure?: { id: string; name: string; duration_minutes?: number | null } | null;
  professional?: { id: string; name: string } | null;
};

function scheduled(overrides: StubbedAppointment): StubbedAppointment {
  return {
    ends_at: new Date(new Date(overrides.starts_at).getTime() + 3_600_000).toISOString(),
    price: "150.00",
    procedure: { id: "p1", name: "Procedimento genérico", duration_minutes: 60 },
    professional: { id: "pro1", name: "Dra. E2E" },
    ...overrides,
  };
}

function listPage(
  appointments: readonly StubbedAppointment[],
  { page = 1, lastPage = 1, total = appointments.length } = {},
) {
  return {
    data: {
      data: appointments,
      current_page: page,
      last_page: lastPage,
      per_page: 15,
      total,
    },
  };
}

async function fulfillJson(route: Route, body: unknown, status = 200): Promise<void> {
  await route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
}

function pageParam(route: Route): number {
  return Number(new URL(route.request().url()).searchParams.get("page") ?? 1);
}

/** A janela de 24h é decidida no render com `new Date()`: sessão e relógio antes de navegar. */
async function openAppointments(page: Page, context: BrowserContext): Promise<void> {
  await seedAuth(context, { role: "client" });
  await page.clock.setFixedTime(NOW);
}

function items(page: Page) {
  return page.getByRole("article");
}

function item(page: Page, text: string) {
  return items(page).filter({ hasText: text });
}

function cancelDialog(page: Page) {
  return page.getByRole("dialog");
}

/** Requisições do browser ao BFF de portal, na ordem em que saíram. */
function trackProxyCalls(page: Page): { method: string; url: string }[] {
  const calls: { method: string; url: string }[] = [];

  page.on("request", (request) => {
    const url = request.url();
    if (url.includes("/api/proxy/api/v1/portal/appointments")) {
      calls.push({ method: request.method(), url });
    }
  });

  return calls;
}

// ---------------------------------------------------------------------------
// A lista em si — recortes e status
// ---------------------------------------------------------------------------

test.describe("meus agendamentos", () => {
  test("as abas separam o que está marcado do que já passou, cada item com o seu status", async ({
    page,
    context,
  }) => {
    await openAppointments(page, context);
    await page.goto(APPOINTMENTS_URL);

    await expect(page.getByRole("heading", { name: "Meus agendamentos" })).toBeVisible();

    await expect(items(page)).toHaveCount(2);
    const proximo = item(page, "Massagem Relaxante");
    await expect.soft(proximo).toContainText("20 de ago");
    await expect.soft(proximo).toContainText("às 08:00");
    await expect.soft(proximo).toContainText("30 min");
    await expect.soft(proximo).toContainText("Dra. E2E");
    await expect.soft(proximo).toContainText("Agendado");

    const distante = item(page, "Limpeza de Pele");
    await expect.soft(distante).toContainText("25 de ago");
    await expect.soft(distante).toContainText("às 13:00");
    await expect.soft(distante).toContainText("1h");
    await expect.soft(distante).toContainText("Confirmado");

    // Preço é assunto do caixa da clínica: o portal não mostra valor nenhum.
    const conteudo = page.getByRole("main");
    await expect.soft(conteudo).not.toContainText("R$");
    await expect.soft(conteudo).not.toContainText("150,00");
    await expect.soft(conteudo).not.toContainText("150.00");

    await expect.soft(page.getByRole("button", { name: LOAD_MORE_LABEL })).toHaveCount(0);

    await expect(page.getByRole("tab")).toHaveText(["Próximos", "Anteriores"]);
    await page.getByRole("tab", { name: "Anteriores" }).click();

    await expect(items(page)).toHaveCount(2);
    const realizado = item(page, "01 de jul");
    await expect.soft(realizado).toContainText("Limpeza de Pele");
    await expect.soft(realizado).toContainText("Concluído");

    const cancelado = item(page, "15 de jun");
    await expect.soft(cancelado).toContainText("Cancelado");

    await expect.soft(page.getByRole("main")).not.toContainText("Massagem Relaxante");
    await expect.soft(page.getByRole("button", { name: LOAD_MORE_LABEL })).toHaveCount(0);
  });

  test("cada aba vazia diz o que falta, e só a dos próximos convida a agendar", async ({
    page,
    context,
  }) => {
    await openAppointments(page, context);
    await mockProxy(page, { [LIST_ROUTE]: { body: listPage([]) } });
    await page.goto(APPOINTMENTS_URL);

    await expect(page.getByText("Você não tem agendamentos marcados")).toBeVisible();
    await expect
      .soft(page.getByRole("link", { name: "Agendar procedimento" }))
      .toHaveAttribute("href", "/portal/booking");

    await page.getByRole("tab", { name: "Anteriores" }).click();

    await expect(page.getByText("Você ainda não tem agendamentos anteriores")).toBeVisible();
    await expect
      .soft(page.getByText("O que já passou aparece aqui, com o status de cada atendimento."))
      .toBeVisible();
    await expect.soft(page.getByRole("link", { name: "Agendar procedimento" })).toHaveCount(0);
  });
});

// ---------------------------------------------------------------------------
// A ação de cancelar — quando ela é oferecida
// ---------------------------------------------------------------------------

test.describe("disponibilidade do cancelamento", () => {
  test("com mais de 24h o botão está ativo, dentro da janela ele fica à vista desabilitado com a orientação, e no que já passou não existe", async ({
    page,
    context,
  }) => {
    await openAppointments(page, context);
    await page.goto(APPOINTMENTS_URL);

    const distante = item(page, "25 de ago").getByRole("button", { name: CANCEL_LABEL });
    await expect(distante).toBeEnabled();
    // Botão que funciona não precisa de ressalva pendurada nele.
    await expect.soft(distante).not.toHaveAttribute("aria-describedby", /.+/);

    const dentroDaJanela = item(page, "20 de ago").getByRole("button", { name: CANCEL_LABEL });
    // Esconder o botão deixaria o cliente sem saber que cancelar existe.
    await expect(dentroDaJanela).toBeVisible();
    await expect(dentroDaJanela).toBeDisabled();

    // Botão desabilitado não recebe foco: a orientação chega por aria-describedby.
    const noticeId = await dentroDaJanela.getAttribute("aria-describedby");
    expect(noticeId).toBeTruthy();
    const orientacao = page.locator(`#${noticeId}`);
    await expect(orientacao).toBeVisible();
    await expect.soft(orientacao).toContainText("24h");
    await expect.soft(orientacao).toContainText("telefone");

    await page.getByRole("tab", { name: "Anteriores" }).click();

    await expect(items(page)).toHaveCount(2);
    // Nem o realizado nem o já cancelado oferecem cancelamento.
    await expect(page.getByRole("button", { name: CANCEL_LABEL })).toHaveCount(0);
  });

  test("a fronteira das 24h acompanha a regra do backend, e o que não está mais aberto não oferece cancelamento", async ({
    page,
    context,
  }) => {
    await openAppointments(page, context);
    await mockProxy(page, {
      [LIST_ROUTE]: {
        body: listPage([
          scheduled({
            id: "exatas24h",
            status: "confirmed",
            starts_at: hoursFromNow(24),
            procedure: { id: "p1", name: "Peeling Facial", duration_minutes: 60 },
          }),
          scheduled({
            id: "quase24h",
            status: "pending",
            starts_at: hoursFromNow(23.9),
            procedure: { id: "p2", name: "Drenagem Linfática", duration_minutes: 60 },
          }),
          scheduled({
            id: "emCurso",
            status: "in_progress",
            starts_at: hoursFromNow(48),
            procedure: { id: "p3", name: "Microagulhamento", duration_minutes: 60 },
          }),
          scheduled({
            id: "jaCancelado",
            status: "cancelled",
            starts_at: hoursFromNow(72),
            procedure: { id: "p4", name: "Massagem Modeladora", duration_minutes: 60 },
          }),
        ]),
      },
    });
    await page.goto(APPOINTMENTS_URL);

    await expect(items(page)).toHaveCount(4);
    // O backend só recusa abaixo de 24h; desabilitar em cima da marca daria um
    // botão que a clínica aceitaria e a tela não deixa clicar.
    await expect(
      item(page, "Peeling Facial").getByRole("button", { name: CANCEL_LABEL }),
    ).toBeEnabled();
    await expect(
      item(page, "Drenagem Linfática").getByRole("button", { name: CANCEL_LABEL }),
    ).toBeDisabled();

    // Cancelar o que já começou ou o que já está cancelado não é ação do cliente.
    for (const fechado of ["Microagulhamento", "Massagem Modeladora"]) {
      await expect.soft(item(page, fechado), fechado).toBeVisible();
      await expect
        .soft(item(page, fechado).getByRole("button", { name: CANCEL_LABEL }), fechado)
        .toHaveCount(0);
    }
  });
});

// ---------------------------------------------------------------------------
// A confirmação do cancelamento
// ---------------------------------------------------------------------------

test.describe("confirmação do cancelamento", () => {
  test("o diálogo nomeia o agendamento escolhido, voltar não cancela nada e confirmar dispara o cancelamento", async ({
    page,
    context,
  }) => {
    await openAppointments(page, context);
    const calls = trackProxyCalls(page);
    await page.goto(APPOINTMENTS_URL);

    await item(page, "25 de ago").getByRole("button", { name: CANCEL_LABEL }).click();

    const dialog = cancelDialog(page);
    await expect(dialog).toBeVisible();
    await expect.soft(dialog).toContainText("Limpeza de Pele");
    await expect.soft(dialog).toContainText("25 de ago");
    await expect.soft(dialog).toContainText("às 13:00");
    // Confirmar o agendamento errado é irreversível: o texto precisa apontar um só.
    await expect.soft(dialog).not.toContainText("Massagem Relaxante");
    await expect.soft(dialog).not.toContainText("20 de ago");

    await dialog.getByRole("button", { name: "Voltar" }).click();

    await expect(dialog).toBeHidden();
    expect(calls.filter((call) => call.method === "PATCH")).toEqual([]);

    await item(page, "25 de ago").getByRole("button", { name: CANCEL_LABEL }).click();
    await expect(cancelDialog(page)).toBeVisible();

    const cancelRequest = page.waitForRequest(
      (request) =>
        request.method() === "PATCH" &&
        request.url().includes(`/portal/appointments/${IDS.portalUpcoming}/cancel`),
    );
    await cancelDialog(page).getByRole("button", { name: CANCEL_LABEL }).click();
    await cancelRequest;

    await expect(page.getByText("Agendamento cancelado.")).toBeVisible();
    await expect(cancelDialog(page)).toBeHidden();
  });

  test("recusa do backend mostra o motivo dela e mantém o agendamento na tela", async ({
    page,
    context,
  }) => {
    await openAppointments(page, context);
    await mockProxy(page, {
      [LIST_ROUTE]: {
        body: listPage([
          scheduled({
            id: IDS.portalUpcoming,
            status: "confirmed",
            starts_at: hoursFromNow(48),
            procedure: { id: "p1", name: "Peeling Facial", duration_minutes: 60 },
          }),
        ]),
      },
      [`PATCH api/v1/portal/appointments/${IDS.portalUpcoming}/cancel`]: {
        status: 422,
        body: apiError("VALIDATION_ERROR", "Dados inválidos.", {
          starts_at: ["O cancelamento deve ser feito com 24h de antecedência."],
        }),
      },
    });
    await page.goto(APPOINTMENTS_URL);

    await item(page, "Peeling Facial").getByRole("button", { name: CANCEL_LABEL }).click();
    await cancelDialog(page).getByRole("button", { name: CANCEL_LABEL }).click();

    // O 422 do cancelamento é o caso em que só o corpo diz o porquê da recusa.
    await expect(
      page.getByText("O cancelamento deve ser feito com 24h de antecedência."),
    ).toBeVisible();
    await expect.soft(page.getByText("Agendamento cancelado.")).toHaveCount(0);
    await expect.soft(cancelDialog(page)).toBeHidden();
    await expect(item(page, "Peeling Facial")).toBeVisible();

    await mockProxy(page, {
      [LIST_ROUTE]: {
        body: listPage([
          scheduled({
            id: IDS.portalUpcoming,
            status: "confirmed",
            starts_at: hoursFromNow(48),
            procedure: { id: "p1", name: "Peeling Facial", duration_minutes: 60 },
          }),
        ]),
      },
      [`PATCH api/v1/portal/appointments/${IDS.portalUpcoming}/cancel`]: {
        status: 404,
        body: apiError("NOT_FOUND", "No query results for model Appointment."),
      },
    });

    await item(page, "Peeling Facial").getByRole("button", { name: CANCEL_LABEL }).click();
    await cancelDialog(page).getByRole("button", { name: CANCEL_LABEL }).click();

    // Mensagem de framework não é recado para o cliente.
    await expect(page.getByText("Este agendamento não está mais disponível.")).toBeVisible();
    await expect.soft(page.getByText("No query results")).toHaveCount(0);
  });
});

// ---------------------------------------------------------------------------
// Caminhos de erro da lista
// ---------------------------------------------------------------------------

test.describe("falhas ao carregar a lista", () => {
  test("falha na primeira carga oferece nova tentativa, e a tentativa traz a lista", async ({
    page,
    context,
  }) => {
    await openAppointments(page, context);

    let failing = true;
    await mockProxy(page, {
      [LIST_ROUTE]: async (route) => {
        if (failing) {
          await fulfillJson(route, apiError("SERVER_ERROR", "boom"), 500);
          return;
        }
        await fulfillJson(
          route,
          listPage([
            scheduled({
              id: "a1",
              status: "confirmed",
              starts_at: hoursFromNow(48),
              procedure: { id: "p1", name: "Peeling Facial", duration_minutes: 60 },
            }),
          ]),
        );
      },
    });
    await page.goto(APPOINTMENTS_URL);

    await expect(
      page.getByText("Não foi possível carregar seus agendamentos"),
    ).toBeVisible();
    // Erro não é ausência: dizer que não há agendamento faria o cliente achar
    // que perdeu a marcação.
    await expect.soft(page.getByText("Você não tem agendamentos marcados")).toHaveCount(0);
    await expect.soft(items(page)).toHaveCount(0);

    failing = false;
    await page.getByRole("button", { name: RETRY_LABEL }).click();

    await expect(item(page, "Peeling Facial")).toBeVisible();
    await expect
      .soft(page.getByText("Não foi possível carregar seus agendamentos"))
      .toHaveCount(0);
  });

  test("falha ao carregar mais preserva a lista na tela e repete a leitura que falhou", async ({
    page,
    context,
  }) => {
    await openAppointments(page, context);

    const primeira = [
      scheduled({
        id: "a1",
        status: "confirmed",
        starts_at: hoursFromNow(48),
        procedure: { id: "p1", name: "Peeling Facial", duration_minutes: 60 },
      }),
    ];
    const segunda = [
      scheduled({
        id: "a2",
        status: "confirmed",
        starts_at: hoursFromNow(72),
        procedure: { id: "p2", name: "Drenagem Linfática", duration_minutes: 60 },
      }),
    ];

    let failingNextPage = true;
    const calls = trackProxyCalls(page);
    await mockProxy(page, {
      [LIST_ROUTE]: async (route) => {
        const requested = pageParam(route);

        if (requested === 2 && failingNextPage) {
          await fulfillJson(route, apiError("SERVER_ERROR", "boom"), 500);
          return;
        }

        await fulfillJson(
          route,
          listPage(requested === 2 ? segunda : primeira, {
            page: requested,
            lastPage: 2,
            total: 2,
          }),
        );
      },
    });
    await page.goto(APPOINTMENTS_URL);

    await expect(item(page, "Peeling Facial")).toBeVisible();
    await page.getByRole("button", { name: LOAD_MORE_LABEL }).click();

    await expect(page.getByText("Não foi possível atualizar a lista.")).toBeVisible();
    // A página que já estava carregada continua servindo o cliente.
    await expect(item(page, "Peeling Facial")).toBeVisible();
    await expect.soft(page.getByRole("button", { name: LOAD_MORE_LABEL })).toHaveCount(0);

    const antesDoRetry = calls.length;
    await page.getByRole("button", { name: RETRY_LABEL }).click();

    await expect(page.getByText("Não foi possível atualizar a lista.")).toHaveCount(0);
    await expect(page.getByRole("button", { name: LOAD_MORE_LABEL })).toBeVisible();
    // A nova tentativa relê o que falhou; avançar a página aqui empilharia dados
    // sobre uma lista que não conseguiu ser atualizada.
    const doRetry = calls.slice(antesDoRetry).filter((call) => call.method === "GET");
    expect(doRetry.length).toBeGreaterThan(0);
    for (const call of doRetry) {
      expect.soft(new URL(call.url).searchParams.get("page"), call.url).not.toBe("2");
    }
    await expect.soft(item(page, "Drenagem Linfática")).toHaveCount(0);

    failingNextPage = false;
    await page.getByRole("button", { name: LOAD_MORE_LABEL }).click();

    await expect(item(page, "Drenagem Linfática")).toBeVisible();
    await expect.soft(item(page, "Peeling Facial")).toBeVisible();
  });

  test("falha na releitura após o cancelamento deixa a lista de pé e a nova tentativa relê a primeira página", async ({
    page,
    context,
  }) => {
    await openAppointments(page, context);

    const unicaPagina = [
      scheduled({
        id: IDS.portalUpcoming,
        status: "confirmed",
        starts_at: hoursFromNow(48),
        procedure: { id: "p1", name: "Peeling Facial", duration_minutes: 60 },
      }),
    ];

    // A carga inicial passa; a releitura disparada pelo cancelamento falha.
    let failingList = false;
    const calls = trackProxyCalls(page);
    await mockProxy(page, {
      [LIST_ROUTE]: async (route) => {
        if (failingList) {
          await fulfillJson(route, apiError("SERVER_ERROR", "boom"), 500);
          return;
        }
        await fulfillJson(route, listPage(unicaPagina));
      },
      [`PATCH api/v1/portal/appointments/${IDS.portalUpcoming}/cancel`]: {
        body: { data: { ...unicaPagina[0], status: "cancelled" } },
      },
    });
    await page.goto(APPOINTMENTS_URL);

    await expect(item(page, "Peeling Facial")).toBeVisible();
    failingList = true;
    await item(page, "Peeling Facial").getByRole("button", { name: CANCEL_LABEL }).click();
    await cancelDialog(page).getByRole("button", { name: CANCEL_LABEL }).click();

    await expect(page.getByText("Agendamento cancelado.")).toBeVisible();
    await expect(page.getByText("Não foi possível atualizar a lista.")).toBeVisible();
    await expect(item(page, "Peeling Facial")).toBeVisible();

    // Sem próxima página, um retry que chamasse `fetchNextPage` não faria pedido
    // nenhum e deixaria o cliente preso no aviso.
    const antesDoRetry = calls.length;
    failingList = false;
    await page.getByRole("button", { name: RETRY_LABEL }).click();

    await expect(page.getByText("Não foi possível atualizar a lista.")).toHaveCount(0);
    await expect(item(page, "Peeling Facial")).toBeVisible();

    const doRetry = calls.slice(antesDoRetry).filter((call) => call.method === "GET");
    expect(doRetry.length).toBeGreaterThan(0);
    for (const call of doRetry) {
      expect.soft(new URL(call.url).searchParams.get("page"), call.url).toBeNull();
    }
  });
});
