import { screen } from "@testing-library/react";
import { ClinicBillingProvider } from "@/shared/providers/clinic-billing-provider";
import { mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { ProfessionalPanel } from "./ProfessionalPanel";

const PLAN_UPGRADE_BODY = {
  error: true,
  code: "PLAN_UPGRADE_REQUIRED",
  message: "Este recurso não faz parte do plano atual da clínica.",
  module: "financial",
  required_plan: "profissional",
};

const FORBIDDEN_BODY = { error: true, code: "FORBIDDEN", message: "Acesso negado." };

describe("ProfessionalPanel", () => {
  it.each([
    ["recurso fora do plano", PLAN_UPGRADE_BODY, "Disponível no plano Profissional", "Sem permissão de acesso"],
    ["perfil sem permissão", FORBIDDEN_BODY, "Sem permissão de acesso", "Disponível no plano Profissional"],
  ])("com 403 de %s mostra o aviso correspondente no lugar dos indicadores", async (_, body, shown, hidden) => {
    mockFetch([{ path: "/api/proxy/api/v1/dashboard/professional", status: 403, body }]);

    renderWithProviders(
      <ClinicBillingProvider billing={{ canManage: false, contactName: "Emiliano Lucio Sales Neto" }}>
        <ProfessionalPanel greeting="Bom dia, Ana" today="Terça, 13 de outubro" />
      </ClinicBillingProvider>,
    );

    expect(await screen.findByText(shown)).toBeInTheDocument();
    expect(screen.queryByText(hidden)).not.toBeInTheDocument();
    expect(screen.queryByText("Não foi possível carregar os seus indicadores")).not.toBeInTheDocument();
  });
});
