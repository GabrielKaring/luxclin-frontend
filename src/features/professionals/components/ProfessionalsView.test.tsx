import { screen } from "@testing-library/react";
import { ClinicBillingProvider } from "@/shared/providers/clinic-billing-provider";
import { mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { ProfessionalsView } from "./ProfessionalsView";

const CLINIC_ACCESS_BLOCKED_BODY = {
  error: true,
  code: "CLINIC_ACCESS_BLOCKED",
  message:
    "O acesso da clínica está bloqueado até a assinatura ser regularizada. Os dados seguem guardados e podem ser exportados.",
  status: "blocked",
};

const FORBIDDEN_BODY = { error: true, code: "FORBIDDEN", message: "Acesso negado." };

describe("ProfessionalsView com a equipe recusada", () => {
  it.each([
    { caso: "clínica bloqueada", body: CLINIC_ACCESS_BLOCKED_BODY, shown: "O acesso da clínica está bloqueado", hidden: "Não conseguimos confirmar seu acesso" },
    { caso: "falta de permissão", body: FORBIDDEN_BODY, shown: "Não conseguimos confirmar seu acesso", hidden: "O acesso da clínica está bloqueado" },
  ])("por $caso mostra o aviso daquele motivo", async ({ body, shown, hidden }) => {
    mockFetch([{ path: "/api/proxy/api/v1/professionals", status: 403, body }]);

    renderWithProviders(
      <ClinicBillingProvider billing={{ canManage: false, contactName: "Marta Ribeiro" }}>
        <ProfessionalsView usesCommission={false} currentUserEmail="recepcao@clinica.com" />
      </ClinicBillingProvider>,
    );

    expect(await screen.findByText(shown)).toBeInTheDocument();
    expect(screen.queryByText(hidden)).not.toBeInTheDocument();
  });
});
