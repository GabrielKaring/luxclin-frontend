import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { fakeResponse } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { EquipmentPanel } from "./EquipmentPanel";
import { MaintenancePanel } from "./MaintenancePanel";

jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

const META = { current_page: 1, last_page: 1, per_page: 15, total: 1 };

const EQUIPMENT_LIST = {
  data: [
    {
      id: "e1",
      name: "Laser Lavieen",
      model: null,
      serial_number: null,
      is_active: true,
      room_id: null,
      room: null,
      sessions_count: 0,
      created_at: "2026-10-01T10:00:00Z",
    },
  ],
  meta: META,
};

const WINDOW = {
  id: "m1",
  resource: { type: "equipment", id: "e1", name: "Laser Lavieen" },
  starts_at: "2026-10-14T12:00:00Z",
  ends_at: "2026-10-17T02:00:00Z",
  notes: null,
  created_at: "2026-10-10T10:00:00Z",
};

function occupancy(underMaintenance: boolean) {
  return {
    data: {
      date: "2026-10-14",
      rate: 0,
      busy_minutes: 0,
      available_minutes: 600,
      maintenance_upcoming: 0,
      equipment: [
        {
          id: "e1",
          name: "Laser Lavieen",
          room: null,
          is_active: true,
          status: underMaintenance ? "maintenance" : "free",
          rate: 0,
          busy_minutes: 0,
          in_use: null,
          maintenance: underMaintenance ? { window_id: "m1", ends_at: WINDOW.ends_at, notes: null } : null,
        },
      ],
    },
  };
}

function backend() {
  let cancelled = false;
  globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? "GET";
    if (method === "DELETE" && url.endsWith("/api/proxy/api/v1/maintenance-windows/m1")) {
      cancelled = true;
      return fakeResponse(204, {});
    }
    if (url.includes("/api/proxy/api/v1/equipment/occupancy")) return fakeResponse(200, occupancy(!cancelled));
    if (url.includes("/api/proxy/api/v1/equipment")) return fakeResponse(200, EQUIPMENT_LIST);
    if (url.includes("/api/proxy/api/v1/maintenance-windows")) {
      return fakeResponse(200, { data: cancelled ? [] : [WINDOW], meta: META });
    }
    return fakeResponse(404, { code: "NOT_FOUND" });
  }) as typeof fetch;
}

describe("MaintenancePanel", () => {
  it("cancelar a manutenção pelo card do celular confirma, some da lista e a ocupação do aparelho deixa de mostrar a manutenção sem recarregar", async () => {
    const user = userEvent.setup();
    backend();
    renderWithProviders(
      <>
        <EquipmentPanel onCreate={jest.fn()} />
        <MaintenancePanel onCreate={jest.fn()} />
      </>,
    );

    const equipmentCard = await screen.findByRole("list", { name: "Equipamentos da clínica" });
    await waitFor(() => expect(equipmentCard).toHaveTextContent("previsão de retorno 16/10/2026"));

    const maintenanceCards = await screen.findByRole("list", { name: "Manutenções da clínica" });
    await user.click(within(maintenanceCards).getByRole("button", { name: "Cancelar manutenção de Laser Lavieen" }));
    const dialog = await screen.findByRole("dialog", { name: "Cancelar manutenção" });
    expect(dialog).toHaveTextContent("Laser Lavieen");
    await user.click(within(dialog).getByRole("button", { name: "Cancelar manutenção" }));

    await waitFor(() => expect(equipmentCard).toHaveTextContent("Livre"));
    expect(equipmentCard).not.toHaveTextContent("previsão de retorno");
    expect(await screen.findByText("Nenhuma manutenção agendada")).toBeInTheDocument();
  });
});
