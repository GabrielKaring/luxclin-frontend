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
});
