import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { formatDuration } from "@/features/client-portal/lib/format";
import { seedAuth } from "./fixtures/auth";
import { mockProxy } from "./fixtures/proxy-mock";
import { PORTAL_NOW } from "./stub/fixtures";

// As horas esperadas nas asserções são as do fuso da clínica (UTC-4 em
// CLINIC_TIMEZONE), não as do offset -03:00 que as fixtures usam no payload
// nem as do dispositivo: é a clínica que manda no que o portal exibe.

const NOW = new Date(PORTAL_NOW);

const LIST_ROUTE = "GET api/v1/portal/appointments";

const BOOKING_HREF = "/portal/booking";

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

function scheduled(overrides: StubbedAppointment): StubbedAppointment {
  return {
    ends_at: new Date(new Date(overrides.starts_at).getTime() + 3_600_000).toISOString(),
    price: "150.00",
    procedure: { id: "p1", name: "Procedimento genérico", duration_minutes: 60 },
    professional: { id: "pro1", name: "Dra. E2E" },
    ...overrides,
  };
}

/** O portal é do cliente e depende de "agora": sessão e relógio antes de navegar. */
async function openPortal(page: Page, context: BrowserContext): Promise<void> {
  await seedAuth(context, { role: "client" });
  await page.clock.setFixedTime(NOW);
}

function card(page: Page) {
  return page.getByRole("article").filter({ hasText: "Próximo agendamento" });
}

// ---------------------------------------------------------------------------
// Home — o próximo agendamento em destaque
// ---------------------------------------------------------------------------

test.describe("home do portal do cliente", () => {
  test("o destaque traz procedimento, horário, duração, profissional e status, com o atalho de agendar", async ({
    page,
    context,
  }) => {
    await openPortal(page, context);
    await page.goto("/portal");

    await expect(page.getByRole("heading", { name: "Olá!" })).toBeVisible();

    // A fixture do cliente tem dois agendamentos futuros; o destaque é o de 20/08.
    const destaque = card(page);
    await expect(destaque).toBeVisible();
    await expect.soft(destaque).toContainText("Massagem Relaxante");
    await expect.soft(destaque).toContainText("20 de ago");
    await expect.soft(destaque).toContainText("às 08:00");
    await expect.soft(destaque).toContainText("30 min");
    await expect.soft(destaque).toContainText("Dra. E2E");
    await expect.soft(destaque).toContainText("Agendado");
    // O agendamento mais distante fica fora do destaque.
    await expect.soft(destaque).not.toContainText("Limpeza de Pele");

    const agendar = page.getByRole("link", { name: "Agendar outro procedimento" });
    await expect.soft(agendar).toBeVisible();
    await expect.soft(agendar).toHaveAttribute("href", BOOKING_HREF);

    // Preço é assunto do caixa da clínica, não desta tela.
    const conteudo = page.getByRole("main");
    await expect.soft(conteudo).not.toContainText("R$");
    await expect.soft(conteudo).not.toContainText("80,00");
    await expect.soft(conteudo).not.toContainText("80.00");
  });

  test("o destaque é o agendamento de pé mais próximo, não o primeiro da lista", async ({
    page,
    context,
  }) => {
    await openPortal(page, context);
    await mockProxy(page, {
      [LIST_ROUTE]: {
        body: listPage([
          scheduled({
            id: "distante",
            status: "confirmed",
            starts_at: hoursFromNow(120),
            procedure: { id: "p1", name: "Peeling Facial", duration_minutes: 60 },
          }),
          scheduled({
            id: "atendido",
            status: "completed",
            starts_at: hoursFromNow(1),
            procedure: { id: "p2", name: "Drenagem Linfática", duration_minutes: 60 },
          }),
          scheduled({
            id: "cancelado",
            status: "cancelled",
            starts_at: hoursFromNow(2),
            procedure: { id: "p3", name: "Microagulhamento", duration_minutes: 60 },
          }),
          scheduled({
            id: "proximo",
            status: "pending",
            starts_at: hoursFromNow(6),
            procedure: { id: "p4", name: "Limpeza de Pele", duration_minutes: 90 },
          }),
        ]),
      },
    });

    await page.goto("/portal");

    const destaque = card(page);
    await expect(destaque).toContainText("Limpeza de Pele");
    await expect.soft(destaque).toContainText("1h30");
    // Cancelado e atendido começam antes, mas não são compromissos do cliente.
    for (const fora of ["Peeling Facial", "Drenagem Linfática", "Microagulhamento"]) {
      await expect.soft(page.getByRole("main"), fora).not.toContainText(fora);
    }
  });

  test("o atendimento em curso segue no destaque, e o que já terminou não volta para ele", async ({
    page,
    context,
  }) => {
    await openPortal(page, context);
    await mockProxy(page, {
      [LIST_ROUTE]: {
        body: listPage([
          scheduled({
            id: "terminado",
            status: "in_progress",
            starts_at: hoursFromNow(-3),
            ends_at: hoursFromNow(-2),
            procedure: { id: "p1", name: "Peeling Facial", duration_minutes: 60 },
          }),
          scheduled({
            id: "emCurso",
            status: "in_progress",
            starts_at: hoursFromNow(-1),
            ends_at: hoursFromNow(1),
            procedure: { id: "p2", name: "Massagem Relaxante", duration_minutes: 120 },
          }),
          scheduled({
            id: "depois",
            status: "confirmed",
            starts_at: hoursFromNow(5),
            procedure: { id: "p3", name: "Limpeza de Pele", duration_minutes: 60 },
          }),
        ]),
      },
    });

    await page.goto("/portal");

    const destaque = card(page);
    await expect(destaque).toContainText("Massagem Relaxante");
    await expect.soft(destaque).toContainText("Em andamento");
    await expect.soft(destaque).toContainText("2h");
    await expect.soft(page.getByRole("main")).not.toContainText("Peeling Facial");
    await expect.soft(page.getByRole("main")).not.toContainText("Limpeza de Pele");
  });

  test("agendamento sem procedimento, duração ou profissional ainda mostra data e hora", async ({
    page,
    context,
  }) => {
    await openPortal(page, context);
    await mockProxy(page, {
      [LIST_ROUTE]: {
        body: listPage([
          {
            id: "magro",
            status: "confirmed",
            starts_at: "2026-08-21T14:30:00-03:00",
            ends_at: null,
            price: null,
            procedure: null,
            professional: null,
          },
        ]),
      },
    });

    await page.goto("/portal");

    const destaque = card(page);
    await expect(destaque).toContainText("21 de ago");
    await expect.soft(destaque).toContainText("às 13:30");
    await expect.soft(destaque).toContainText("Procedimento");
    await expect.soft(destaque).toContainText("Confirmado");
    // Sem dado não se inventa rótulo vazio nem duração de zero minuto.
    await expect.soft(destaque).not.toContainText("min");
    await expect.soft(destaque).not.toContainText("Dra.");
  });

  test("sem nada de pé a home mostra o estado vazio com o atalho de agendar", async ({
    page,
    context,
  }) => {
    await openPortal(page, context);
    await mockProxy(page, {
      [LIST_ROUTE]: {
        body: listPage([
          scheduled({ id: "cancelado", status: "cancelled", starts_at: hoursFromNow(4) }),
          scheduled({ id: "atendido", status: "completed", starts_at: hoursFromNow(8) }),
        ]),
      },
    });

    await page.goto("/portal");

    await expect(page.getByText("Você não tem agendamentos marcados")).toBeVisible();
    await expect
      .soft(page.getByText("Quando você agendar um procedimento, ele aparece aqui."))
      .toBeVisible();
    await expect.soft(card(page)).toHaveCount(0);

    const agendar = page.getByRole("link", { name: "Agendar procedimento" });
    await expect.soft(agendar).toBeVisible();
    await expect.soft(agendar).toHaveAttribute("href", BOOKING_HREF);

    // Cliente novo, sem nenhum agendamento na conta: mesma tela, mesmo atalho.
    await mockProxy(page, { [LIST_ROUTE]: { body: listPage([]) } });
    await page.reload();

    await expect(page.getByText("Você não tem agendamentos marcados")).toBeVisible();
    await expect
      .soft(page.getByRole("link", { name: "Agendar procedimento" }))
      .toHaveAttribute("href", BOOKING_HREF);
  });

  test("falha ao carregar avisa do erro em vez de dizer que não há agendamento, e o botão de tentar de novo traz o destaque", async ({
    page,
    context,
  }) => {
    await openPortal(page, context);
    await mockProxy(page, {
      [LIST_ROUTE]: { status: 500, body: { error: true, code: "SERVER_ERROR", message: "boom" } },
    });

    await page.goto("/portal");

    await expect(
      page.getByText("Não foi possível carregar seu próximo agendamento"),
    ).toBeVisible();
    await expect.soft(page.getByText("Verifique a conexão e tente de novo.")).toBeVisible();
    await expect.soft(card(page)).toHaveCount(0);
    // Erro não é ausência: dizer "você não tem agendamentos" faria o cliente
    // achar que perdeu a marcação e ligar para a clínica.
    await expect.soft(page.getByText("Você não tem agendamentos marcados")).toHaveCount(0);
    await expect.soft(page.getByRole("heading", { name: "Olá!" })).toBeVisible();

    // Sem uma saída dali o cliente só teria a recarga da página inteira.
    await mockProxy(page, {
      [LIST_ROUTE]: {
        body: listPage([
          scheduled({ id: "a1", status: "confirmed", starts_at: hoursFromNow(30) }),
        ]),
      },
    });
    await page.getByRole("button", { name: "Tentar novamente" }).click();

    await expect(card(page)).toBeVisible();
    await expect
      .soft(page.getByText("Não foi possível carregar seu próximo agendamento"))
      .toHaveCount(0);
    await expect.soft(page.getByRole("button", { name: "Tentar novamente" })).toHaveCount(0);
  });
});

// ---------------------------------------------------------------------------
// Duração no vocabulário do cliente
// ---------------------------------------------------------------------------

test.describe("duração exibida no destaque", () => {
  test("minutos abaixo de uma hora, horas cheias e horas quebradas, e ausência quando não há duração", async () => {
    expect.soft(formatDuration(30)).toBe("30 min");
    expect.soft(formatDuration(59)).toBe("59 min");
    expect.soft(formatDuration(60)).toBe("1h");
    expect.soft(formatDuration(90)).toBe("1h30");
    expect.soft(formatDuration(65)).toBe("1h05");
    expect.soft(formatDuration(120)).toBe("2h");
    expect.soft(formatDuration(145)).toBe("2h25");

    // Sem duração não há linha para exibir — nem "0 min".
    expect.soft(formatDuration(null)).toBeNull();
    expect.soft(formatDuration(0)).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Navegação do portal — mobile-first
// ---------------------------------------------------------------------------

test.describe("navegação do portal", () => {
  test("a barra oferece só os destinos do cliente e marca o que está aberto", async ({
    page,
    context,
  }) => {
    await openPortal(page, context);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/portal");

    const nav = page.getByRole("navigation", { name: "Navegação do portal" });
    const inicio = nav.getByRole("link", { name: "Início" });
    const agendamentos = nav.getByRole("link", { name: "Agendamentos" });
    const privacidade = nav.getByRole("link", { name: "Privacidade" });

    await expect(nav.getByRole("link")).toHaveCount(4);
    await expect.soft(agendamentos).toHaveAttribute("href", "/portal/appointments");
    await expect.soft(inicio).toHaveAttribute("aria-current", "page");
    await expect.soft(privacidade).not.toHaveAttribute("aria-current", "page");
    // Agenda, financeiro e prontuário são da clínica, não do cliente.
    for (const interno of ["Agenda", "Financeiro", "Prontuários", "Configurações"]) {
      await expect
        .soft(nav.getByRole("link", { name: interno, exact: true }), interno)
        .toHaveCount(0);
    }

    await privacidade.click();

    await expect(page).toHaveURL(/\/portal\/privacy$/);
    await expect(page.getByRole("heading", { name: "Privacidade / Meus dados" })).toBeVisible();
    await expect.soft(privacidade).toHaveAttribute("aria-current", "page");
    // A raiz do portal casaria por prefixo com toda sub-rota e ficaria acesa
    // em todas elas — dois destinos marcados não indicam destino nenhum.
    await expect.soft(inicio).not.toHaveAttribute("aria-current", "page");

    await agendamentos.click();

    await expect(page).toHaveURL(/\/portal\/appointments$/);
    await expect(page.getByRole("heading", { name: "Meus agendamentos" })).toBeVisible();
    await expect.soft(agendamentos).toHaveAttribute("aria-current", "page");
    await expect.soft(privacidade).not.toHaveAttribute("aria-current", "page");

    await inicio.click();

    await expect(page).toHaveURL(/\/portal$/);
    await expect.soft(inicio).toHaveAttribute("aria-current", "page");
    await expect.soft(privacidade).not.toHaveAttribute("aria-current", "page");
  });

  test("no celular a barra fica encostada no rodapé, e na tela larga sobe para cima do conteúdo", async ({
    page,
    context,
  }) => {
    await openPortal(page, context);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/portal");

    const nav = page.getByRole("navigation", { name: "Navegação do portal" });
    const main = page.getByRole("main");

    await expect(nav).toBeVisible();
    const mobileNav = (await nav.boundingBox())!;
    const mobileMain = (await main.boundingBox())!;

    // Ao alcance do polegar: a barra encosta na base da janela, abaixo do conteúdo.
    expect.soft(Math.abs(mobileNav.y + mobileNav.height - 844)).toBeLessThanOrEqual(1);
    expect.soft(mobileNav.y).toBeGreaterThan(mobileMain.y);
    // E o conteúdo não termina embaixo da barra.
    expect.soft(mobileMain.y + mobileMain.height).toBeLessThanOrEqual(mobileNav.y);

    await page.setViewportSize({ width: 1280, height: 800 });

    const wideNav = (await nav.boundingBox())!;
    const wideMain = (await main.boundingBox())!;

    // Com espaço de sobra a barra deixa de disputar o rodapé com o polegar.
    expect.soft(wideNav.y + wideNav.height).toBeLessThanOrEqual(wideMain.y);
    expect(wideNav.y + wideNav.height).toBeLessThan(800);
  });
});
