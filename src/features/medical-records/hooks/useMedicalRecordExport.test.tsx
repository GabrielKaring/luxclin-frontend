import { act, render, renderHook, screen } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { Toaster } from "sonner";
import { ClinicBillingProvider } from "@/shared/providers/clinic-billing-provider";
import type { ClinicBilling } from "@/shared/types/billing";
import { mockFetch } from "../../../../tests/support/fetch";
import { createTestQueryClient } from "../../../../tests/support/render";
import { useMedicalRecordExport } from "./useMedicalRecordExport";

const EXPORT_PATH = "/api/proxy/api/v1/clients/client-1/medical-record.pdf";

const OWNER: ClinicBilling = { canManage: true, contactName: "Marta Ribeiro" };
const TEAM: ClinicBilling = { canManage: false, contactName: "Marta Ribeiro" };

const CLINIC_ACCESS_BLOCKED_BODY = {
  error: true,
  code: "CLINIC_ACCESS_BLOCKED",
  message:
    "O acesso da clínica está bloqueado até a assinatura ser regularizada. Os dados seguem guardados e podem ser exportados.",
  status: "blocked",
};

const PLAN_UPGRADE_BODY = {
  error: true,
  code: "PLAN_UPGRADE_REQUIRED",
  message: "Este recurso não faz parte do plano atual da clínica.",
  module: "financial",
  required_plan: "profissional",
};

const FORBIDDEN_BODY = { error: true, code: "FORBIDDEN", message: "Acesso negado." };

async function exportRefused(billing: ClinicBilling) {
  const client = createTestQueryClient();
  const wrapper = ({ children }: Readonly<{ children: ReactNode }>) => (
    <QueryClientProvider client={client}>
      <ClinicBillingProvider billing={billing}>{children}</ClinicBillingProvider>
    </QueryClientProvider>
  );
  render(<Toaster />);
  const { result } = renderHook(() => useMedicalRecordExport(), { wrapper });

  await act(async () => {
    await result.current.mutateAsync("client-1").catch(() => undefined);
  });
}

describe("useMedicalRecordExport com a exportação recusada", () => {
  it("por clínica bloqueada mostra ao owner o motivo e o caminho da reativação", async () => {
    mockFetch([{ path: EXPORT_PATH, status: 403, body: CLINIC_ACCESS_BLOCKED_BODY }]);

    await exportRefused(OWNER);

    expect(await screen.findByText("O acesso da clínica está bloqueado.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Reativar" })).toHaveAttribute("href", "/billing/plans");
  });

  it("por plano mostra à equipe o responsável por mudar o plano, sem link", async () => {
    mockFetch([{ path: EXPORT_PATH, status: 403, body: PLAN_UPGRADE_BODY }]);

    await exportRefused(TEAM);

    expect(await screen.findByText("Este recurso não faz parte do plano atual da clínica.")).toBeInTheDocument();
    expect(screen.getByText("Fale com Marta Ribeiro para mudar o plano da clínica.")).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("sem permissão mantém a mensagem da exportação, sem caminho da assinatura", async () => {
    mockFetch([{ path: EXPORT_PATH, status: 403, body: FORBIDDEN_BODY }]);

    await exportRefused(OWNER);

    expect(await screen.findByText("Você não tem permissão para exportar o prontuário.")).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("sem conexão mostra a mensagem de falta de conexão, não a genérica da exportação", async () => {
    globalThis.fetch = jest.fn().mockRejectedValue(new TypeError("Failed to fetch"));

    await exportRefused(OWNER);

    expect(await screen.findByText("Não foi possível falar com o servidor. Verifique a conexão.")).toBeInTheDocument();
    expect(screen.queryByText("Não foi possível exportar o prontuário. Tente novamente.")).not.toBeInTheDocument();
  });
});
