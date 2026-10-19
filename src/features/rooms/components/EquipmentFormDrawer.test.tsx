import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { fakeResponse } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { numberedRooms, roomId, serveRooms, type RecordedCall } from "../../../../tests/support/rooms";
import type { Equipment } from "@/shared/types/equipment";
import { EquipmentFormDrawer } from "./EquipmentFormDrawer";

function acceptEquipmentWrites({ method, url }: RecordedCall) {
  if (method === "POST" && url.pathname === "/api/proxy/api/v1/equipment") return fakeResponse(201, { data: {} });
  if (method === "PUT" && url.pathname === "/api/proxy/api/v1/equipment/eq-1") return fakeResponse(200, { data: {} });
  return undefined;
}

const equipmentInRoom16: Equipment = {
  id: "eq-1",
  name: "Laser CO2",
  model: null,
  serial_number: null,
  is_active: true,
  room_id: roomId(16),
  room: { id: roomId(16), name: "Sala do laser", capacity: 1, is_active: true, created_at: "2026-01-01T00:00:00Z" },
  sessions_count: 0,
  created_at: "2026-01-01T00:00:00Z",
};

describe("EquipmentFormDrawer, sala do aparelho", () => {
  it("pede só salas ativas em páginas de 10 e cria o aparelho na 16ª sala escolhida na página 2", async () => {
    const server = serveRooms(numberedRooms(18, [3]), acceptEquipmentWrites);
    const posts = () => server.calls.filter((call) => call.method === "POST");
    const user = userEvent.setup();
    renderWithProviders(<EquipmentFormDrawer onClose={jest.fn()} />);

    await user.type(screen.getByLabelText("Nome *"), "Maca");
    await user.click(screen.getByRole("button", { name: "Sala (opcional)" }));
    await screen.findByRole("button", { name: "Sala 11" });
    expect(server.roomParams()[0]).toEqual({ active: "true", page: "1", per_page: "10" });

    await user.click(screen.getByRole("button", { name: "Página 2" }));
    await user.click(await screen.findByRole("button", { name: "Sala 16" }));
    expect(posts()).toHaveLength(0);
    await user.click(screen.getByRole("button", { name: "Criar equipamento" }));

    await waitFor(() => expect(posts()).toHaveLength(1));
    expect(posts()[0].body).toMatchObject({ name: "Maca", room_id: roomId(16) });
  });

  it("na edição mostra a sala atual pelo nome do aparelho fora da página e Portátil salva sem sala", async () => {
    const server = serveRooms(numberedRooms(18), acceptEquipmentWrites);
    const user = userEvent.setup();
    renderWithProviders(<EquipmentFormDrawer equipment={equipmentInRoom16} onClose={jest.fn()} />);

    const trigger = screen.getByRole("button", { name: "Sala (opcional)" });
    await user.click(trigger);
    await screen.findByRole("button", { name: "Sala 01" });
    expect(trigger).toHaveTextContent("Sala do laser");

    await user.click(screen.getByRole("button", { name: "Portátil (sem sala fixa)" }));
    await user.click(screen.getByRole("button", { name: "Salvar" }));

    await waitFor(() => expect(server.calls.some((call) => call.method === "PUT")).toBe(true));
    expect(server.calls.find((call) => call.method === "PUT")?.body).toMatchObject({ room_id: null });
  });
});
