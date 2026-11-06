import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import type { Appointment } from "@/shared/types/appointment";
import { EditAppointmentDrawer } from "./EditAppointmentDrawer";

jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

const appointment: Appointment = {
  id: "a1",
  patient_id: "c1",
  professional_id: "p1",
  procedure_id: "x1",
  room_id: "r1",
  equipment_ids: ["e1"],
  scheduled_at: "2026-10-07T13:00:00Z",
  duration_minutes: 60,
  status: "scheduled",
  reminder: null,
  created_at: "2026-10-01T00:00:00Z",
  updated_at: "2026-10-01T00:00:00Z",
  patient_name: "Ana Lima",
  procedure_name: "Limpeza de pele",
};

const roomReservation = {
  id: "r1",
  name: "Sala 1",
  starts_at: "2026-10-07T18:00:00Z",
  ends_at: "2026-10-07T19:00:00Z",
};

function serveUpdateConflict(conflictBody: Record<string, unknown>) {
  return mockFetch([
    { method: "PUT", path: "/api/v1/appointments/a1", status: 409, body: conflictBody },
    { path: "/api/v1/appointments/availability?", body: { data: ["2026-10-07T13:00:00Z"] } },
    { path: "/api/v1/procedures/x1/professionals", body: { data: [{ id: "p1", name: "Dra. Bia" }] } },
    { path: "/api/v1/procedures/x1/rooms", body: { data: [{ id: "r1", name: "Sala 1" }] } },
    { path: "/api/v1/procedures?", body: { data: [], meta: { current_page: 1, last_page: 1, per_page: 10, total: 0 } } },
  ]);
}

beforeEach(() => {
  jest.useFakeTimers({ now: new Date("2026-10-07T12:00:00Z"), advanceTimers: true });
  jest.mocked(toast.error).mockClear();
});

afterEach(() => {
  jest.useRealTimers();
});

describe("EditAppointmentDrawer", () => {
  it("mostra paciente e procedimento do agendamento pelo nome, com o paciente travado e sem consultar a lista de pacientes", async () => {
    const calls = serveUpdateConflict({});

    renderWithProviders(<EditAppointmentDrawer appointment={appointment} open onOpenChange={jest.fn()} />);

    await screen.findByRole("combobox", { name: "Profissional *" });
    const patient = screen.getByRole("button", { name: "Paciente *" });
    expect(patient).toHaveTextContent("Ana Lima");
    expect(patient).toBeDisabled();
    expect(screen.getByRole("button", { name: "Procedimento *" })).toHaveTextContent("Limpeza de pele");
    expect(calls.some((call) => call.url.includes("/api/v1/clients"))).toBe(false);
  });

  it("ao editar, os dias antes de hoje ficam habilitados no calendário", async () => {
    serveUpdateConflict({});
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    renderWithProviders(<EditAppointmentDrawer appointment={appointment} open onOpenChange={jest.fn()} />);

    await user.click(await screen.findByRole("button", { name: "Abrir calendário" }));
    const grid = await screen.findByRole("grid");

    expect(within(grid).getByRole("button", { name: /\b6 de outubro de 2026/ })).toBeEnabled();
  });

  it("ao editar, data passada digitada é aceita sem aviso no campo", async () => {
    serveUpdateConflict({});
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    renderWithProviders(<EditAppointmentDrawer appointment={appointment} open onOpenChange={jest.fn()} />);

    const date = await screen.findByLabelText("Data *");
    await user.clear(date);
    await user.type(date, "01102026");

    expect(date).toHaveValue("01/10/2026");
    expect(date).not.toHaveAttribute("aria-invalid");
    expect(screen.queryByText("Escolha hoje ou uma data futura.")).not.toBeInTheDocument();
  });

  it("ao editar, o horário atual aparece selecionado na grade mesmo fora dos horários livres devolvidos", async () => {
    mockFetch([
      { path: "/api/v1/appointments/availability?", body: { data: ["2026-10-07T14:00:00Z"] } },
      { path: "/api/v1/procedures/x1/professionals", body: { data: [{ id: "p1", name: "Dra. Bia" }] } },
      { path: "/api/v1/procedures/x1/rooms", body: { data: [{ id: "r1", name: "Sala 1" }] } },
      { path: "/api/v1/procedures?", body: { data: [], meta: { current_page: 1, last_page: 1, per_page: 10, total: 0 } } },
    ]);
    renderWithProviders(<EditAppointmentDrawer appointment={appointment} open onOpenChange={jest.fn()} />);

    const slots = await screen.findByRole("group", { name: "Horário *" });

    expect(within(slots).getByRole("button", { name: "10:00" })).toHaveAttribute("aria-pressed", "true");
    expect(within(slots).getByRole("button", { name: "11:00" })).toHaveAttribute("aria-pressed", "false");
  });

  it.each([
    {
      caso: "sala ocupada com a reserva que bloqueia",
      body: { conflict: "room", message: "Sala 1 está ocupada das 15:00 às 16:00.", resource: roomReservation },
      title: "Sala já ocupada neste horário",
      text: "Sala 1 está ocupada das 15:00 às 16:00.",
    },
    {
      caso: "profissional ocupado",
      body: { conflict: "professional", message: "O profissional já tem um agendamento nesse horário." },
      title: "Profissional indisponível neste horário",
      text: "O profissional já tem um agendamento nesse horário.",
    },
    {
      caso: "conflito sem mensagem do servidor",
      body: { conflict: "room", message: "" },
      title: "Sala já ocupada neste horário",
      text: "Conflito de recurso.",
    },
  ])("no conflito ao salvar ($caso) mostra o tipo do recurso como título e o texto do servidor, sem toast", async ({ body, title, text }) => {
    const calls = serveUpdateConflict({ error: true, code: "RESOURCE_CONFLICT", suggestions: [], ...body });
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });

    renderWithProviders(<EditAppointmentDrawer appointment={appointment} open onOpenChange={jest.fn()} />);

    await screen.findByRole("combobox", { name: "Profissional *" });
    await user.click(screen.getByRole("button", { name: /Salvar alterações/ }));

    expect(await screen.findByText(title)).toBeInTheDocument();
    expect(screen.getByText(text)).toBeInTheDocument();
    expect(calls).toContainEqual({ method: "PUT", url: "/api/proxy/api/v1/appointments/a1" });
    expect(toast.error).not.toHaveBeenCalled();
  });
});
