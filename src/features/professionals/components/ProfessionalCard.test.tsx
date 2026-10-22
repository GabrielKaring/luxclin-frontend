import { screen } from "@testing-library/react";
import { professional } from "../../../../tests/support/factories";
import { renderWithProviders } from "../../../../tests/support/render";
import { ProfessionalCard } from "./ProfessionalCard";

const NO_ACTIONS = {
  onEdit: jest.fn(),
  onAbsences: jest.fn(),
  onToggleActive: jest.fn(),
  canToggleActive: () => false,
};

function renderCard(role: string | null) {
  renderWithProviders(
    <ProfessionalCard
      professional={professional({ role })}
      metrics={null}
      usesCommission={false}
      actions={NO_ACTIONS}
    />,
  );
}

describe("ProfessionalCard", () => {
  it.each([
    { role: "owner", label: "Proprietário" },
    { role: "receptionist", label: "Recepcionista" },
  ])("mostra o papel $role com o rótulo $label", ({ role, label }) => {
    renderCard(role);

    expect(screen.getByText(`Papel: ${label}`)).toBeInTheDocument();
  });

  it("sem papel não mostra a linha de papel", () => {
    renderCard(null);

    expect(screen.queryByText(/^Papel:/)).not.toBeInTheDocument();
  });
});
