import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { holdRequests, mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { appointment } from "../../../../tests/support/factories";
import type { Appointment } from "@/shared/types/appointment";
import { AppointmentDetailsDrawer } from "./AppointmentDetailsDrawer";

const mockPush = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), refresh: jest.fn(), back: jest.fn(), prefetch: jest.fn() }),
}));

jest.mock("sonner", () => ({
  toast: { success: jest.fn(), info: jest.fn(), warning: jest.fn(), error: jest.fn() },
}));

const BEFORE_START = "2026-10-08T10:00:00Z";

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers().setSystemTime(new Date(BEFORE_START));
});

afterEach(() => {
  jest.useRealTimers();
});

describe("rodapé da gaveta de agendamento pendente", () => {
  it("põe Editar e Confirmar presença na primeira linha e Cancelar agendamento antes de Iniciar atendimento na última", () => {
    renderWithProviders(
      <AppointmentDetailsDrawer
        appointment={appointment({ status: "scheduled", scheduled_at: "2026-10-08T13:00:00Z" })}
        open
        onOpenChange={jest.fn()}
        onEdit={jest.fn()}
        onReschedule={jest.fn()}
      />,
      { permissions: ["appointments.create", "appointments.edit", "appointments.check-in"] },
    );

    const footer = screen.getByRole("button", { name: "Iniciar atendimento" }).parentElement as HTMLElement;
    expect(Array.from(footer.children).map((child) => child.textContent)).toEqual([
      "Editar",
      "Confirmar presença",
      "Cancelar agendamento",
      "Iniciar atendimento",
    ]);
    expect(footer).toHaveClass("sm:grid", "sm:grid-cols-2");
  });
});

describe("motivo de cancelamento na gaveta", () => {
  it("esconde o rodapé de ações enquanto o motivo está aberto e Voltar devolve o rodapé", async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    renderWithProviders(
      <AppointmentDetailsDrawer
        appointment={appointment({ status: "scheduled", scheduled_at: "2026-10-08T13:00:00Z" })}
        open
        onOpenChange={jest.fn()}
        onEdit={jest.fn()}
        onReschedule={jest.fn()}
      />,
      { permissions: ["appointments.create", "appointments.edit", "appointments.check-in"] },
    );

    await user.click(screen.getByRole("button", { name: "Cancelar agendamento" }));

    expect(screen.getByLabelText("Motivo do cancelamento *")).toBeInTheDocument();
    for (const action of ["Editar", "Confirmar presença", "Cancelar agendamento", "Iniciar atendimento"]) {
      expect(screen.queryByRole("button", { name: action })).not.toBeInTheDocument();
    }

    await user.click(screen.getByRole("button", { name: "Voltar" }));

    expect(screen.queryByLabelText("Motivo do cancelamento *")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Iniciar atendimento" })).toBeInTheDocument();
  });
});

describe("ações da gaveta durante o envio", () => {
  function renderPendingWithHeldWrites() {
    mockFetch([]);
    holdRequests("PATCH");
    renderWithProviders(
      <AppointmentDetailsDrawer
        appointment={appointment({ status: "scheduled", scheduled_at: "2026-10-08T13:00:00Z" })}
        open
        onOpenChange={jest.fn()}
        onEdit={jest.fn()}
        onReschedule={jest.fn()}
      />,
      { permissions: ["appointments.create", "appointments.edit", "appointments.check-in"] },
    );
    return userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
  }

  it.each([
    ["Confirmar presença", "Confirmando..."],
    ["Iniciar atendimento", "Iniciando atendimento..."],
  ])("%s mostra %s e fica desabilitado enquanto o servidor não responde", async (action, pendingLabel) => {
    const user = renderPendingWithHeldWrites();

    await user.click(screen.getByRole("button", { name: action }));

    expect(await screen.findByRole("button", { name: pendingLabel })).toBeDisabled();
    expect(screen.queryByRole("button", { name: action })).not.toBeInTheDocument();
  });

  it("Confirmar cancelamento mostra Cancelando... e desabilita o Voltar enquanto o servidor não responde", async () => {
    const user = renderPendingWithHeldWrites();

    await user.click(screen.getByRole("button", { name: "Cancelar agendamento" }));
    await user.type(screen.getByLabelText("Motivo do cancelamento *"), "Paciente pediu");
    await user.click(screen.getByRole("button", { name: "Confirmar cancelamento" }));

    expect(await screen.findByRole("button", { name: "Cancelando..." })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Voltar" })).toBeDisabled();
  });
});

describe("gaveta de agendamento para quem só vê a própria agenda", () => {
  const PROFESSIONAL = ["appointments.view-own", "appointments.check-in", "medical-records.view"];

  it.each([
    { when: "ainda vai começar", scheduled_at: "2026-10-08T13:00:00Z" },
    { when: "já começou e não terminou", scheduled_at: "2026-10-08T09:45:00Z", ends_at: "2026-10-08T10:45:00Z" },
  ])("não oferece Editar, Cancelar, Confirmar presença nem Marcar falta no agendamento que $when", (when) => {
    renderWithProviders(
      <AppointmentDetailsDrawer
        appointment={appointment({ status: "scheduled", scheduled_at: when.scheduled_at, ends_at: when.ends_at })}
        open
        onOpenChange={jest.fn()}
        onEdit={jest.fn()}
        onReschedule={jest.fn()}
      />,
      { permissions: PROFESSIONAL },
    );

    expect(screen.getByRole("button", { name: "Iniciar atendimento" })).toBeInTheDocument();
    for (const action of ["Editar", "Cancelar agendamento", "Confirmar presença", "Marcar falta"]) {
      expect(screen.queryByRole("button", { name: action })).not.toBeInTheDocument();
    }
  });
});

describe("check-in pela gaveta", () => {
  const CHECK_IN = ["appointments.check-in"];

  function renderPending(permissions: string[], onOpenChange = jest.fn()) {
    renderWithProviders(
      <AppointmentDetailsDrawer
        appointment={appointment({ id: "ag 77", status: "scheduled", scheduled_at: "2026-10-08T13:00:00Z" })}
        open
        onOpenChange={onOpenChange}
      />,
      { permissions },
    );
    return onOpenChange;
  }

  async function startSession() {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    await user.click(screen.getByRole("button", { name: "Iniciar atendimento" }));
  }

  it("leva quem vê prontuário à tela de atendimento daquele agendamento, sem fechar a gaveta antes", async () => {
    mockFetch([{ method: "PATCH", path: "/api/v1/appointments/ag 77/check-in", body: { data: {} } }]);
    const onOpenChange = renderPending([...CHECK_IN, "medical-records.view"]);

    await startSession();

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/appointments/ag%2077/session"));
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });

  it("fecha a gaveta e avisa que o atendimento começou, sem navegar, para quem não vê prontuário", async () => {
    mockFetch([{ method: "PATCH", path: "/api/v1/appointments/ag 77/check-in", body: { data: {} } }]);
    const onOpenChange = renderPending(CHECK_IN);

    await startSession();

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(toast.success).toHaveBeenCalledWith("Atendimento iniciado.");
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("não navega nem fecha a gaveta quando o check-in falha", async () => {
    mockFetch([
      { method: "PATCH", path: "/api/v1/appointments/ag 77/check-in", status: 422, body: { code: "INVALID_STATUS", message: "Não deu." } },
    ]);
    const onOpenChange = renderPending([...CHECK_IN, "medical-records.view"]);

    await startSession();

    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(mockPush).not.toHaveBeenCalled();
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });
});

describe("Iniciar atendimento depois do horário marcado", () => {
  function renderAt(now: string, scheduled: Partial<Parameters<typeof appointment>[0]>) {
    jest.setSystemTime(new Date(now));
    renderWithProviders(<AppointmentDetailsDrawer appointment={appointment(scheduled)} open onOpenChange={jest.fn()} />, {
      permissions: ["appointments.check-in"],
    });
  }

  it.each([
    { status: "scheduled", scheduled_at: "2026-10-08T17:00:00Z", ends_at: "2026-10-08T17:30:00Z", now: "2026-10-08T17:40:00Z" },
    { status: "confirmed", scheduled_at: "2026-10-08T23:30:00Z", ends_at: "2026-10-09T00:00:00Z", now: "2026-10-09T00:10:00Z" },
  ] as const)(
    "oferece Iniciar atendimento sem Somente leitura no $status de hoje no fuso da clínica que terminou às $ends_at, aberto às $now",
    ({ now, ...scheduled }) => {
      renderAt(now, scheduled);

      expect(screen.getByRole("button", { name: "Iniciar atendimento" })).toBeInTheDocument();
      expect(screen.queryByText("Somente leitura")).not.toBeInTheDocument();
    },
  );

  it("não oferece Iniciar atendimento no agendamento de ontem no fuso da clínica, mesmo que seja hoje em UTC", () => {
    renderAt("2026-10-09T03:30:00Z", { status: "scheduled", scheduled_at: "2026-10-09T02:00:00Z", ends_at: "2026-10-09T02:30:00Z" });

    expect(screen.queryByRole("button", { name: "Iniciar atendimento" })).not.toBeInTheDocument();
  });
});

describe("link da gaveta para a tela de atendimento", () => {
  it.each([
    { status: "confirmed", day: "de hoje", scheduled_at: "2026-10-08T13:00:00Z", label: "Abrir atendimento" },
    { status: "in_progress", day: "de ontem", scheduled_at: "2026-10-07T13:00:00Z", label: "Continuar atendimento" },
    { status: "completed", day: "da semana passada", scheduled_at: "2026-10-01T13:00:00Z", label: "Ver registro" },
  ] as const)(
    "mostra $label no $status $day para quem vê prontuário, apontando para a tela daquele agendamento",
    ({ status, scheduled_at, label }) => {
      renderWithProviders(
        <AppointmentDetailsDrawer appointment={appointment({ id: "a1", status, scheduled_at })} open onOpenChange={jest.fn()} />,
        { permissions: ["medical-records.view"] },
      );

      expect(screen.getByRole("link", { name: label })).toHaveAttribute("href", "/appointments/a1/session");
      expect(screen.queryByRole("link", { name: "Prontuário" })).not.toBeInTheDocument();
    },
  );

  it.each([
    { status: "scheduled", day: "de ontem", scheduled_at: "2026-10-07T13:00:00Z" },
    { status: "confirmed", day: "de amanhã", scheduled_at: "2026-10-09T13:00:00Z" },
  ] as const)("não mostra Abrir atendimento no $status $day no fuso da clínica, mesmo para quem vê prontuário", ({ status, scheduled_at }) => {
    renderWithProviders(
      <AppointmentDetailsDrawer appointment={appointment({ status, scheduled_at })} open onOpenChange={jest.fn()} />,
      { permissions: ["medical-records.view"] },
    );

    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("não mostra link para a tela a quem não vê prontuário", () => {
    renderWithProviders(<AppointmentDetailsDrawer appointment={appointment({ status: "completed" })} open onOpenChange={jest.fn()} />, {
      permissions: ["appointments.check-in", "appointments.edit"],
    });

    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});

describe("linha do lembrete na gaveta", () => {
  function reminderRow() {
    return screen.queryByText("Lembrete", { selector: "dt" })?.nextElementSibling?.textContent;
  }

  function renderDrawer(reminder: Appointment["reminder"]) {
    renderWithProviders(
      <AppointmentDetailsDrawer appointment={appointment({ reminder })} open onOpenChange={jest.fn()} onEdit={jest.fn()} onReschedule={jest.fn()} />,
      { timezone: "America/Manaus" },
    );
  }

  it.each([
    { reminder: { status: "sent", sentAt: "2026-10-07T13:30:00Z" }, row: /^Enviado em 07\/10\/2026,? 09:30$/ },
    { reminder: { status: "queued" }, row: /^Na fila de envio$/ },
  ] as const)("com o lembrete $reminder.status, mostra $row", ({ reminder, row }) => {
    renderDrawer(reminder);

    expect(reminderRow()).toMatch(row);
  });

  it("sem rotina de lembrete, a linha não aparece", () => {
    renderDrawer(null);

    expect(screen.getByText("Procedimento", { selector: "dt" })).toBeInTheDocument();
    expect(reminderRow()).toBeUndefined();
  });
});
