import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClientProvider, focusManager } from "@tanstack/react-query";
import { toast } from "sonner";
import { ClinicBillingProvider } from "@/shared/providers/clinic-billing-provider";
import { type FakeRoute, mockFetch } from "../../../../tests/support/fetch";
import { createTestQueryClient, renderWithProviders } from "../../../../tests/support/render";
import { MyDay } from "./MyDay";

const mockPush = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), refresh: jest.fn(), back: jest.fn(), prefetch: jest.fn() }),
}));

jest.mock("sonner", () => ({
  toast: { success: jest.fn(), info: jest.fn(), warning: jest.fn(), error: jest.fn() },
}));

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

function professionalDashboard(
  commission: Record<string, unknown> = {},
  monthCommission: Record<string, unknown> = {},
): FakeRoute {
  return {
    path: "/api/proxy/api/v1/dashboard/professional",
    body: {
      data: {
        today: { date: "2026-10-27", total: 0, by_status: {}, comparison: null, occupancy: null, revenue: null, ...commission },
        month: { period: "2026-10", procedures_completed: 17, comparison: null, ...monthCommission },
      },
    },
  };
}

const MONTH = professionalDashboard();
const ALL_CLEAR = "Todos os atendimentos de hoje estão finalizados";

function agenda(visits: unknown[], status = 200): FakeRoute {
  return { path: TODAY_AGENDA, status, body: status === 200 ? { data: visits } : visits[0] };
}

const PROFESSIONAL = ["appointments.view-own", "appointments.check-in", "medical-records.view"];

function renderMyDay(permissions: string[] = PROFESSIONAL) {
  return renderWithProviders(
    <ClinicBillingProvider billing={{ canManage: false, contactName: "Emiliano" }}>
      <MyDay greeting="Bom dia, Ana" today="Terça, 27 de outubro" professionalId="p1" timeZone={TIME_ZONE} />
    </ClinicBillingProvider>,
    { permissions },
  );
}

function commissionPlaceholder(container: HTMLElement) {
  return container.querySelector(".text-stat .lux-shimmer");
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
  const inList = screen.getAllByText(patient).find((name) => !name.closest("section[aria-label]"));

  return inList?.closest<HTMLElement>(".rounded-control") as HTMLElement;
}

function findCard(patient: string) {
  return waitFor(() => {
    const card = cardOf(patient);
    expect(card).toBeInTheDocument();
    return card;
  });
}

const REAL_TIMERS = ["setTimeout", "clearTimeout", "setImmediate", "queueMicrotask", "nextTick"] as const;

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers({ doNotFake: [...REAL_TIMERS] });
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

    await screen.findByRole("heading", { level: 2, name: "Em atendimento" });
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

    await screen.findByRole("heading", { level: 2, name: "Em atendimento" });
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
    expect(screen.queryByText(ALL_CLEAR)).not.toBeInTheDocument();
  });

  it.each([
    ["150.00", "R$ 150,00 em comissão hoje"],
    ["0.00", "R$ 0,00 em comissão hoje"],
  ])("com comissão do dia %s mostra quanto ela soma", async (amount, shown) => {
    mockFetch([
      agenda([visit("a1", "confirmed", "2026-10-27T15:00:00Z", "Débora")]),
      professionalDashboard({ commission_amount: amount }),
    ]);

    renderMyDay();

    expect((await screen.findByText("em comissão hoje")).closest("p")).toHaveTextContent(shown);
  });

  it.each([
    ["1250.00", "outubro de 2026 · Comissão do mês até agora: R$ 1.250,00"],
    ["0.00", "outubro de 2026 · Comissão do mês até agora: R$ 0,00"],
    [null, "outubro de 2026"],
  ])("com comissão do mês %p o cartão de procedimentos no mês mostra %p", async (amount, shown) => {
    mockFetch([agenda([]), professionalDashboard({}, { commission_amount: amount })]);

    renderMyDay();

    const card = (await screen.findByText("Procedimentos no mês")).parentElement!;
    expect(within(card).getByText(shown)).toBeInTheDocument();
  });

  it("reserva o lugar do valor da comissão enquanto os indicadores carregam", async () => {
    mockFetch([agenda([visit("a1", "confirmed", "2026-10-27T15:00:00Z", "Débora")])]);
    const answered = globalThis.fetch;
    globalThis.fetch = jest.fn((input: RequestInfo | URL, init?: RequestInit) =>
      String(input).includes("/dashboard/professional") ? new Promise<Response>(() => {}) : answered(input, init),
    ) as typeof fetch;

    const { container } = renderMyDay();

    await findCard("Débora");
    expect(commissionPlaceholder(container)).toBeInTheDocument();
  });

  it.each([
    ["nula", professionalDashboard({ commission_amount: null })],
    ["ausente", MONTH],
  ])("com comissão do dia %s não há bloco de comissão nem lugar reservado para ele", async (_, dashboard) => {
    mockFetch([agenda([visit("a1", "confirmed", "2026-10-27T15:00:00Z", "Débora")]), dashboard]);

    const { container } = renderMyDay();

    await screen.findByText("Procedimentos no mês");
    await findCard("Débora");
    expect(screen.queryByText(/em comissão hoje/)).not.toBeInTheDocument();
    expect(commissionPlaceholder(container)).toBeNull();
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

    expect(await findCard("Débora")).toBeInTheDocument();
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
        <MyDay greeting="Bom dia, Ana" today="Terça, 27 de outubro" professionalId="p1" timeZone={TIME_ZONE} />
      </QueryClientProvider>,
    );

    await findCard("Débora");

    await act(async () => {
      jest.advanceTimersByTime(60_000);
    });
    expect(await findCard("Lívia")).toBeInTheDocument();

    act(() => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });
    expect(await findCard("Marta")).toBeInTheDocument();
    focusManager.setFocused(undefined);
  });

  it("ao passar da meia-noite a data do topo vira para o dia novo junto com a lista", async () => {
    jest.setSystemTime(new Date("2026-10-28T02:59:30Z"));
    mockFetch([
      agenda([visit("a1", "confirmed", "2026-10-27T22:00:00Z", "Débora")]),
      { path: "/api/proxy/api/v1/appointments?date=2026-10-28", body: { data: [visit("a2", "confirmed", "2026-10-28T13:00:00Z", "Lívia")] } },
      MONTH,
    ]);

    renderMyDay();

    await findCard("Débora");
    expect(screen.getByText("Terça-feira, 27 de outubro · 1 atendimento hoje")).toBeInTheDocument();

    await act(async () => {
      jest.advanceTimersByTime(60_000);
    });

    expect(await findCard("Lívia")).toBeInTheDocument();
    expect(screen.getByText("Quarta-feira, 28 de outubro · 1 atendimento hoje")).toBeInTheDocument();
  });
});

describe("ações do Meu dia", () => {
  it("Iniciar atendimento faz um único check-in mesmo com dois toques e, aceito, abre a tela de atendimento", async () => {
    jest.useFakeTimers({ doNotFake: [...REAL_TIMERS, "setInterval", "clearInterval"] }).setSystemTime(new Date(NOW));
    const calls = mockFetch([
      agenda([visit("a1", "confirmed", "2026-10-27T15:00:00Z", "Débora")]),
      MONTH,
      { method: "PATCH", path: "/api/proxy/api/v1/appointments/a1/check-in", body: { data: {} } },
    ]);

    renderMyDay();

    const start = within(await findCard("Débora")).getByRole("button", { name: "Iniciar atendimento" });
    fireEvent.click(start);
    fireEvent.click(start);

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/appointments/a1/session"));
    expect(calls.filter((call) => call.method === "PATCH")).toHaveLength(1);
    expect(mockPush).toHaveBeenCalledTimes(1);
  });

  it("sem ver prontuário, Iniciar atendimento faz o check-in, fica no Meu dia com a lista recarregada e libera os botões", async () => {
    const responses = [
      [visit("a1", "confirmed", "2026-10-27T15:00:00Z", "Débora"), visit("a2", "confirmed", "2026-10-27T15:30:00Z", "Lívia")],
      [visit("a1", "in_progress", "2026-10-27T15:00:00Z", "Débora"), visit("a2", "confirmed", "2026-10-27T15:30:00Z", "Lívia")],
    ];
    let served = 0;
    const calls = mockFetch([
      { path: TODAY_AGENDA, body: () => ({ data: responses[Math.min(served++, 1)] }) },
      MONTH,
      { method: "PATCH", path: "/api/proxy/api/v1/appointments/a1/check-in", body: { data: {} } },
    ]);

    renderMyDay(["appointments.view-own", "appointments.check-in"]);

    fireEvent.click(within(await findCard("Débora")).getByRole("button", { name: "Iniciar atendimento" }));
    const next = within(cardOf("Lívia")).getByRole("button", { name: "Iniciar atendimento" });
    expect(next).toBeDisabled();

    await screen.findByRole("heading", { level: 2, name: "Em atendimento" });
    await waitFor(() => expect(next).toBeEnabled());
    expect(toast.success).toHaveBeenCalledWith("Atendimento iniciado.");
    expect(calls.filter((call) => call.method === "PATCH")).toHaveLength(1);
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("em atendimento continua e concluído abre o registro, ambos pela tela de atendimento; falta e cancelado ficam sem ação", async () => {
    mockFetch([
      agenda([
        visit("a1", "in_progress", "2026-10-27T13:30:00Z", "Fabiana"),
        visit("a2", "completed", "2026-10-27T12:00:00Z", "Elisa"),
        visit("a3", "cancelled", "2026-10-27T17:00:00Z", "Carla"),
        visit("a4", "no_show", "2026-10-27T11:00:00Z", "Helena"),
      ]),
      MONTH,
    ]);

    renderMyDay();

    expect(within(await findCard("Fabiana")).getByRole("link", { name: "Continuar atendimento" })).toHaveAttribute(
      "href",
      "/appointments/a1/session",
    );
    expect(within(cardOf("Elisa")).getByRole("link", { name: "Ver registro" })).toHaveAttribute(
      "href",
      "/appointments/a2/session",
    );

    fireEvent.click(screen.getByRole("button", { name: "Faltas e cancelados (2)" }));

    for (const patient of ["Carla", "Helena"]) {
      expect(within(cardOf(patient)).queryByRole("link")).not.toBeInTheDocument();
      expect(within(cardOf(patient)).queryByRole("button")).not.toBeInTheDocument();
    }
  });

  it.each([
    [
      "422 de status desatualizado mostra a mensagem da API",
      422,
      { error: true, code: "VALIDATION_ERROR", message: "Dados inválidos.", details: { status: ["Este atendimento já foi iniciado."] } },
      "Este atendimento já foi iniciado.",
    ],
    [
      "404 avisa que o atendimento saiu da agenda",
      404,
      { error: true, code: "NOT_FOUND", message: "Agendamento não encontrado." },
      "Este atendimento não está mais na sua agenda.",
    ],
  ])("no check-in, o %s, refaz a lista e não navega", async (_, status, body, shown) => {
    const responses = [
      [visit("a1", "confirmed", "2026-10-27T15:00:00Z", "Débora")],
      [visit("a2", "confirmed", "2026-10-27T15:30:00Z", "Lívia")],
    ];
    let served = 0;
    mockFetch([
      { path: TODAY_AGENDA, body: () => ({ data: responses[served++] ?? [] }) },
      MONTH,
      { method: "PATCH", path: "/api/proxy/api/v1/appointments/a1/check-in", status, body },
    ]);

    renderMyDay();

    fireEvent.click(within(await findCard("Débora")).getByRole("button", { name: "Iniciar atendimento" }));

    expect(await findCard("Lívia")).toBeInTheDocument();
    expect(toast.error).toHaveBeenCalledWith(shown);
    expect(mockPush).not.toHaveBeenCalled();
  });

  it.each([
    [
      "Agora, com o atendimento em andamento mais antigo",
      [
        visit("a1", "scheduled", "2026-10-27T11:00:00Z", "Gabriela"),
        visit("a2", "in_progress", "2026-10-27T13:30:00Z", "Fabiana"),
        visit("a3", "in_progress", "2026-10-27T12:00:00Z", "Elisa"),
      ],
      "Atendimento atual",
      "Agora",
      "Elisa",
    ],
    [
      "A seguir, sem atendimento em andamento, com o primeiro agendado ou confirmado mesmo atrasado",
      [
        visit("a1", "confirmed", "2026-10-27T15:00:00Z", "Débora"),
        visit("a2", "completed", "2026-10-27T11:00:00Z", "Joana"),
        visit("a3", "scheduled", "2026-10-27T13:00:00Z", "Gabriela"),
      ],
      "Próximo atendimento",
      "A seguir",
      "Gabriela",
    ],
  ])("o destaque do topo é %s", async (_, visits, region, eyebrow, patient) => {
    mockFetch([agenda(visits), MONTH]);

    renderMyDay();

    await screen.findByRole("heading", { level: 2, name: "A seguir" });
    const hero = screen.getByRole("region", { name: region });
    expect(within(hero).getByText(eyebrow)).toBeInTheDocument();
    expect(hero).toHaveTextContent(patient);
    expect(screen.getAllByRole("region")).toHaveLength(1);
    expect(screen.queryByText(ALL_CLEAR)).not.toBeInTheDocument();
  });

  it("sem atendimento em andamento, agendado ou confirmado, o topo diz que está tudo finalizado com os concluídos e a comissão, e a lista continua abaixo", async () => {
    mockFetch([
      agenda([
        visit("a1", "completed", "2026-10-27T12:00:00Z", "Elisa"),
        visit("a2", "completed", "2026-10-27T13:00:00Z", "Joana"),
        visit("a3", "cancelled", "2026-10-27T17:00:00Z", "Carla"),
      ]),
      professionalDashboard({ commission_amount: "150.00" }),
    ]);

    renderMyDay();

    expect(await screen.findByText("atendimentos concluídos · R$ 150,00 em comissão hoje")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: ALL_CLEAR })).toBeInTheDocument();
    expect(screen.getByText("2")).toBeInTheDocument();
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
    expect(patientsUnder("Concluídos", ["Elisa", "Joana"])).toEqual(["Elisa", "Joana"]);
  });

  it("dia só com faltas e cancelados não diz que está tudo finalizado nem tem destaque no topo, só a lista", async () => {
    mockFetch([
      agenda([
        visit("a1", "cancelled", "2026-10-27T17:00:00Z", "Carla"),
        visit("a2", "no_show", "2026-10-27T11:00:00Z", "Helena"),
      ]),
      MONTH,
    ]);

    renderMyDay();

    expect(await screen.findByRole("button", { name: "Faltas e cancelados (2)" })).toBeInTheDocument();
    expect(screen.queryByText(ALL_CLEAR)).not.toBeInTheDocument();
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
  });

  it("se os indicadores não carregam, avisa no lugar da comissão e do mês com tentar de novo; a lista e o tudo finalizado seguem", async () => {
    mockFetch([
      agenda([visit("a1", "completed", "2026-10-27T12:00:00Z", "Elisa")]),
      {
        path: "/api/proxy/api/v1/dashboard/professional",
        status: 500,
        body: { error: true, code: "SERVER_ERROR", message: "Erro interno." },
      },
    ]);

    renderMyDay();

    expect(
      await screen.findByText("Não foi possível carregar os seus números de hoje e do mês.", undefined, {
        timeout: 3_000,
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tentar novamente" })).toBeInTheDocument();
    expect(await findCard("Elisa")).toBeInTheDocument();
    expect(screen.getByText(ALL_CLEAR)).toBeInTheDocument();
    expect(screen.getByText("atendimento concluído")).toBeInTheDocument();
    expect(screen.queryByText(/em comissão hoje/)).not.toBeInTheDocument();
    expect(screen.queryByText("Procedimentos no mês")).not.toBeInTheDocument();
  });

  it.each([
    [
      "check-in, não há Iniciar atendimento",
      ["appointments.view-own", "medical-records.view"],
      ["Iniciar atendimento"],
      "Continuar atendimento",
    ],
    [
      "ver prontuário, não há Continuar atendimento nem Ver registro",
      ["appointments.view-own", "appointments.check-in"],
      ["Continuar atendimento", "Ver registro"],
      "Iniciar atendimento",
    ],
  ])("sem a permissão de %s", async (_, permissions, absent, present) => {
    mockFetch([
      agenda([
        visit("a1", "confirmed", "2026-10-27T15:00:00Z", "Débora"),
        visit("a2", "in_progress", "2026-10-27T13:30:00Z", "Fabiana"),
        visit("a3", "completed", "2026-10-27T12:00:00Z", "Elisa"),
      ]),
      MONTH,
    ]);

    renderMyDay(permissions);

    await findCard("Elisa");
    expect(screen.getAllByText(present).length).toBeGreaterThan(0);
    for (const label of absent) expect(screen.queryByText(label)).not.toBeInTheDocument();
  });
});

describe("atendimentos não finalizados no Meu dia", () => {
  it("quem registra prontuário vê quantos atendimentos iniciou sem finalizar, cada um com data, hora, paciente e procedimento levando à tela de atendimento", async () => {
    mockFetch([
      agenda([]),
      MONTH,
      {
        path: "/api/proxy/api/v1/appointments/unfinished",
        body: {
          data: [
            visit("u1", "in_progress", "2026-10-26T13:00:00Z", "Rita"),
            visit("u2", "in_progress", "2026-10-25T18:30:00Z", "Sônia"),
            visit("u3", "in_progress", "2026-10-24T12:00:00Z", "Tereza"),
          ],
          meta: { total: 3 },
        },
      },
    ]);

    renderMyDay([...PROFESSIONAL, "medical-records.create"]);

    const notice = await screen.findByRole("region", {
      name: "Você tem 3 atendimentos iniciados e não finalizados. Sem finalizar, a comissão não é lançada.",
    });
    const first = within(notice).getByRole("link", { name: /Rita/ });
    expect(first).toHaveTextContent("26/10/2026, 10:00");
    expect(first).toHaveTextContent("Rita · Limpeza de pele");
    expect(first).not.toHaveTextContent("Ana");
    expect(first).toHaveAttribute("href", "/appointments/u1/session");
    expect(within(notice).getAllByRole("link")).toHaveLength(3);
  });
});
