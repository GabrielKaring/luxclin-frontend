import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { fakeResponse, mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { numberedRooms, roomId, serveRooms, type RecordedCall } from "../../../../tests/support/rooms";
import { ClinicBillingProvider } from "@/shared/providers/clinic-billing-provider";
import { AgendaView } from "./AgendaView";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: jest.fn(), push: jest.fn(), refresh: jest.fn(), back: jest.fn(), prefetch: jest.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/appointments",
}));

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
  jest.useFakeTimers({ now: new Date("2026-10-07T12:00:00Z"), advanceTimers: true });
});

afterEach(() => {
  jest.useRealTimers();
});

describe("AgendaView", () => {
  it("mostra acesso negado e esconde o novo agendamento quando a agenda responde 403, mesmo para quem pode criar", async () => {
    mockFetch([{ path: "/api/v1/appointments?", status: 403, body: { code: "FORBIDDEN" } }]);

    renderWithProviders(<AgendaView initialDate="2026-10-07" />, { permissions: ["appointments.create"] });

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
        <AgendaView initialDate="2026-10-07" />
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

    renderWithProviders(<AgendaView initialDate="2026-10-07" />);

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

    renderWithProviders(<AgendaView initialDate="2026-10-07" />, {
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
    renderWithProviders(<AgendaView initialDate="2026-10-07" />, { permissions: ["resources.manage"] });

    await screen.findAllByText(/Bruno Reis/);
    const loaded = agendaCalls(server.calls);
    await user.click(screen.getByRole("button", { name: "Filtrar por sala" }));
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
    renderWithProviders(<AgendaView initialDate="2026-10-07" />, { permissions: ["resources.manage"] });

    await screen.findAllByText(/Bruno Reis/);
    const trigger = screen.getByRole("button", { name: "Filtrar por sala" });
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
    renderWithProviders(<AgendaView initialDate="2026-10-07" />, { permissions: ["resources.manage"] });

    await screen.findAllByText(/Bruno Reis/);
    const trigger = screen.getByRole("button", { name: "Filtrar por sala" });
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
    renderWithProviders(<AgendaView initialDate="2026-10-07" />, { permissions: ["appointments.create"] });

    await screen.findAllByText(/Bruno Reis/);
    expect(screen.queryByRole("button", { name: "Filtrar por sala" })).not.toBeInTheDocument();
    expect(server.roomParams()).toHaveLength(0);
  });
});
