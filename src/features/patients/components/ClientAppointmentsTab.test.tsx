import { screen } from "@testing-library/react";
import { mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { ClientAppointmentsTab } from "./ClientAppointmentsTab";

const pricedBotox = {
  id: "a1",
  status: "completed",
  starts_at: "2026-10-01T13:00:00Z",
  ends_at: "2026-10-01T14:00:00Z",
  price: "150.00",
  procedure: { id: "pr1", name: "Botox" },
  professional: { id: "p1", name: "Bruna" },
};

const unpricedPeeling = {
  ...pricedBotox,
  id: "a2",
  status: "confirmed",
  price: null,
  procedure: { id: "pr2", name: "Peeling" },
};

function serveAppointments(appointments: unknown[]) {
  mockFetch([
    {
      path: "/api/v1/clients/c1/appointments",
      body: {
        data: appointments,
        meta: { current_page: 1, last_page: 1, per_page: 15, total: appointments.length },
      },
    },
  ]);
}

describe("ClientAppointmentsTab", () => {
  it("lista o atendimento sem a coluna de valor a quem não vê preço", async () => {
    serveAppointments([pricedBotox]);

    renderWithProviders(<ClientAppointmentsTab clientId="c1" />, {
      permissions: ["appointments.view-own", "patients.view"],
    });

    expect(await screen.findByText("Botox")).toBeInTheDocument();
    expect(screen.getByText("Concluído")).toBeInTheDocument();
    expect(screen.queryByText(/R\$/)).not.toBeInTheDocument();
  });

  it("mostra o valor a quem vê preço e um travessão no lugar do preço ausente, nunca R$ 0,00", async () => {
    serveAppointments([pricedBotox, unpricedPeeling]);

    renderWithProviders(<ClientAppointmentsTab clientId="c1" />, {
      permissions: ["appointments.view-all"],
    });

    expect(await screen.findByText(/R\$\s150,00/)).toBeInTheDocument();
    const peelingRow = screen.getByText("Peeling").closest("li");
    expect(peelingRow).toHaveTextContent("—");
    expect(screen.queryByText(/R\$\s0,00/)).not.toBeInTheDocument();
  });

  it.each([
    { status: "no_show", label: "Falta" },
    { status: "pending", label: "Pendente" },
  ])("mostra o atendimento com status $status como $label", async ({ status, label }) => {
    serveAppointments([{ ...pricedBotox, status }]);

    renderWithProviders(<ClientAppointmentsTab clientId="c1" />, {
      permissions: ["appointments.view-own", "patients.view"],
    });

    expect(await screen.findByText(label)).toBeInTheDocument();
  });

  describe("acesso à tela de atendimento pela linha", () => {
    const rows = [
      { ...pricedBotox, id: "a1", status: "in_progress", procedure: { id: "pr1", name: "Botox" } },
      { ...pricedBotox, id: "a2", status: "completed", procedure: { id: "pr2", name: "Peeling" } },
      { ...pricedBotox, id: "a3", status: "confirmed", procedure: { id: "pr3", name: "Laser" } },
      { ...pricedBotox, id: "a4", status: "pending", procedure: { id: "pr4", name: "Limpeza" } },
      { ...pricedBotox, id: "a5", status: "cancelled", procedure: { id: "pr5", name: "Drenagem" } },
    ];

    it("torna link só as linhas em andamento e concluídas para quem vê prontuário, marcando a origem no histórico da paciente", async () => {
      serveAppointments(rows);

      renderWithProviders(<ClientAppointmentsTab clientId="c1" />, {
        permissions: ["patients.view", "medical-records.view"],
      });

      await screen.findByText("Botox");
      expect(screen.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
        "/appointments/a1/session?from=patient",
        "/appointments/a2/session?from=patient",
      ]);
    });

    it("não torna nenhuma linha link para quem não vê prontuário", async () => {
      serveAppointments(rows);

      renderWithProviders(<ClientAppointmentsTab clientId="c1" />, {
        permissions: ["patients.view", "appointments.view-all"],
      });

      await screen.findByText("Botox");
      expect(screen.queryByRole("link")).not.toBeInTheDocument();
    });
  });
});
