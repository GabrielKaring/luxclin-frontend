import { screen, within } from "@testing-library/react";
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

const ESSENCIAL_MATRIX = {
  modules: [
    {
      key: "appointments",
      label: "Agenda",
      available: true,
      required_plan: null,
      permissions: [
        { key: "appointments.check-in", label: "Fazer check-in" },
        { key: "appointments.view-own", label: "Ver a própria agenda" },
      ],
    },
    {
      key: "financial",
      label: "Financeiro",
      available: false,
      required_plan: "profissional",
      permissions: [
        { key: "financial.view-reports", label: "Ver relatórios financeiros" },
        { key: "financial.view-own-commissions", label: "Ver as próprias comissões" },
      ],
    },
    {
      key: "analytics",
      label: "Análises",
      available: false,
      required_plan: "premium",
      permissions: [{ key: "analytics.view", label: "Ver análises" }],
    },
  ],
  roles: [
    {
      name: "professional",
      editable: true,
      permissions: ["appointments.check-in", "financial.view-own-commissions"],
    },
    { name: "receptionist", editable: true, permissions: ["appointments.check-in"] },
  ],
};

function putBodies(): unknown[] {
  return (globalThis.fetch as jest.Mock).mock.calls
    .filter(([, init]) => (init as RequestInit | undefined)?.method === "PUT")
    .map(([, init]) => JSON.parse(String((init as RequestInit).body)));
}

function renderSection(permissions: string[] = []) {
  renderWithProviders(
    <ClinicBillingProvider billing={{ canManage: true, contactName: "Marta Ribeiro" }}>
      <PermissionMatrixSection />
      <Toaster />
    </ClinicBillingProvider>,
    { permissions },
  );
}

const ROLE_ORIGIN = "O papel de cada pessoa é escolhido ao convidá-la em Equipe ou ao cadastrá-la em Profissionais.";

function roleOriginParagraph() {
  return screen.getByText((_, element) => element?.tagName === "P" && element.textContent === ROLE_ORIGIN);
}

describe("PermissionMatrixSection", () => {
  it("diz onde o papel de cada pessoa é escolhido, com Equipe levando à seção Equipe para quem vê a equipe", async () => {
    mockFetch([{ path: "/api/proxy/api/v1/settings/permissions", body: { data: MATRIX } }]);

    renderSection(["users.view"]);

    expect(within(roleOriginParagraph()).getByRole("link", { name: "Equipe" })).toHaveAttribute(
      "href",
      "/settings?section=team",
    );
  });

  it("mostra Equipe como texto, sem link, para quem não vê a equipe", async () => {
    mockFetch([{ path: "/api/proxy/api/v1/settings/permissions", body: { data: MATRIX } }]);

    renderSection();

    expect(within(roleOriginParagraph()).queryByRole("link")).not.toBeInTheDocument();
  });

  it("item de módulo fora do plano que o papel não tem aparece desmarcado e travado, descrito pelo plano que o libera", async () => {
    mockFetch([{ path: "/api/proxy/api/v1/settings/permissions", body: { data: ESSENCIAL_MATRIX } }]);

    renderSection();

    const reports = await screen.findByRole("checkbox", { name: "Ver relatórios financeiros: Recepcionista" });
    const analytics = screen.getByRole("checkbox", { name: "Ver análises: Recepcionista" });

    expect(reports).not.toBeChecked();
    expect(reports).toBeDisabled();
    expect(reports).toHaveAccessibleDescription("Disponível no plano Profissional");
    expect(analytics).not.toBeChecked();
    expect(analytics).toBeDisabled();
    expect(analytics).toHaveAccessibleDescription("Disponível no plano Premium");
    expect(screen.getByRole("checkbox", { name: "Fazer check-in: Recepcionista" })).toBeEnabled();
  });

  it("permissão congelada fica marcada e travada e volta no PUT ao salvar outra mudança do papel", async () => {
    mockFetch([
      { path: "/api/proxy/api/v1/settings/permissions", body: { data: ESSENCIAL_MATRIX } },
      {
        method: "PUT",
        path: "/api/proxy/api/v1/settings/permissions/professional",
        body: {
          data: {
            name: "professional",
            editable: true,
            permissions: ["appointments.check-in", "appointments.view-own", "financial.view-own-commissions"],
          },
        },
      },
    ]);

    renderSection();

    const user = userEvent.setup();
    const frozen = await screen.findByRole("checkbox", { name: "Ver as próprias comissões: Profissional" });
    await user.click(frozen);

    expect(frozen).toBeChecked();
    expect(frozen).toBeDisabled();

    await user.click(screen.getByRole("checkbox", { name: "Ver a própria agenda: Profissional" }));
    await user.click(screen.getByRole("button", { name: "Salvar permissões de Profissional" }));

    expect(await screen.findByText("Permissões de Profissional salvas.")).toBeInTheDocument();
    expect(putBodies()).toEqual([
      {
        permissions: ["appointments.check-in", "appointments.view-own", "financial.view-own-commissions"],
      },
    ]);
  });

  it("o módulo da assinatura aparece na matriz e a permissão dele volta no PUT ao salvar outra mudança do papel", async () => {
    const withBilling = {
      modules: [
        ...MATRIX.modules,
        {
          key: "billing",
          label: "Assinatura",
          available: true,
          required_plan: null,
          permissions: [{ key: "billing.manage", label: "Gerenciar assinatura" }],
        },
      ],
      roles: [{ name: "receptionist", editable: true, permissions: ["billing.manage"] }],
    };
    mockFetch([
      { path: "/api/proxy/api/v1/settings/permissions", body: { data: withBilling } },
      {
        method: "PUT",
        path: "/api/proxy/api/v1/settings/permissions/receptionist",
        body: {
          data: { name: "receptionist", editable: true, permissions: ["appointments.create", "billing.manage"] },
        },
      },
    ]);

    renderSection();

    const user = userEvent.setup();
    expect(await screen.findByRole("checkbox", { name: "Gerenciar assinatura: Recepcionista" })).toBeChecked();

    await user.click(screen.getByRole("checkbox", { name: "Criar agendamentos: Recepcionista" }));
    await user.click(screen.getByRole("button", { name: "Salvar permissões de Recepcionista" }));

    expect(await screen.findByText("Permissões de Recepcionista salvas.")).toBeInTheDocument();
    expect(putBodies()).toEqual([{ permissions: ["appointments.create", "billing.manage"] }]);
  });

  it("recusa 422 em details.permissions.N aparece na célula da permissão enviada naquela posição", async () => {
    mockFetch([
      { path: "/api/proxy/api/v1/settings/permissions", body: { data: ESSENCIAL_MATRIX } },
      {
        method: "PUT",
        path: "/api/proxy/api/v1/settings/permissions/receptionist",
        status: 422,
        body: {
          error: true,
          code: "VALIDATION_ERROR",
          message: "Os dados fornecidos são inválidos.",
          details: { "permissions.1": ["A permissão informada não pode ser concedida."] },
        },
      },
    ]);

    renderSection();

    const user = userEvent.setup();
    const viewOwn = await screen.findByRole("checkbox", { name: "Ver a própria agenda: Recepcionista" });
    await user.click(viewOwn);
    await user.click(screen.getByRole("button", { name: "Salvar permissões de Recepcionista" }));

    expect(await screen.findByText("Recepcionista não foi salvo: 1 permissão com erro.")).toBeInTheDocument();
    expect(viewOwn).toHaveAccessibleDescription("A permissão informada não pode ser concedida.");
    expect(screen.getByRole("checkbox", { name: "Fazer check-in: Recepcionista" })).not.toHaveAccessibleDescription(
      "A permissão informada não pode ser concedida.",
    );
  });

  it("salvar recusado com o teste vencido mostra ao owner a clínica em somente leitura e o caminho para assinar", async () => {
    mockFetch([
      { path: "/api/proxy/api/v1/settings/permissions", body: { data: MATRIX } },
      {
        method: "PUT",
        path: "/api/proxy/api/v1/settings/permissions/receptionist",
        status: 403,
        body: TRIAL_EXPIRED_BODY,
      },
    ]);

    renderSection();

    const user = userEvent.setup();
    await user.click(await screen.findByRole("checkbox", { name: "Criar agendamentos: Recepcionista" }));
    await user.click(screen.getByRole("button", { name: "Salvar permissões de Recepcionista" }));

    expect(await screen.findByText(/somente leitura/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Assinar" })).toHaveAttribute("href", "/billing/plans");
    expect(screen.queryByText(/Não foi possível salvar/)).not.toBeInTheDocument();
  });
});
