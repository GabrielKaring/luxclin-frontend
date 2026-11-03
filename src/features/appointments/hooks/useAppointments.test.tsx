import { act, render, renderHook, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { Toaster } from "sonner";
import { ClinicBillingProvider } from "@/shared/providers/clinic-billing-provider";
import type { ClinicBilling } from "@/shared/types/billing";
import { mockFetch } from "../../../../tests/support/fetch";
import { createTestQueryClient, queryWrapper } from "../../../../tests/support/render";
import { useCancelAppointment } from "./useAppointments";

const OWNER: ClinicBilling = { canManage: true, contactName: "Marta Ribeiro" };

const CANCELED_SUBSCRIPTION_BODY = {
  error: true,
  code: "SUBSCRIPTION_INACTIVE",
  message: "A assinatura da clínica não está ativa.",
  status: "canceled",
};

async function cancelAppointment() {
  render(<Toaster />);
  const QueryWrapper = queryWrapper(createTestQueryClient());
  const wrapper = ({ children }: Readonly<{ children: ReactNode }>) => (
    <ClinicBillingProvider billing={OWNER}>
      <QueryWrapper>{children}</QueryWrapper>
    </ClinicBillingProvider>
  );
  const { result } = renderHook(() => useCancelAppointment(), { wrapper });
  await act(() => result.current.mutateAsync({ id: "a1", reason: "Paciente desmarcou" }).catch(() => undefined));
}

describe("useCancelAppointment com a escrita recusada", () => {
  it("no 403 de assinatura cancelada mostra ao owner o motivo e o caminho para reativar", async () => {
    mockFetch([
      { method: "PATCH", path: "/api/proxy/api/v1/appointments/a1/cancel", status: 403, body: CANCELED_SUBSCRIPTION_BODY },
    ]);

    await cancelAppointment();

    expect(await screen.findByText("A assinatura não está ativa e a clínica está em somente leitura.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Reativar" })).toHaveAttribute("href", "/billing/plans");
  });

  it("sem conexão mostra a mensagem de rede em português no lugar da do navegador", async () => {
    globalThis.fetch = jest.fn(() => Promise.reject(new TypeError("Failed to fetch"))) as typeof fetch;

    await cancelAppointment();

    expect(await screen.findByText("Não foi possível falar com o servidor. Verifique a conexão.")).toBeInTheDocument();
    expect(screen.queryByText("Failed to fetch")).not.toBeInTheDocument();
  });
});
