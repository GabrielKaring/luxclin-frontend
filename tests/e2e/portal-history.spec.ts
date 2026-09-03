import { expect, test, type BrowserContext, type Locator, type Page, type Route } from "@playwright/test";
import { seedAuth } from "./fixtures/auth";
import { apiError, mockProxy } from "./fixtures/proxy-mock";
import { PORTAL_NOW } from "./stub/fixtures";

// As horas esperadas nas asserções são as do fuso da clínica (UTC-4 em
// CLINIC_TIMEZONE), não as do offset -03:00 que as fixtures usam no payload
// nem as do dispositivo: é a clínica que manda no que o portal exibe.

const NOW = new Date(PORTAL_NOW);

const LIST_ROUTE = "GET api/v1/portal/appointments";

const HISTORY_URL = "/portal/history";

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

function attended(overrides: StubbedAppointment): StubbedAppointment {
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

function params(url: string): URLSearchParams {
  return new URL(url).searchParams;
}

function filteringStub(all: readonly StubbedAppointment[]) {
  return async (route: Route) => {
    const search = params(route.request().url());
    const scope = search.get("scope");
    const status = search.get("status");
    const now = NOW.getTime();

    const scoped = all
      .filter((item) => {
        const startsAt = new Date(item.starts_at).getTime();
        if (scope === "past") return startsAt < now;
        if (scope === "upcoming") return startsAt >= now;
        return true;
      })
      .sort((a, b) => new Date(b.starts_at).getTime() - new Date(a.starts_at).getTime());

    const filtered = status ? scoped.filter((item) => item.status === status) : scoped;

    await fulfillJson(route, listPage(filtered));
  };
}

async function openPortal(page: Page, context: BrowserContext): Promise<void> {
  await seedAuth(context, { role: "client" });
  await page.clock.setFixedTime(NOW);
}

function entries(page: Page) {
  return page.getByRole("main").getByRole("listitem");
}

function trackProxyCalls(page: Page): { method: string; url: string }[] {
  const calls: { method: string; url: string }[] = [];

  page.on("request", (request) => {
    const url = request.url();
    if (url.includes("/api/proxy/")) calls.push({ method: request.method(), url });
  });

  return calls;
}

async function connectors(entry: Locator): Promise<number> {
  const decorations = entry.locator("span[aria-hidden]");
  const total = await decorations.count();
  let found = 0;

  for (let index = 0; index < total; index += 1) {
    const box = await decorations.nth(index).boundingBox();
    if (box && box.width <= 2 && box.height > 4) found += 1;
  }

  return found;
}

// ---------------------------------------------------------------------------
// A linha do tempo — o que ela mostra
// ---------------------------------------------------------------------------

test.describe("linha do tempo do cliente", () => {
  test("cada entrada traz a data por extenso, o procedimento e quem atendeu", async ({
    page,
    context,
  }) => {
    await openPortal(page, context);
    await page.goto(HISTORY_URL);

    await expect(page.getByRole("heading", { name: "Meu histórico", level: 1 })).toBeVisible();

    await expect(entries(page)).toHaveCount(1);
    const realizado = entries(page).first();
    await expect.soft(realizado).toContainText("01 de julho de 2026");
    await expect.soft(realizado).toContainText("às 08:00");
    await expect.soft(realizado).toContainText("Limpeza de Pele");
    await expect.soft(realizado).toContainText("Dra. E2E");

    await expect.soft(page.getByRole("main")).not.toContainText("junho");
    await expect.soft(page.getByRole("main")).not.toContainText("Cancelado");
    await expect.soft(page.getByRole("main")).not.toContainText("Massagem Relaxante");

    expect.soft(await connectors(realizado)).toBe(0);
    await expect.soft(page.getByRole("button", { name: LOAD_MORE_LABEL })).toHaveCount(0);
  });

  test("a leitura pede o passado já realizado, e nada de prontuário ou preço chega à tela", async ({
    page,
    context,
  }) => {
    await openPortal(page, context);
    const calls = trackProxyCalls(page);
    await page.goto(HISTORY_URL);

    await expect(entries(page)).toHaveCount(1);

    // Recortar só pelo tempo traria cancelado e falta junto do que foi feito.
    const leituras = calls.filter((call) => call.url.includes("portal/appointments"));
    expect(leituras.length).toBeGreaterThan(0);
    for (const call of leituras) {
      expect.soft(params(call.url).get("scope"), call.url).toBe("past");
      expect.soft(params(call.url).get("status"), call.url).toBe("completed");
    }

    // O prontuário é da clínica: a tela não pode nem pedir o histórico clínico.
    for (const call of calls) {
      expect.soft(call.url, call.url).not.toMatch(/timeline|medical-record|clinical/i);
    }

    const conteudo = page.getByRole("main");
    // O payload traz preço; a tela do cliente não é extrato do caixa.
    await expect.soft(conteudo).not.toContainText("R$");
    await expect.soft(conteudo).not.toContainText("150,00");
    await expect.soft(conteudo).not.toContainText("150.00");
    for (const clinico of [
      "Prontuário",
      "Evolução",
      "Observações",
      "Produtos",
      "Fotos",
      "Anotações",
      "Comissão",
    ]) {
      await expect.soft(conteudo, clinico).not.toContainText(clinico, { ignoreCase: true });
    }
  });

  test("o que não foi realizado fica de fora, mesmo estando no passado", async ({
    page,
    context,
  }) => {
    await openPortal(page, context);
    await mockProxy(page, {
      [LIST_ROUTE]: filteringStub([
        attended({
          id: "feito-recente",
          status: "completed",
          starts_at: hoursFromNow(-48),
          procedure: { id: "p1", name: "Peeling Facial", duration_minutes: 60 },
          professional: { id: "pro1", name: "Dra. Ana" },
        }),
        attended({
          id: "feito-antigo",
          status: "completed",
          starts_at: hoursFromNow(-720),
          procedure: { id: "p2", name: "Drenagem Linfática", duration_minutes: 60 },
          professional: { id: "pro2", name: "Dr. Bruno" },
        }),
        attended({
          id: "cancelado",
          status: "cancelled",
          starts_at: hoursFromNow(-72),
          procedure: { id: "p3", name: "Microagulhamento", duration_minutes: 60 },
        }),
        // Marcação passada que ninguém fechou: continua "agendada" no sistema,
        // e é justamente o caso que o recorte por tempo deixaria passar.
        attended({
          id: "esquecido",
          status: "pending",
          starts_at: hoursFromNow(-96),
          procedure: { id: "p4", name: "Massagem Modeladora", duration_minutes: 60 },
        }),
        attended({
          id: "faltou",
          status: "no_show",
          starts_at: hoursFromNow(-120),
          procedure: { id: "p5", name: "Limpeza de Pele", duration_minutes: 60 },
        }),
        attended({
          id: "marcado",
          status: "confirmed",
          starts_at: hoursFromNow(48),
          procedure: { id: "p6", name: "Radiofrequência", duration_minutes: 60 },
        }),
      ]),
    });
    await page.goto(HISTORY_URL);

    await expect(entries(page)).toHaveCount(2);
    // Do mais recente para o mais antigo, como a lista chega da API.
    await expect.soft(entries(page).nth(0)).toContainText("Peeling Facial");
    await expect.soft(entries(page).nth(1)).toContainText("Drenagem Linfática");
    await expect.soft(entries(page).nth(1)).toContainText("Dr. Bruno");

    for (const fora of [
      "Microagulhamento",
      "Massagem Modeladora",
      "Limpeza de Pele",
      "Radiofrequência",
    ]) {
      await expect.soft(page.getByRole("main"), fora).not.toContainText(fora);
    }

    // O traço liga uma entrada à seguinte e para na última.
    expect.soft(await connectors(entries(page).nth(0))).toBe(1);
    expect.soft(await connectors(entries(page).nth(1))).toBe(0);
  });

  test("carregar mais acrescenta a página seguinte sem perder o filtro nem o que já estava na tela", async ({
    page,
    context,
  }) => {
    await openPortal(page, context);

    const primeira = [
      attended({
        id: "a1",
        status: "completed",
        starts_at: hoursFromNow(-48),
        procedure: { id: "p1", name: "Peeling Facial", duration_minutes: 60 },
      }),
    ];
    const segunda = [
      attended({
        id: "a2",
        status: "completed",
        starts_at: hoursFromNow(-720),
        procedure: { id: "p2", name: "Drenagem Linfática", duration_minutes: 60 },
      }),
    ];

    const calls = trackProxyCalls(page);
    await mockProxy(page, {
      [LIST_ROUTE]: async (route) => {
        const requested = Number(params(route.request().url()).get("page") ?? 1);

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
    await page.goto(HISTORY_URL);

    await expect(entries(page)).toHaveCount(1);
    await page.getByRole("button", { name: LOAD_MORE_LABEL }).click();

    await expect(entries(page)).toHaveCount(2);
    await expect.soft(entries(page).nth(0)).toContainText("Peeling Facial");
    await expect.soft(entries(page).nth(1)).toContainText("Drenagem Linfática");
    // Última página: nada mais a buscar.
    await expect.soft(page.getByRole("button", { name: LOAD_MORE_LABEL })).toHaveCount(0);

    // A segunda página sem o filtro traria cancelado e falta no meio do histórico.
    const segundaLeitura = calls.filter((call) => params(call.url).get("page") === "2");
    expect(segundaLeitura.length).toBeGreaterThan(0);
    for (const call of segundaLeitura) {
      expect.soft(params(call.url).get("scope"), call.url).toBe("past");
      expect.soft(params(call.url).get("status"), call.url).toBe("completed");
    }
  });
});

// ---------------------------------------------------------------------------
// Ausência e falha
// ---------------------------------------------------------------------------

test.describe("histórico sem atendimento e com falha", () => {
  test("quem ainda não foi atendido vê o convite a esperar, não um erro", async ({
    page,
    context,
  }) => {
    await openPortal(page, context);
    await mockProxy(page, { [LIST_ROUTE]: { body: listPage([]) } });
    await page.goto(HISTORY_URL);

    await expect(page.getByText("Você ainda não tem atendimentos realizados")).toBeVisible();
    await expect
      .soft(page.getByText("Depois do seu primeiro procedimento, ele aparece aqui."))
      .toBeVisible();
    // Vazio não é falha: oferecer "tentar novamente" sugeriria que algo quebrou.
    await expect.soft(page.getByRole("button", { name: RETRY_LABEL })).toHaveCount(0);
    await expect.soft(page.getByRole("button", { name: LOAD_MORE_LABEL })).toHaveCount(0);
    await expect.soft(entries(page)).toHaveCount(0);
  });

  test("falha na carga oferece nova tentativa, e a tentativa traz a linha do tempo", async ({
    page,
    context,
  }) => {
    await openPortal(page, context);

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
            attended({
              id: "a1",
              status: "completed",
              starts_at: hoursFromNow(-48),
              procedure: { id: "p1", name: "Peeling Facial", duration_minutes: 60 },
            }),
          ]),
        );
      },
    });
    await page.goto(HISTORY_URL);

    await expect(page.getByText("Não foi possível carregar seu histórico")).toBeVisible();
    // Falha não é ausência: dizer que nada foi feito apagaria o passado do cliente.
    await expect
      .soft(page.getByText("Você ainda não tem atendimentos realizados"))
      .toHaveCount(0);
    await expect.soft(entries(page)).toHaveCount(0);

    failing = false;
    await page.getByRole("button", { name: RETRY_LABEL }).click();

    await expect(entries(page)).toHaveCount(1);
    await expect.soft(entries(page).first()).toContainText("Peeling Facial");
    await expect.soft(page.getByText("Não foi possível carregar seu histórico")).toHaveCount(0);
  });

  test("falha ao carregar mais mantém na tela o que já tinha vindo e repete a leitura que falhou", async ({
    page,
    context,
  }) => {
    await openPortal(page, context);

    const primeira = [
      attended({
        id: "a1",
        status: "completed",
        starts_at: hoursFromNow(-48),
        procedure: { id: "p1", name: "Peeling Facial", duration_minutes: 60 },
      }),
    ];
    const segunda = [
      attended({
        id: "a2",
        status: "completed",
        starts_at: hoursFromNow(-720),
        procedure: { id: "p2", name: "Drenagem Linfática", duration_minutes: 60 },
      }),
    ];

    let failingNextPage = true;
    const calls = trackProxyCalls(page);
    await mockProxy(page, {
      [LIST_ROUTE]: async (route) => {
        const requested = Number(params(route.request().url()).get("page") ?? 1);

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
    await page.goto(HISTORY_URL);

    await expect(entries(page)).toHaveCount(1);
    await page.getByRole("button", { name: LOAD_MORE_LABEL }).click();

    await expect(page.getByText("Não foi possível atualizar o histórico.")).toBeVisible();
    await expect(entries(page)).toHaveCount(1);
    await expect.soft(page.getByRole("button", { name: LOAD_MORE_LABEL })).toHaveCount(0);

    const antesDoRetry = calls.length;
    await page.getByRole("button", { name: RETRY_LABEL }).click();

    await expect(page.getByText("Não foi possível atualizar o histórico.")).toHaveCount(0);
    await expect(page.getByRole("button", { name: LOAD_MORE_LABEL })).toBeVisible();
    // A tentativa relê o que falhou; avançar a página aqui empilharia dados
    // sobre uma lista que não conseguiu ser atualizada.
    const doRetry = calls.slice(antesDoRetry).filter((call) => call.method === "GET");
    expect(doRetry.length).toBeGreaterThan(0);
    for (const call of doRetry) {
      expect.soft(params(call.url).get("page"), call.url).not.toBe("2");
    }
    await expect.soft(entries(page)).toHaveCount(1);

    failingNextPage = false;
    await page.getByRole("button", { name: LOAD_MORE_LABEL }).click();

    await expect(entries(page)).toHaveCount(2);
    await expect.soft(entries(page).nth(1)).toContainText("Drenagem Linfática");
  });
});

// ---------------------------------------------------------------------------
// O destino na barra do portal
// ---------------------------------------------------------------------------

test.describe("histórico na navegação do portal", () => {
  test("o destino aponta a rota, acende só nela e não se confunde com Agendamentos", async ({
    page,
    context,
  }) => {
    await openPortal(page, context);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/portal/appointments");

    const nav = page.getByRole("navigation", { name: "Navegação do portal" });
    const historico = nav.getByRole("link", { name: "Histórico" });
    const agendamentos = nav.getByRole("link", { name: "Agendamentos" });
    const inicio = nav.getByRole("link", { name: "Início" });

    await expect(nav.getByRole("link")).toHaveCount(4);
    await expect.soft(historico).toHaveAttribute("href", "/portal/history");
    // As duas rotas mostram passado; só a que está aberta pode estar acesa.
    await expect.soft(agendamentos).toHaveAttribute("aria-current", "page");
    await expect.soft(historico).not.toHaveAttribute("aria-current", "page");

    await historico.click();

    await expect(page).toHaveURL(/\/portal\/history$/);
    await expect(page.getByRole("heading", { name: "Meu histórico" })).toBeVisible();
    await expect.soft(historico).toHaveAttribute("aria-current", "page");
    await expect.soft(agendamentos).not.toHaveAttribute("aria-current", "page");
    await expect.soft(inicio).not.toHaveAttribute("aria-current", "page");
  });

  for (const width of [360, 375]) {
    test(`com ${width}px de largura os quatro rótulos cabem inteiros e dividem a barra por igual`, async ({
      page,
      context,
    }) => {
      await openPortal(page, context);
      await page.setViewportSize({ width, height: 780 });
      await page.goto(HISTORY_URL);

      const nav = page.getByRole("navigation", { name: "Navegação do portal" });
      const links = nav.getByRole("link");
      await expect(links).toHaveCount(4);

      const larguras: number[] = [];

      for (const label of ["Início", "Agendamentos", "Histórico", "Privacidade"]) {
        const link = nav.getByRole("link", { name: label });
        const box = (await link.boundingBox())!;

        // Nenhum destino pode ficar fora da tela do celular.
        expect.soft(box.x, label).toBeGreaterThanOrEqual(0);
        expect.soft(box.x + box.width, label).toBeLessThanOrEqual(width + 1);
        larguras.push(box.width);

        // Rótulo cortado por reticências deixa o destino ilegível.
        const rotulo = link.locator("span").filter({ hasText: label }).last();
        const cortado = await rotulo.evaluate((el) => el.scrollWidth > el.clientWidth + 1);
        expect.soft(cortado, label).toBe(false);
      }

      const menor = Math.min(...larguras);
      const maior = Math.max(...larguras);
      expect.soft(maior - menor).toBeLessThanOrEqual(1);
    });
  }
});
