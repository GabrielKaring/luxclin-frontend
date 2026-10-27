import { render, screen, within } from "@testing-library/react";
import type { Commission } from "@/shared/types/financial";
import { CommissionsTable } from "./CommissionsTable";

const COMMISSIONS: Commission[] = [
  {
    id: "c1",
    appointment_date: "2026-10-14",
    procedure_name: "Limpeza de pele",
    professional_name: "Ana Lima",
    price: 200,
    commission_type: "percentage",
    commission_value: 30,
    amount: 60,
    status: "open",
  },
  {
    id: "c2",
    appointment_date: "2026-10-15",
    procedure_name: "Peeling",
    professional_name: "Bruno Reis",
    price: 300,
    commission_type: "fixed",
    commission_value: 45,
    amount: 45,
    status: "open",
  },
];

function cards() {
  return within(screen.getByRole("list", { name: "Comissões do período" })).getAllByRole("listitem");
}

describe("CommissionsTable em cartões", () => {
  it("cada cartão traz data, procedimento, profissional, valor cobrado, comissão combinada e valor creditado, com o total da página", () => {
    render(<CommissionsTable commissions={COMMISSIONS} showProfessional isLoading={false} paged />);

    const [first] = cards();
    expect(within(first).getByText("14/10/2026")).toBeInTheDocument();
    expect(within(first).getByText("Limpeza de pele")).toBeInTheDocument();
    expect(within(first).getByText("Ana Lima")).toBeInTheDocument();
    expect(within(first).getByText("R$ 200,00")).toBeInTheDocument();
    expect(within(first).getByText("30%")).toBeInTheDocument();
    expect(within(first).getByText("R$ 60,00")).toBeInTheDocument();

    const total = screen.getAllByText("Total desta página").find((element) => element.tagName !== "TH");
    expect(total?.parentElement).toHaveTextContent(/Valor cobradoR\$\s500,00/);
    expect(total?.parentElement).toHaveTextContent(/Valor creditadoR\$\s105,00/);
  });

  it("sem a visão dos relatórios o cartão não mostra o profissional", () => {
    render(<CommissionsTable commissions={COMMISSIONS} showProfessional={false} isLoading={false} />);

    const [first] = cards();
    expect(within(first).queryByText("Ana Lima")).not.toBeInTheDocument();
    expect(within(first).queryByText("Profissional")).not.toBeInTheDocument();
  });

  it.each([
    ["sem filtro", false, "Nenhuma comissão registrada neste período"],
    ["com filtro", true, "Nenhuma comissão deste profissional no período"],
  ])("sem comissões e %s de profissional, cartões e tabela avisam o vazio certo", (_, filtered, message) => {
    render(<CommissionsTable commissions={[]} showProfessional isLoading={false} filtered={filtered} />);

    expect(screen.queryByRole("list", { name: "Comissões do período" })).not.toBeInTheDocument();
    expect(screen.getAllByText(message)).toHaveLength(2);
  });
});

describe("CommissionsTable na tabela", () => {
  it("de md a lg todas as células e cabeçalhos do extrato, inclusive o total, usam o recuo lateral menor", () => {
    render(<CommissionsTable commissions={COMMISSIONS} showProfessional isLoading={false} />);

    const table = screen.getByRole("table", { name: "Comissões do período" });
    const cells = within(table).getAllByRole("columnheader");
    cells.push(...within(table).getAllByRole("rowheader"), ...within(table).getAllByRole("cell"));

    expect(cells.length).toBeGreaterThan(6);
    for (const cell of cells) {
      expect(cell).toHaveClass("md:max-lg:px-3");
    }
  });
});
