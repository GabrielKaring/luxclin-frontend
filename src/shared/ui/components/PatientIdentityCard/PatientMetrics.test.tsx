import { screen } from "@testing-library/react";
import { renderWithProviders } from "../../../../../tests/support/render";
import type { ClientSummary } from "@/shared/types/client";
import { PatientMetrics } from "./PatientMetrics";

const PRICE_VIEWER = ["financial.view-reports"];
const PROFESSIONAL = ["appointments.view-own", "medical-records.view"];

function loaded(totalInvestment: number | null) {
  const data: ClientSummary = {
    completed_sessions: 4,
    first_visit: null,
    last_visit: null,
    next_appointment: null,
    total_investment: totalInvestment,
  };
  return { data, isLoading: false, isError: false };
}

function metricLabels() {
  return screen.getAllByRole("term").map((term) => term.textContent);
}

describe("PatientMetrics", () => {
  it("mostra o investimento total em quatro colunas a quem vê preço", () => {
    const { container } = renderWithProviders(<PatientMetrics summary={loaded(1234.5)} />, {
      permissions: PRICE_VIEWER,
    });

    expect(metricLabels()).toEqual(["Sessões totais", "Última visita", "Próxima", "Investimento total"]);
    expect(screen.getByText(/R\$\s1\.234,50/)).toBeInTheDocument();
    expect(container.querySelector("dl")).toHaveClass("lg:grid-cols-4");
  });

  it("mostra cada valor do resumo sob o seu rótulo, com Nenhuma agendada sem próxima sessão", () => {
    renderWithProviders(<PatientMetrics summary={loaded(1234.5)} />, { permissions: PRICE_VIEWER });

    const values = screen.getAllByRole("definition").map((value) => value.textContent);
    expect(values).toEqual(["4", "Nenhuma ainda", "Nenhuma agendada", expect.stringMatching(/R\$\s1\.234,50/)]);
  });

  it.each([
    ["a quem não vê preço, mesmo com o valor preenchido", PROFESSIONAL, 1234.5],
    ["quando o valor vem nulo para quem vê preço", PRICE_VIEWER, null],
  ])("tira o investimento total e fecha a grade em três colunas %s", (_case, permissions, total) => {
    const { container } = renderWithProviders(<PatientMetrics summary={loaded(total)} />, {
      permissions,
    });

    expect(metricLabels()).toEqual(["Sessões totais", "Última visita", "Próxima"]);
    expect(screen.queryByText(/R\$/)).not.toBeInTheDocument();
    expect(container.querySelector("dl")).toHaveClass("lg:grid-cols-3");
  });

  it("mantém o investimento total com travessão quando o resumo falha para quem vê preço", () => {
    renderWithProviders(<PatientMetrics summary={{ isLoading: false, isError: true }} />, {
      permissions: PRICE_VIEWER,
    });

    expect(metricLabels()).toContain("Investimento total");
    expect(screen.queryByText(/R\$/)).not.toBeInTheDocument();
  });

  it("carrega com três esqueletos em três colunas a quem não vê preço", () => {
    renderWithProviders(<PatientMetrics summary={{ isLoading: true, isError: false }} />, {
      permissions: PROFESSIONAL,
    });

    const loading = screen.getByRole("status");
    expect(loading).toHaveClass("lg:grid-cols-3");
    expect(loading.querySelectorAll("[aria-hidden]")).toHaveLength(3);
  });
});
