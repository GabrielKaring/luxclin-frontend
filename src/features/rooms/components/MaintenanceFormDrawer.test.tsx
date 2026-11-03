import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { fakeResponse } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { numberedRooms, roomId, serveRooms, type RecordedCall } from "../../../../tests/support/rooms";
import { MaintenanceFormDrawer } from "./MaintenanceFormDrawer";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), refresh: jest.fn(), back: jest.fn(), prefetch: jest.fn() }),
}));

function maintenanceRoutes({ method, url, body }: RecordedCall) {
  if (method === "GET" && url.pathname === "/api/proxy/api/v1/equipment/lookup") {
    return fakeResponse(200, { data: [{ id: "eq-laser", name: "Laser CO2" }] });
  }
  if (method === "POST" && url.pathname === "/api/proxy/api/v1/maintenance-windows") {
    return fakeResponse(201, { data: { id: "m1", ...(body as object), flagged_for_review: 0 } });
  }
  return undefined;
}

function fillPeriod() {
  fireEvent.change(screen.getByLabelText("Início *"), { target: { value: "2026-10-20T08:00" } });
  fireEvent.change(screen.getByLabelText("Fim *"), { target: { value: "2026-10-20T10:00" } });
}

describe("MaintenanceFormDrawer", () => {
  it("na manutenção de sala pede todas as salas, inclusive inativas, e agenda na 16ª sala escolhida na página 2", async () => {
    const server = serveRooms(numberedRooms(18, [3]), maintenanceRoutes);
    const posts = () => server.calls.filter((call) => call.method === "POST");
    const user = userEvent.setup();
    renderWithProviders(<MaintenanceFormDrawer onClose={jest.fn()} />);

    fillPeriod();
    await user.click(screen.getByRole("button", { name: "Sala *" }));
    expect(await screen.findByRole("button", { name: "Sala 03" })).toBeInTheDocument();
    expect(server.roomParams()[0]).toEqual({ page: "1", per_page: "10" });

    await user.click(screen.getByRole("button", { name: "Página 2" }));
    await user.click(await screen.findByRole("button", { name: "Sala 16" }));
    expect(posts()).toHaveLength(0);
    await user.click(screen.getByRole("button", { name: "Agendar manutenção" }));

    await waitFor(() => expect(posts()).toHaveLength(1));
    expect(posts()[0].body).toMatchObject({ maintainable_type: "room", maintainable_id: roomId(16) });
  });

  it("avisa, antes de agendar, que os agendamentos do recurso escolhido no período irão para revisão", async () => {
    const server = serveRooms(numberedRooms(3), maintenanceRoutes);
    const user = userEvent.setup();
    renderWithProviders(<MaintenanceFormDrawer onClose={jest.fn()} />);

    const submit = await screen.findByRole("button", { name: "Agendar manutenção" });
    expect(submit).toHaveAccessibleDescription("Os agendamentos desta sala no período irão para revisão.");

    await user.selectOptions(screen.getByLabelText("Tipo de recurso *"), "equipment");

    expect(submit).toHaveAccessibleDescription(
      "Os agendamentos com este equipamento no período irão para revisão.",
    );
    expect(server.calls.some((call) => call.method === "POST")).toBe(false);
  });

  it("sem sala escolhida avisa no campo de sala, leva o foco para ele e não agenda", async () => {
    const server = serveRooms(numberedRooms(3), maintenanceRoutes);
    const user = userEvent.setup();
    renderWithProviders(<MaintenanceFormDrawer onClose={jest.fn()} />);

    fillPeriod();
    await user.click(screen.getByRole("button", { name: "Agendar manutenção" }));

    expect(await screen.findByText("Escolha o recurso")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sala *" })).toHaveFocus();
    expect(server.calls.some((call) => call.method === "POST")).toBe(false);
  });

  it("na manutenção de equipamento continua escolhendo o aparelho pela lista de equipamentos", async () => {
    const server = serveRooms(numberedRooms(3), maintenanceRoutes);
    const user = userEvent.setup();
    renderWithProviders(<MaintenanceFormDrawer onClose={jest.fn()} />);

    await user.selectOptions(screen.getByLabelText("Tipo de recurso *"), "equipment");
    await screen.findByRole("option", { name: "Laser CO2" });
    await user.selectOptions(screen.getByLabelText("Equipamento *"), "eq-laser");
    fillPeriod();
    await user.click(screen.getByRole("button", { name: "Agendar manutenção" }));

    await waitFor(() => expect(server.calls.some((call) => call.method === "POST")).toBe(true));
    expect(server.calls.find((call) => call.method === "POST")?.body).toMatchObject({
      maintainable_type: "equipment",
      maintainable_id: "eq-laser",
    });
  });
});
