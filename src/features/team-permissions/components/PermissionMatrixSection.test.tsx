import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Toaster } from "sonner";
import { ClinicBillingProvider } from "@/shared/providers/clinic-billing-provider";
import { mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { PermissionMatrixSection } from "./PermissionMatrixSection";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: jest.fn(), push: jest.fn(), refresh: jest.fn(), back: jest.fn(), prefetch: jest.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/settings",
}));

const MATRIX = {
  modules: [
    {
      key: "appointments",
      label: "Agenda",
      permissions: [{ key: "appointments.create", label: "Criar agendamentos" }],
    },
  ],
  roles: [{ name: "receptionist", editable: true, permissions: [] }],
};

const TRIAL_EXPIRED_BODY = {
  error: true,
  code: "TRIAL_EXPIRED",
  message: "O período de teste terminou. Seus dados seguem disponíveis para consulta e exportação.",
  deletion_at: "2027-01-10T13:38:48.000000Z",
};

describe("PermissionMatrixSection", () => {
  it("salvar recusado com o teste vencido mostra ao owner a clínica em somente leitura e o caminho da assinatura", async () => {
    mockFetch([
      { path: "/api/proxy/api/v1/settings/permissions", body: { data: MATRIX } },
      {
        method: "PUT",
        path: "/api/proxy/api/v1/settings/permissions/receptionist",
        status: 403,
        body: TRIAL_EXPIRED_BODY,
      },
    ]);

    renderWithProviders(
      <ClinicBillingProvider billing={{ canManage: true, contactName: "Marta Ribeiro" }}>
        <PermissionMatrixSection />
        <Toaster />
      </ClinicBillingProvider>,
    );

    const user = userEvent.setup();
    await user.click(await screen.findByRole("checkbox", { name: "Criar agendamentos: Recepcionista" }));
    await user.click(screen.getByRole("button", { name: "Salvar permissões de Recepcionista" }));

    expect(await screen.findByText(/somente leitura/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ver assinatura" })).toHaveAttribute("href", "/billing");
    expect(screen.queryByText(/Não foi possível salvar/)).not.toBeInTheDocument();
  });
});
