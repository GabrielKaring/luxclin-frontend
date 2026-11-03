import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { type FakeRoute, fakeResponse, mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { numberedRooms, roomId, serveRooms, type RecordedCall } from "../../../../tests/support/rooms";
import { toast } from "sonner";
import { ClinicBillingProvider } from "@/shared/providers/clinic-billing-provider";
import { AgendaView } from "./AgendaView";

const mockReplace = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace, push: jest.fn(), refresh: jest.fn(), back: jest.fn(), prefetch: jest.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/appointments",
}));

jest.mock("sonner", () => ({
  toast: { success: jest.fn(), info: jest.fn(), warning: jest.fn(), error: jest.fn() },
}));

const RECEPTION = { id: "u-recepcao", name: "Rita Recepção" };

const pendingAppointment = {
  id: "a1",
  client_id: "c1",
  professional_id: "p1",
  procedure_id: "x1",
  room_id: null,
  equipment_ids: [],
  starts_at: "2026-10-07T13:00:00Z",
  ends_at: "2026-10-07T14:00:00Z",
  status: "pending",
  notes: null,
  review_reason: null,
  created_at: "2026-10-01T00:00:00Z",
  client: { name: "Ana Lima" },
  professional: { name: "Dra. Bia" },
  procedure: { name: "Limpeza de pele" },
  room: null,
};

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers({ now: new Date("2026-10-07T12:00:00Z"), advanceTimers: true });
});

afterEach(() => {
  jest.useRealTimers();
});

describe("AgendaView", () => {
  it("mostra acesso negado e esconde o novo agendamento quando a agenda responde 403, mesmo para quem pode criar", async () => {
    mockFetch([{ path: "/api/v1/appointments?", status: 403, body: { code: "FORBIDDEN" } }]);

    renderWithProviders(<AgendaView initialDate="2026-10-07" viewer={RECEPTION} />, { permissions: ["appointments.create"] });

    expect(await screen.findByText(/Seu perfil não tem acesso à agenda da clínica/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Novo agendamento/ })).not.toBeInTheDocument();
  });

  it("na clínica bloqueada mostra o bloqueio com o responsável no lugar do acesso negado", async () => {
    mockFetch([
      {
        path: "/api/v1/appointments?",
        status: 403,
        body: {
          error: true,
          code: "CLINIC_ACCESS_BLOCKED",
          message:
            "O acesso da clínica está bloqueado até a assinatura ser regularizada. Os dados seguem guardados e podem ser exportados.",
          status: "blocked",
        },
      },
    ]);

    renderWithProviders(
      <ClinicBillingProvider billing={{ canManage: false, contactName: "Emiliano Lucio Sales Neto" }}>
        <AgendaView initialDate="2026-10-07" viewer={RECEPTION} />
      </ClinicBillingProvider>,
      { permissions: ["appointments.create"] },
    );

    expect(await screen.findByText("O acesso da clínica está bloqueado")).toBeInTheDocument();
    expect(screen.getByText(/Fale com Emiliano Lucio Sales Neto/)).toBeInTheDocument();
    expect(screen.queryByText(/Seu perfil não tem acesso à agenda da clínica/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Novo agendamento/ })).not.toBeInTheDocument();
  });

  it("mostra a falha de carregamento sem tentar de novo quando o erro não é reprocessável", async () => {
    mockFetch([{ path: "/api/v1/appointments?", status: 422, body: {} }]);

    renderWithProviders(<AgendaView initialDate="2026-10-07" viewer={RECEPTION} />);

    expect(await screen.findByText("Não foi possível carregar a agenda")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Tentar/ })).not.toBeInTheDocument();
  });

  it("mostra a semana com o agendamento e abre os detalhes dele ao clicar no cartão", async () => {
    mockFetch([
      { path: "/api/v1/appointments?date=2026-10-05&to=2026-10-11", body: { data: [pendingAppointment] } },
      { path: "/api/v1/appointments?", body: { data: [] } },
      { path: "/api/v1/professionals", body: { data: [{ id: "p1", name: "Dra. Bia" }] } },
    ]);
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });

    renderWithProviders(<AgendaView initialDate="2026-10-07" viewer={RECEPTION} />, {
      permissions: ["appointments.create", "appointments.edit", "professionals.view"],
    });

    const [card] = await screen.findAllByText(/Ana Lima/);
    expect(screen.getByText(/Semana de 05 a 11 de outubro · 1 agendamento/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Novo agendamento/ })).toBeInTheDocument();

    await user.click(card);

    const details = await screen.findByRole("dialog");
    expect(within(details).getByText("Ana Lima")).toBeInTheDocument();
    expect(within(details).getByText("Limpeza de pele")).toBeInTheDocument();
    expect(within(details).getByText("Dra. Bia")).toBeInTheDocument();
    expect(within(details).getAllByText("10:00 – 11:00").length).toBeGreaterThan(0);
  });
});

describe("AgendaView, filtro de sala", () => {
  const inRoom16 = { ...pendingAppointment, id: "a16", room_id: roomId(16), client: { name: "Ana Lima" } };
  const inRoom1 = { ...pendingAppointment, id: "a01", room_id: roomId(1), client: { name: "Bruno Reis" } };

  function agendaRoutes({ url }: RecordedCall) {
    if (url.pathname === "/api/proxy/api/v1/appointments") {
      const week = url.searchParams.get("date") === "2026-10-05" && url.searchParams.get("to") === "2026-10-11";
      return fakeResponse(200, { data: week ? [inRoom16, inRoom1] : [] });
    }
    if (url.pathname === "/api/proxy/api/v1/equipment/lookup") return fakeResponse(200, { data: [] });
    return undefined;
  }

  function agendaCalls(calls: RecordedCall[]) {
    return calls.filter((call) => call.url.pathname === "/api/proxy/api/v1/appointments").length;
  }

  it("deixa escolher a 16ª sala na página 2 entre todas as salas e filtra a agenda já carregada sem pedir de novo", async () => {
    const server = serveRooms(numberedRooms(18, [3]), agendaRoutes);
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    renderWithProviders(<AgendaView initialDate="2026-10-07" viewer={RECEPTION} />, { permissions: ["resources.manage"] });

    await screen.findAllByText(/Bruno Reis/);
    const loaded = agendaCalls(server.calls);
    await user.click(screen.getByRole("button", { name: /^Filtrar por sala/ }));
    expect(await screen.findByRole("button", { name: "Sala 03" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Todas as salas" })).toBeInTheDocument();
    expect(server.roomParams()[0]).toEqual({ page: "1", per_page: "10" });

    await user.click(screen.getByRole("button", { name: "Página 2" }));
    await user.click(await screen.findByRole("button", { name: "Sala 16" }));

    expect(screen.queryByText(/Bruno Reis/)).not.toBeInTheDocument();
    expect(screen.getAllByText(/Ana Lima/).length).toBeGreaterThan(0);
    expect(agendaCalls(server.calls)).toBe(loaded);
  });

  it("mantém a sala filtrada no gatilho depois de voltar para a página 1 e Todas as salas desfaz o filtro", async () => {
    serveRooms(numberedRooms(18), agendaRoutes);
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    renderWithProviders(<AgendaView initialDate="2026-10-07" viewer={RECEPTION} />, { permissions: ["resources.manage"] });

    await screen.findAllByText(/Bruno Reis/);
    const trigger = screen.getByRole("button", { name: /^Filtrar por sala/ });
    await user.click(trigger);
    await user.click(await screen.findByRole("button", { name: "Página 2" }));
    await user.click(await screen.findByRole("button", { name: "Sala 16" }));

    await user.click(trigger);
    await user.click(screen.getByRole("button", { name: "Página 1" }));
    await screen.findByRole("button", { name: "Sala 01" });
    await user.keyboard("{Escape}");
    expect(trigger).toHaveTextContent("Sala 16");

    await user.click(trigger);
    await user.click(screen.getByRole("button", { name: "Todas as salas" }));
    expect(screen.getAllByText(/Bruno Reis/).length).toBeGreaterThan(0);
  });

  it("o painel do filtro de sala fecha quando o foco sai dele pelo teclado", async () => {
    serveRooms(numberedRooms(3), agendaRoutes);
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    renderWithProviders(<AgendaView initialDate="2026-10-07" viewer={RECEPTION} />, { permissions: ["resources.manage"] });

    await screen.findAllByText(/Bruno Reis/);
    const trigger = screen.getByRole("button", { name: /^Filtrar por sala/ });
    await user.click(trigger);
    expect(screen.getByRole("searchbox", { name: "Buscar sala" })).toHaveFocus();
    const panel = document.getElementById(trigger.getAttribute("aria-controls") ?? "");
    const focusInsidePicker = () => trigger === document.activeElement || !!panel?.contains(document.activeElement);

    for (let presses = 0; presses < 20 && focusInsidePicker(); presses++) {
      expect(screen.getByRole("searchbox", { name: "Buscar sala" })).toBeInTheDocument();
      await user.tab({ shift: true });
    }

    expect(focusInsidePicker()).toBe(false);
    expect(screen.queryByRole("searchbox", { name: "Buscar sala" })).not.toBeInTheDocument();
  });

  it("sem permissão de gerir recursos não mostra o filtro de sala nem pede as salas", async () => {
    const server = serveRooms(numberedRooms(3), agendaRoutes);
    renderWithProviders(<AgendaView initialDate="2026-10-07" viewer={RECEPTION} />, { permissions: ["appointments.create"] });

    await screen.findAllByText(/Bruno Reis/);
    expect(screen.queryByRole("button", { name: /^Filtrar por sala/ })).not.toBeInTheDocument();
    expect(server.roomParams()).toHaveLength(0);
  });
});

describe("AgendaView, minha agenda", () => {
  const VIEWER = { id: "p1", name: "Dra. Bia" };
  const OTHER = { id: "p9", name: "Dr. Caio" };
  const ofOther = { ...pendingAppointment, id: "a9", professional_id: OTHER.id, client: { name: "Caio Paciente" }, professional: OTHER };

  function serveAgenda(appointments: unknown[]) {
    return mockFetch([
      { path: `professional_id=${OTHER.id}`, body: { data: [ofOther] } },
      { path: "/api/v1/appointments?", body: { data: appointments } },
      { path: "/api/v1/professionals", body: { data: [OTHER, VIEWER] } },
    ]);
  }

  function agendaRequests(calls: { url: string }[]) {
    return calls.filter((call) => call.url.includes("/api/v1/appointments?"));
  }

  function columnHeaders() {
    return [VIEWER.name, OTHER.name].filter((name) => screen.queryAllByText(name, { selector: "div" }).length > 0);
  }

  async function showDay() {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    await user.click(await screen.findByRole("button", { name: "Dia" }));
  }

  it("mostra só a coluna de quem vê a própria agenda, sem filtro de profissional nem novo agendamento, ignorando o profissional da URL", async () => {
    const calls = serveAgenda([pendingAppointment]);

    renderWithProviders(<AgendaView initialDate="2026-10-07" initialProfessionalId={OTHER.id} viewer={VIEWER} />, {
      permissions: ["appointments.view-own", "appointments.create", "professionals.view"],
    });

    await screen.findAllByText(/Ana Lima/);
    await showDay();

    expect(columnHeaders()).toEqual([VIEWER.name]);
    expect(screen.getAllByText(/Ana Lima/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Caio Paciente/)).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: /^Filtrar por profissional/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Novo agendamento/ })).not.toBeInTheDocument();
    expect(agendaRequests(calls).length).toBeGreaterThan(0);
    expect(agendaRequests(calls).some((call) => call.url.includes("professional_id"))).toBe(false);
    expect(calls.some((call) => call.url.includes("/api/v1/professionals"))).toBe(false);
  });

  it("no período sem agendamentos mostra a coluna dela vazia no lugar de Sem profissionais", async () => {
    serveAgenda([]);

    renderWithProviders(<AgendaView initialDate="2026-10-07" viewer={VIEWER} />, {
      permissions: ["appointments.view-own"],
    });

    await showDay();

    await waitFor(() => expect(columnHeaders()).toEqual([VIEWER.name]));
    expect(screen.queryByText("Sem profissionais")).not.toBeInTheDocument();
  });

  it("quem vê a agenda da clínica continua com as colunas da lista, o filtro do profissional da URL e o novo agendamento, mesmo tendo a própria agenda", async () => {
    const calls = serveAgenda([pendingAppointment]);

    renderWithProviders(<AgendaView initialDate="2026-10-07" initialProfessionalId={OTHER.id} viewer={VIEWER} />, {
      permissions: ["appointments.view-all", "appointments.view-own", "appointments.create", "professionals.view"],
    });

    await screen.findAllByText(/Caio Paciente/);
    await showDay();

    await waitFor(() => expect(columnHeaders()).toEqual([OTHER.name]));
    expect(screen.getByRole("combobox", { name: /^Filtrar por profissional/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Novo agendamento/ })).toBeInTheDocument();
    expect(agendaRequests(calls).every((call) => call.url.includes(`professional_id=${OTHER.id}`))).toBe(true);
  });
});

describe("AgendaView, reagendar falta pela gaveta", () => {
  const VIEWER = { id: "p1", name: "Dra. Bia" };
  const missed = { ...pendingAppointment, status: "no_show" };

  it.each([
    { agenda: "minha agenda", permissions: ["appointments.view-own", "appointments.create"], shown: false },
    { agenda: "agenda da clínica", permissions: ["appointments.view-all", "appointments.create"], shown: true },
  ])("com appointments.create, oferece Reagendar paciente na $agenda: $shown", async ({ permissions, shown }) => {
    mockFetch([
      { path: "/api/v1/appointments?", body: { data: [missed] } },
      { path: "/api/v1/professionals", body: { data: [VIEWER] } },
    ]);
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });

    renderWithProviders(<AgendaView initialDate="2026-10-07" viewer={VIEWER} />, { permissions });

    const [card] = await screen.findAllByText(/Ana Lima/);
    await user.click(card);

    const details = await screen.findByRole("dialog");
    expect(within(details).queryByRole("button", { name: "Reagendar paciente" }) !== null).toBe(shown);
  });
});

describe("AgendaView, link de agendamento fora do período carregado", () => {
  const LINKED = "a-link";

  function serveLink(detail: { status: number; body: unknown }) {
    mockFetch([
      { path: "/api/v1/appointments?", body: { data: [] } },
      { path: `/api/v1/appointments/${LINKED}`, ...detail },
    ]);
  }

  function renderLinked() {
    renderWithProviders(<AgendaView initialDate="2026-10-07" initialAppointmentId={LINKED} viewer={RECEPTION} />, {
      permissions: ["appointments.view-all"],
    });
  }

  it("busca o agendamento pelo id e abre os detalhes dele", async () => {
    serveLink({ status: 200, body: { data: { ...pendingAppointment, id: LINKED, starts_at: "2026-11-20T13:00:00Z", ends_at: "2026-11-20T14:00:00Z" } } });

    renderLinked();

    const details = await screen.findByRole("dialog");
    expect(within(details).getByText("Ana Lima")).toBeInTheDocument();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it.each([
    {
      when: "não encontrado",
      status: 404,
      code: "NOT_FOUND",
      method: "warning" as const,
      args: ["Agendamento não encontrado. Ele pode não existir ou ser de outra profissional."],
    },
    {
      when: "recusado por outra falha",
      status: 403,
      code: "FORBIDDEN",
      method: "error" as const,
      args: [expect.any(String), { description: "Tentar de novo não resolve esse erro. Fale com um administrador se ele continuar." }],
    },
  ])("avisa e volta para a data da agenda quando o agendamento do link é $when", async ({ status, code, method, args }) => {
    serveLink({ status, body: { code } });

    renderLinked();

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/appointments?date=2026-10-07", { scroll: false }));
    expect(toast[method]).toHaveBeenCalledWith(...args);
    expect(toast[method === "warning" ? "error" : "warning"]).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

describe("AgendaView, chips de filtro com contador", () => {
  const LASER = { id: "eq-laser", name: "Laser" };
  const inRoom1 = (id: string, extra: object) => ({ ...pendingAppointment, id, room_id: roomId(1), client: { name: `Paciente ${id}` }, ...extra });
  const week = [
    inRoom1("a", { equipment_ids: [LASER.id], status: "cancelled" }),
    inRoom1("b", { equipment_ids: [LASER.id] }),
    inRoom1("c", {}),
    { ...pendingAppointment, id: "d", room_id: roomId(2), equipment_ids: [LASER.id], client: { name: "Paciente d" } },
  ];

  function chipRoutes({ url }: RecordedCall) {
    if (url.pathname === "/api/proxy/api/v1/appointments") {
      const shown = url.searchParams.get("date") === "2026-10-05" && url.searchParams.get("to") === "2026-10-11";
      return fakeResponse(200, { data: shown ? week : [] });
    }
    if (url.pathname === "/api/proxy/api/v1/equipment/lookup") return fakeResponse(200, { data: [LASER] });
    if (url.pathname === "/api/proxy/api/v1/professionals") return fakeResponse(200, { data: [{ id: "p1", name: "Dra. Bia" }] });
    return undefined;
  }

  async function chooseEquipment(user: ReturnType<typeof userEvent.setup>, option: string) {
    act(() => screen.getByRole("combobox", { name: /^Filtrar por equipamento/ }).focus());
    await user.keyboard("{Enter}");
    const target = await screen.findByRole("option", { name: option });
    act(() => target.focus());
    await user.keyboard("{Enter}");
  }

  function expectChipsAndGrid(total: number) {
    const counted = `, ${total} agendamentos no período$`;
    expect(screen.getByText(new RegExp(`Semana de 05 a 11 de outubro · ${total} agendamentos`))).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: new RegExp(`^Filtrar por profissional${counted}`) })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: new RegExp(`^Filtrar por sala${counted}`) })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: new RegExp(`^Filtrar por equipamento${counted}`) })).toBeInTheDocument();
  }

  it("os três chips anunciam o número da grade com todos os filtros aplicados, cancelados incluídos, e Todos os equipamentos desfaz o aparelho", async () => {
    serveRooms(numberedRooms(3), chipRoutes);
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    renderWithProviders(<AgendaView initialDate="2026-10-07" viewer={RECEPTION} />, {
      permissions: ["resources.manage", "professionals.view"],
    });

    await screen.findAllByText(/Paciente d/);
    expectChipsAndGrid(4);

    await user.click(screen.getByRole("button", { name: /^Filtrar por sala/ }));
    await user.click(await screen.findByRole("button", { name: "Sala 01" }));
    expectChipsAndGrid(3);
    expect(screen.getByRole("button", { name: /^Filtrar por sala/ })).toHaveTextContent("Sala 01 · 3");

    await chooseEquipment(user, "Laser");
    expectChipsAndGrid(2);
    expect(screen.getByRole("combobox", { name: /^Filtrar por equipamento/ })).toHaveTextContent(/^Laser · 2$/);
    expect(screen.queryByText(/Paciente c/)).not.toBeInTheDocument();

    await chooseEquipment(user, "Todos os equipamentos");
    expectChipsAndGrid(3);
  });

  it("o número do chip fica escondido do leitor de tela, que o ouve só no nome, e escolher o aparelho não dispara erro no console", async () => {
    serveRooms(numberedRooms(3), chipRoutes);
    const consoleError = jest.spyOn(console, "error");
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    renderWithProviders(<AgendaView initialDate="2026-10-07" viewer={RECEPTION} />, {
      permissions: ["resources.manage", "professionals.view"],
    });
    await screen.findAllByText(/Paciente d/);

    await user.click(screen.getByRole("button", { name: /^Filtrar por sala/ }));
    await user.click(await screen.findByRole("button", { name: "Sala 01" }));
    await chooseEquipment(user, "Laser");

    expect(consoleError).not.toHaveBeenCalled();
    for (const chip of [
      screen.getByRole("button", { name: /^Filtrar por sala/ }),
      screen.getByRole("combobox", { name: /^Filtrar por equipamento/ }),
      screen.getByRole("combobox", { name: /^Filtrar por profissional/ }),
    ]) {
      expect(within(chip).getByText("· 2")).toHaveAttribute("aria-hidden", "true");
    }
    consoleError.mockRestore();
  });
});

describe("AgendaView, mês sem agendamentos", () => {
  async function showEmptyMonth(permissions: string[], viewer = RECEPTION) {
    mockFetch([
      { path: "/api/v1/appointments?", body: { data: [] } },
      { path: "/api/v1/professionals", body: { data: [] } },
    ]);
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    renderWithProviders(<AgendaView initialDate="2026-10-07" viewer={viewer} />, { permissions });
    await user.click(await screen.findByRole("button", { name: "Mês" }));
    const message = await screen.findByText("Nenhum agendamento neste mês.");
    return { user, emptyState: message.parentElement as HTMLElement };
  }

  it("com appointments.create oferece Novo agendamento no estado vazio, que abre a gaveta de novo agendamento", async () => {
    const { user, emptyState } = await showEmptyMonth(["appointments.create", "professionals.view"]);

    await user.click(within(emptyState).getByRole("button", { name: /Novo agendamento/ }));

    expect(await screen.findByRole("dialog", { name: "Novo agendamento" })).toBeInTheDocument();
  });

  it.each([
    { who: "sem appointments.create", permissions: ["professionals.view"], viewer: RECEPTION },
    { who: "na agenda própria do profissional", permissions: ["appointments.view-own", "appointments.create"], viewer: { id: "p1", name: "Dra. Bia" } },
  ])("$who mostra o estado vazio sem Novo agendamento", async ({ permissions, viewer }) => {
    const { emptyState } = await showEmptyMonth(permissions, viewer);

    expect(within(emptyState).queryByRole("button")).not.toBeInTheDocument();
  });
});

describe("AgendaView, falhas das cargas que acompanham a grade", () => {
  const SERVER_ERROR = { status: 500, body: { error: true, code: "SERVER_ERROR", message: "Erro interno." } };
  const BIA = { id: "p1", name: "Dra. Bia" };

  async function showDay() {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    await user.click(await screen.findByRole("button", { name: "Dia" }));
    return user;
  }

  it.each([
    { caso: "num erro do servidor avisa que não verificou e oferece tentar de novo", review: SERVER_ERROR, warned: true },
    { caso: "sem acesso não mostra aviso", review: { status: 403, body: { code: "FORBIDDEN" } }, warned: false },
  ])("a revisão de agendamentos $caso, mantendo a agenda", async ({ review, warned }) => {
    const calls = mockFetch([
      { path: "/api/v1/appointments?date=2026-10-07&to=2026-11-04", ...review },
      { path: "/api/v1/appointments?", body: { data: [pendingAppointment] } },
    ]);

    renderWithProviders(<AgendaView initialDate="2026-10-07" viewer={RECEPTION} />, { permissions: ["appointments.edit"] });

    await screen.findAllByText(/Ana Lima/);
    await waitFor(() => expect(calls.filter((call) => call.url.includes("to=2026-11-04")).length).toBeGreaterThan(0));
    if (warned) {
      expect(
        await screen.findByText("Não foi possível verificar os agendamentos em revisão.", undefined, { timeout: 3_000 }),
      ).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Tentar novamente" })).toBeInTheDocument();
    } else {
      await act(() => jest.advanceTimersByTimeAsync(3_000));
      expect(screen.queryByText(/agendamentos em revisão/)).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Tentar novamente" })).not.toBeInTheDocument();
    }
    expect(screen.getAllByText(/Ana Lima/).length).toBeGreaterThan(0);
  });

  it("quando a atualização da agenda falha, avisa e continua mostrando os agendamentos já carregados", async () => {
    const agenda: FakeRoute = { path: "/api/v1/appointments?", body: { data: [pendingAppointment] } };
    mockFetch([agenda]);

    const { client } = renderWithProviders(<AgendaView initialDate="2026-10-07" viewer={RECEPTION} />);

    await screen.findAllByText(/Ana Lima/);
    Object.assign(agenda, SERVER_ERROR);
    act(() => void client.refetchQueries({ queryKey: ["appointments"] }));

    expect(
      await screen.findByText(
        "Não foi possível atualizar a agenda. Você está vendo os últimos dados carregados.",
        undefined,
        { timeout: 3_000 },
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tentar novamente" })).toBeInTheDocument();
    expect(screen.getAllByText(/Ana Lima/).length).toBeGreaterThan(0);
  });

  it("na visão dia, se os profissionais não carregam, a grade mostra o erro no lugar de Sem profissionais, sem o filtro de profissional, e Tentar novamente traz as colunas", async () => {
    const professionals: FakeRoute = { path: "/api/v1/professionals", ...SERVER_ERROR };
    mockFetch([{ path: "/api/v1/appointments?", body: { data: [] } }, professionals]);

    renderWithProviders(<AgendaView initialDate="2026-10-07" viewer={RECEPTION} />, { permissions: ["professionals.view"] });
    const user = await showDay();

    expect(
      await screen.findByText("Não foi possível carregar os profissionais", undefined, { timeout: 3_000 }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Sem profissionais")).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: /^Filtrar por profissional/ })).not.toBeInTheDocument();

    Object.assign(professionals, { status: 200, body: { data: [BIA] } });
    await user.click(screen.getByRole("button", { name: "Tentar novamente" }));

    expect(await screen.findByText(BIA.name, { selector: "div" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: /^Filtrar por profissional/ })).toBeInTheDocument();
    expect(screen.queryByText("Não foi possível carregar os profissionais")).not.toBeInTheDocument();
  });

  it.each([
    { caso: "enquanto os profissionais carregam, mostra o carregamento e não Sem profissionais", answer: "held", empty: false },
    { caso: "com a lista de profissionais vazia, mostra Sem profissionais", answer: "empty", empty: true },
  ])("na visão dia, $caso", async ({ answer, empty }) => {
    mockFetch([
      { path: "/api/v1/appointments?", body: { data: [] } },
      { path: "/api/v1/professionals", body: { data: [] } },
    ]);
    const answered = globalThis.fetch;
    globalThis.fetch = jest.fn((input: RequestInfo | URL, init?: RequestInit) =>
      answer === "held" && String(input).includes("/api/v1/professionals")
        ? new Promise<Response>(() => {})
        : answered(input, init),
    ) as typeof fetch;

    renderWithProviders(<AgendaView initialDate="2026-10-07" viewer={RECEPTION} />, { permissions: ["professionals.view"] });
    await showDay();

    if (empty) {
      expect(await screen.findByText("Sem profissionais")).toBeInTheDocument();
    } else {
      expect(await screen.findByText("Carregando os profissionais")).toBeInTheDocument();
      expect(screen.queryByText("Sem profissionais")).not.toBeInTheDocument();
    }
    expect(screen.queryByText("Não foi possível carregar os profissionais")).not.toBeInTheDocument();
  });
});
