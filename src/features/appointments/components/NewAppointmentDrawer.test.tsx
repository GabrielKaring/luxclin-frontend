import { act, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { NewAppointmentDrawer, type AppointmentPrefill } from "./NewAppointmentDrawer";

jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

const prefill = {
  date: "2026-10-07",
  time: "15:00",
  professionalId: "p1",
  patientId: "c1",
  patientName: "Ana Lima",
  procedureId: "x1",
  procedureName: "Limpeza de pele",
};

const nextFreeSlot = "2026-10-08T19:30:00Z";

beforeAll(() => {
  Element.prototype.hasPointerCapture ??= () => false;
  Element.prototype.setPointerCapture ??= () => {};
  Element.prototype.releasePointerCapture ??= () => {};
  Element.prototype.scrollIntoView ??= () => {};
});

beforeEach(() => {
  jest.useFakeTimers({ now: new Date("2026-10-07T12:00:00Z"), advanceTimers: true });
});

afterEach(() => {
  jest.useRealTimers();
});

describe("NewAppointmentDrawer", () => {
  function serveEmptyLookups() {
    mockFetch([
      { path: "/api/v1/appointments/availability?", body: { data: [] } },
      { path: "/api/v1/procedures/x1/professionals", body: { data: [] } },
      { path: "/api/v1/procedures/x1/rooms", body: { data: [] } },
      { path: "/api/v1/clients?", body: { data: [], meta: { current_page: 1, last_page: 1, per_page: 10, total: 0 } } },
      { path: "/api/v1/procedures?", body: { data: [], meta: { current_page: 1, last_page: 1, per_page: 10, total: 0 } } },
    ]);
  }

  it("Esc dentro do painel de busca fecha só o painel e devolve o foco ao campo, sem fechar o drawer", async () => {
    serveEmptyLookups();
    const onOpenChange = jest.fn();
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    renderWithProviders(<NewAppointmentDrawer open onOpenChange={onOpenChange} prefill={prefill} />);

    const patient = await screen.findByRole("button", { name: "Paciente *" });
    await user.click(patient);
    expect(screen.getByRole("searchbox", { name: "Buscar paciente" })).toHaveFocus();
    await user.keyboard("{Escape}");

    expect(screen.queryByRole("searchbox", { name: "Buscar paciente" })).not.toBeInTheDocument();
    expect(patient).toHaveFocus();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("Esc fora do painel de busca fecha o drawer", async () => {
    serveEmptyLookups();
    const onOpenChange = jest.fn();
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    renderWithProviders(<NewAppointmentDrawer open onOpenChange={onOpenChange} prefill={prefill} />);

    await user.click(await screen.findByLabelText("Data *"));
    await user.keyboard("{Escape}");

    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("ao reagendar mostra paciente e procedimento do prefill pelo nome mesmo fora da página carregada", async () => {
    serveEmptyLookups();

    renderWithProviders(<NewAppointmentDrawer open onOpenChange={jest.fn()} prefill={prefill} />);

    expect(await screen.findByRole("button", { name: "Paciente *" })).toHaveTextContent("Ana Lima");
    expect(screen.getByRole("button", { name: "Procedimento *" })).toHaveTextContent("Limpeza de pele");
  });

  it("no conflito de aparelho ao criar mostra o nome e o horário da reserva e o próximo horário livre preenche data e hora", async () => {
    const calls = mockFetch([
      {
        method: "POST",
        path: "/api/v1/appointments",
        status: 409,
        body: {
          error: true,
          code: "RESOURCE_CONFLICT",
          message: "Laser 1 está reservado das 15:00 às 16:00.",
          conflict: "equipment",
          resource: { id: "e1", name: "Laser 1", starts_at: "2026-10-07T18:00:00Z", ends_at: "2026-10-07T19:00:00Z" },
          suggestions: [nextFreeSlot],
        },
      },
      { path: "/api/v1/appointments/availability?", body: { data: ["2026-10-07T18:00:00Z", nextFreeSlot] } },
      { path: "/api/v1/procedures/x1/professionals", body: { data: [{ id: "p1", name: "Dra. Bia" }] } },
      { path: "/api/v1/procedures/x1/rooms", body: { data: [{ id: "r1", name: "Sala 1" }] } },
      { path: "/api/v1/clients?", body: { data: [], meta: { current_page: 1, last_page: 1, per_page: 10, total: 0 } } },
      { path: "/api/v1/procedures?", body: { data: [], meta: { current_page: 1, last_page: 1, per_page: 10, total: 0 } } },
    ]);
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });

    renderWithProviders(<NewAppointmentDrawer open onOpenChange={jest.fn()} prefill={prefill} />);

    const roomSelect = await screen.findByRole("combobox", { name: "Sala *" });
    await waitFor(() => expect(roomSelect).toBeEnabled());
    await user.click(roomSelect);
    await user.click(await screen.findByRole("option", { name: "Sala 1" }));
    await user.click(screen.getByRole("button", { name: /Confirmar agendamento/ }));

    expect(await screen.findByText("Equipamento em uso neste horário")).toBeInTheDocument();
    expect(screen.getByText("Laser 1 está reservado das 15:00 às 16:00.")).toBeInTheDocument();
    expect(calls).toContainEqual({ method: "POST", url: "/api/proxy/api/v1/appointments" });
    expect(toast.error).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Selecionar horário 16:30" }));

    expect(screen.getByLabelText("Data *")).toHaveValue("2026-10-08");
    expect(await screen.findByRole("combobox", { name: "Horário *" })).toHaveTextContent("16:30");
    expect(screen.queryByText("Laser 1 está reservado das 15:00 às 16:00.")).not.toBeInTheDocument();
  });

  describe("reaberta com o conteúdo anterior ainda montado pela animação de saída", () => {
    let exitAnimation: HTMLStyleElement;
    let show: (state: { open: boolean; prefill?: AppointmentPrefill }) => void;

    function ReopenableDrawer() {
      const [state, setState] = useState<{ open: boolean; prefill?: AppointmentPrefill }>({ open: true, prefill });
      show = setState;
      return <NewAppointmentDrawer open={state.open} onOpenChange={jest.fn()} prefill={state.prefill} />;
    }

    async function openWithPrefillTypeNotesAndClose() {
      serveEmptyLookups();
      const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
      renderWithProviders(<ReopenableDrawer />);
      await user.type(await screen.findByLabelText("Observações"), "Paciente pediu horário cedo");
      act(() => show({ open: false, prefill }));
      expect(screen.getByLabelText("Data *")).toHaveValue(prefill.date);
    }

    beforeEach(() => {
      exitAnimation = document.createElement("style");
      exitAnimation.textContent = "[data-state=closed] { animation-name: sheet-out; }";
      document.head.appendChild(exitAnimation);
    });

    afterEach(() => {
      exitAnimation.remove();
    });

    it("com outro prefill mostra só o prefill novo, sem observações nem paciente da abertura anterior", async () => {
      await openWithPrefillTypeNotesAndClose();

      act(() => show({ open: true, prefill: { date: "2026-10-20", time: "09:00" } }));

      await waitFor(() => expect(screen.getByLabelText("Data *")).toHaveValue("2026-10-20"));
      expect(screen.getByLabelText("Observações")).toHaveValue("");
      expect(screen.getByRole("button", { name: "Paciente *" })).not.toHaveTextContent("Ana Lima");
      expect(screen.getByRole("button", { name: "Procedimento *" })).not.toHaveTextContent("Limpeza de pele");
    });

    it("sem prefill mostra data e observações vazias", async () => {
      await openWithPrefillTypeNotesAndClose();

      act(() => show({ open: true }));

      await waitFor(() => expect(screen.getByLabelText("Data *")).toHaveValue(""));
      expect(screen.getByLabelText("Observações")).toHaveValue("");
      expect(screen.getByRole("button", { name: "Paciente *" })).not.toHaveTextContent("Ana Lima");
    });
  });
});
