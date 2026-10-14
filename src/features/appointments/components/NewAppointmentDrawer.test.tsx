import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { NewAppointmentDrawer } from "./NewAppointmentDrawer";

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
      { path: "/api/v1/clients?active=true", body: { data: [] } },
      { path: "/api/v1/procedures?page=1", body: { data: [] } },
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
});
