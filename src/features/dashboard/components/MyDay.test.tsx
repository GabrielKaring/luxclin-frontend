import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { QueryClientProvider, focusManager } from "@tanstack/react-query";
import { ClinicBillingProvider } from "@/shared/providers/clinic-billing-provider";
import { type FakeRoute, mockFetch } from "../../../../tests/support/fetch";
import { createTestQueryClient, renderWithProviders } from "../../../../tests/support/render";
import { MyDay } from "./MyDay";

const NOW = "2026-10-27T14:00:00Z";
const TODAY_AGENDA = "/api/proxy/api/v1/appointments?date=2026-10-27";
const TIME_ZONE = "America/Sao_Paulo";

function visit(id: string, status: string, startsAt: string, patient: string) {
  const endsAt = new Date(new Date(startsAt).getTime() + 30 * 60_000).toISOString();

  return {
    id,
    status,
    starts_at: startsAt,
    ends_at: endsAt,
    notes: null,
    review_reason: null,
    client_id: `c-${id}`,
    professional_id: "p1",
    procedure_id: "pr1",
    room_id: "r1",
    equipment_ids: [],
    client: { id: `c-${id}`, name: patient },
    professional: { id: "p1", name: "Ana" },
    procedure: { id: "pr1", name: "Limpeza de pele", duration_minutes: 30 },
    room: { id: "r1", name: "Sala 2" },
    created_at: "2026-10-20T10:00:00Z",
  };
}

const MONTH: FakeRoute = {
  path: "/api/proxy/api/v1/dashboard/professional",
  body: {
    data: {
      today: { date: "2026-10-27", total: 0, by_status: {}, comparison: null, occupancy: null, revenue: null },
      upcoming: [],
      month: { period: "2026-10", procedures_completed: 17, comparison: null },
    },
  },
};

function agenda(visits: unknown[], status = 200): FakeRoute {
  return { path: TODAY_AGENDA, status, body: status === 200 ? { data: visits } : visits[0] };
}

function renderMyDay() {
  return renderWithProviders(
    <ClinicBillingProvider billing={{ canManage: false, contactName: "Emiliano" }}>
      <MyDay greeting="Bom dia, Ana" today="Terça, 27 de outubro" timeZone={TIME_ZONE} />
    </ClinicBillingProvider>,
  );
}

function groupTitles() {
  return screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent);
}

function patientsUnder(title: string, patients: string[]) {
  const section = screen.getByRole("heading", { level: 2, name: title }).closest("section");
  const text = section?.textContent ?? "";

  return patients.filter((name) => text.includes(name)).sort((a, b) => text.indexOf(a) - text.indexOf(b));
}

function cardOf(patient: string) {
  return screen.getByText(patient).closest<HTMLElement>(".rounded-control") as HTMLElement;
}

beforeEach(() => {
  jest.useFakeTimers({ doNotFake: ["setTimeout", "clearTimeout", "setImmediate", "queueMicrotask", "nextTick"] });
  jest.setSystemTime(new Date(NOW));
});

afterEach(() => jest.useRealTimers());

describe("Meu dia", () => {
  it("agrupa em atendimento, a seguir, concluídos e faltas e cancelados, nessa ordem, cada grupo por horário", async () => {
    mockFetch([
      agenda([
        visit("a1", "cancelled", "2026-10-27T17:00:00Z", "Carla"),
        visit("a2", "confirmed", "2026-10-27T15:00:00Z", "Débora"),
        visit("a3", "completed", "2026-10-27T12:00:00Z", "Elisa"),
        visit("a4", "in_progress", "2026-10-27T13:30:00Z", "Fabiana"),
        visit("a5", "scheduled", "2026-10-27T13:00:00Z", "Gabriela"),
        visit("a6", "no_show", "2026-10-27T11:00:00Z", "Helena"),
        visit("a7", "confirmed", "2026-10-27T12:30:00Z", "Íris"),
        visit("a8", "completed", "2026-10-27T11:30:00Z", "Joana"),
      ]),
      MONTH,
    ]);

    renderMyDay();

    await screen.findByText("Fabiana");
    expect(groupTitles()).toEqual(["Em atendimento", "A seguir", "Concluídos", "Faltas e cancelados (2)"]);
    expect(patientsUnder("A seguir", ["Débora", "Gabriela", "Íris"])).toEqual(["Íris", "Gabriela", "Débora"]);
    expect(patientsUnder("Concluídos", ["Elisa", "Joana"])).toEqual(["Joana", "Elisa"]);

    const missed = screen.getByRole("button", { name: "Faltas e cancelados (2)" });
    expect(missed).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("Helena")).not.toBeInTheDocument();

    fireEvent.click(missed);

    expect(missed).toHaveAttribute("aria-expanded", "true");
    expect(patientsUnder("Faltas e cancelados (2)", ["Carla", "Helena"])).toEqual(["Helena", "Carla"]);
  });

  it("mostra no cartão início, fim, paciente, procedimento, sala e status, com o selo Atrasado só no agendado ou confirmado que já devia ter começado, sem os grupos vazios", async () => {
    mockFetch([
      agenda([
        visit("a1", "scheduled", "2026-10-27T13:00:00Z", "Gabriela"),
        visit("a2", "confirmed", "2026-10-27T13:15:00Z", "Íris"),
        visit("a3", "confirmed", "2026-10-27T15:00:00Z", "Débora"),
        visit("a4", "in_progress", "2026-10-27T13:30:00Z", "Fabiana"),
      ]),
      MONTH,
    ]);

    renderMyDay();

    await screen.findByText("Gabriela");
    const late = cardOf("Gabriela");
    expect(late).toHaveTextContent("10:00");
    expect(late).toHaveTextContent("até 10:30");
    expect(late).toHaveTextContent("Limpeza de pele");
    expect(late).toHaveTextContent("Sala 2");
    expect(late).toHaveTextContent("Pendente");
    expect(within(late).getByText("Atrasado")).toBeInTheDocument();

    expect(within(cardOf("Íris")).getByText("Atrasado")).toBeInTheDocument();
    expect(within(cardOf("Débora")).queryByText("Atrasado")).not.toBeInTheDocument();
    expect(within(cardOf("Fabiana")).queryByText("Atrasado")).not.toBeInTheDocument();
    expect(groupTitles()).toEqual(["Em atendimento", "A seguir"]);
  });

  it("no dia sem atendimentos avisa que não há nenhum, leva à agenda e mantém os procedimentos no mês", async () => {
    mockFetch([agenda([]), MONTH]);

    renderMyDay();

    expect(await screen.findByText("Nenhum atendimento seu hoje.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ver minha agenda" })).toHaveAttribute("href", "/appointments");
    expect(await screen.findByText("Procedimentos no mês")).toBeInTheDocument();
    expect(screen.getByText("17")).toBeInTheDocument();
  });

  it("mostra o esqueleto enquanto a lista do dia carrega", () => {
    globalThis.fetch = jest.fn(() => new Promise<Response>(() => {})) as typeof fetch;

    renderMyDay();

    expect(screen.getByRole("status")).toHaveTextContent("Carregando o seu dia");
  });

  it("na falha avisa que não carregou o dia e a nova tentativa traz a lista", async () => {
    let fails = true;
    mockFetch([
      {
        path: TODAY_AGENDA,
        status: 500,
        body: { error: true, code: "SERVER_ERROR", message: "Erro interno." },
      },
      MONTH,
    ]);
    const failing = globalThis.fetch;
    mockFetch([agenda([visit("a1", "confirmed", "2026-10-27T15:00:00Z", "Débora")]), MONTH]);
    const recovered = globalThis.fetch;
    globalThis.fetch = jest.fn((input: RequestInfo | URL, init?: RequestInit) =>
      (fails ? failing : recovered)(input, init),
    ) as typeof fetch;

    renderMyDay();

    expect(
      await screen.findByText("Não foi possível carregar o seu dia", undefined, { timeout: 3_000 }),
    ).toBeInTheDocument();

    fails = false;
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));

    expect(await screen.findByText("Débora")).toBeInTheDocument();
  });

  it.each([
    ["perfil sem permissão", { code: "FORBIDDEN", message: "Acesso negado." }, "Sem permissão de acesso"],
    [
      "recurso fora do plano",
      { code: "PLAN_UPGRADE_REQUIRED", message: "Fora do plano.", module: "appointments", required_plan: "profissional" },
      "Disponível no plano Profissional",
    ],
    ["clínica bloqueada", { code: "CLINIC_ACCESS_BLOCKED", message: "Bloqueada." }, "O acesso da clínica está bloqueado"],
  ])("com 403 de %s mostra o aviso correspondente no lugar da lista", async (_, body, shown) => {
    mockFetch([agenda([{ error: true, ...body }], 403), MONTH]);

    renderMyDay();

    expect(await screen.findByText(shown)).toBeInTheDocument();
    expect(screen.queryByText("Não foi possível carregar o seu dia")).not.toBeInTheDocument();
  });

  it("refaz a lista a cada minuto e ao voltar para a aba, mesmo com os dados ainda frescos", async () => {
    const responses = [
      [visit("a1", "confirmed", "2026-10-27T15:00:00Z", "Débora")],
      [visit("a2", "confirmed", "2026-10-27T15:30:00Z", "Lívia")],
      [visit("a3", "confirmed", "2026-10-27T16:00:00Z", "Marta")],
    ];
    let served = 0;
    mockFetch([{ path: TODAY_AGENDA, body: () => ({ data: responses[served++] ?? [] }) }, MONTH]);
    const client = createTestQueryClient();
    client.setDefaultOptions({ queries: { retry: false, staleTime: 60_000 } });

    render(
      <QueryClientProvider client={client}>
        <MyDay greeting="Bom dia, Ana" today="Terça, 27 de outubro" timeZone={TIME_ZONE} />
      </QueryClientProvider>,
    );

    await screen.findByText("Débora");

    await act(async () => {
      jest.advanceTimersByTime(60_000);
    });
    expect(await screen.findByText("Lívia")).toBeInTheDocument();

    act(() => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });
    expect(await screen.findByText("Marta")).toBeInTheDocument();
    focusManager.setFocused(undefined);
  });
});
