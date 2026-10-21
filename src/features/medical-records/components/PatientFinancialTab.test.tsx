import { screen } from "@testing-library/react";
import { mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { PatientFinancialTab } from "./PatientFinancialTab";

const completedSession = {
  status: "completed",
  starts_at: "2026-10-01T13:00:00Z",
  ends_at: "2026-10-01T14:00:00Z",
  professional: { id: "p1", name: "Bruna" },
};

describe("PatientFinancialTab", () => {
  it("mostra um travessão no lugar do preço ausente, nunca R$ 0,00", async () => {
    mockFetch([
      {
        path: "/api/v1/clients/c1/appointments",
        body: {
          data: [
            { ...completedSession, id: "a1", price: "150.00", procedure: { id: "pr1", name: "Botox" } },
            { ...completedSession, id: "a2", price: null, procedure: { id: "pr2", name: "Peeling" } },
          ],
          meta: { current_page: 1, last_page: 1, per_page: 15, total: 2 },
        },
      },
    ]);

    renderWithProviders(<PatientFinancialTab patientId="c1" />);

    expect(await screen.findByText(/R\$\s150,00/)).toBeInTheDocument();
    expect(screen.getByText("Peeling").closest("li")).toHaveTextContent("—");
    expect(screen.queryByText(/R\$\s0,00/)).not.toBeInTheDocument();
  });
});
