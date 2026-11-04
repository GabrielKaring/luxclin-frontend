import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Toaster } from "sonner";
import { ClinicBillingProvider } from "@/shared/providers/clinic-billing-provider";
import { fakeResponse, holdRequests, mockFetch } from "../../../../tests/support/fetch";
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

const ME_AS_RECEPTIONIST = {
  path: "/api/proxy/api/v1/me",
  body: { data: { id: "u1", name: "Bia", roles: ["receptionist"], permissions: [], is_active: true } },
};

function putBodies(): unknown[] {
  return (globalThis.fetch as jest.Mock).mock.calls
    .filter(([, init]) => (init as RequestInit | undefined)?.method === "PUT")
    .map(([, init]) => JSON.parse(String((init as RequestInit).body)));
}

function renderSection(permissions: string[] = []) {
  return renderWithProviders(
    <ClinicBillingProvider billing={{ canManage: true, contactName: "Marta Ribeiro" }}>
      <PermissionMatrixSection />
      <Toaster />
    </ClinicBillingProvider>,
    { permissions },
  );
}

function inTable() {
  return within(screen.getByRole("table"));
}

function outsideTable(elements: HTMLElement[]): HTMLElement[] {
  const table = screen.getByRole("table");

  return elements.filter((element) => !table.contains(element));
}

function roleListSave(label: string): HTMLElement[] {
  return outsideTable(screen.queryAllByRole("button", { name: `Salvar permissões de ${label}` }));
}

async function chooseRole(user: ReturnType<typeof userEvent.setup>, option: string) {
  await user.click(screen.getByRole("combobox", { name: "Papel" }));
  await user.click(await screen.findByRole("option", { name: option }));
}

const OWNER_FIRST_MATRIX = {
  ...ESSENCIAL_MATRIX,
  roles: [{ name: "owner", editable: false, permissions: ["appointments.check-in"] }, ...ESSENCIAL_MATRIX.roles],
};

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
    await user.click(inTable().getByRole("button", { name: "Salvar permissões de Profissional" }));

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
    await user.click(inTable().getByRole("button", { name: "Salvar permissões de Recepcionista" }));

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
    await user.click(inTable().getByRole("button", { name: "Salvar permissões de Recepcionista" }));

    expect(await screen.findByText("Recepcionista não foi salvo: 1 permissão com erro.")).toBeInTheDocument();
    expect(viewOwn).toHaveAccessibleDescription("A permissão informada não pode ser concedida.");
    expect(screen.getByRole("checkbox", { name: "Fazer check-in: Recepcionista" })).not.toHaveAccessibleDescription(
      "A permissão informada não pode ser concedida.",
    );
  });

  it("erro do servidor com details não vira erro na célula da permissão e mostra a falha genérica do papel", async () => {
    mockFetch([
      { path: "/api/proxy/api/v1/settings/permissions", body: { data: ESSENCIAL_MATRIX } },
      {
        method: "PUT",
        path: "/api/proxy/api/v1/settings/permissions/receptionist",
        status: 500,
        body: {
          error: true,
          code: "INTERNAL_ERROR",
          message: "SQLSTATE[08006] connection refused",
          details: { "permissions.1": ["SQLSTATE[23503] foreign key violation"] },
        },
      },
    ]);

    renderSection();

    const user = userEvent.setup();
    const viewOwn = await screen.findByRole("checkbox", { name: "Ver a própria agenda: Recepcionista" });
    await user.click(viewOwn);
    await user.click(inTable().getByRole("button", { name: "Salvar permissões de Recepcionista" }));

    expect(await screen.findByText("Não foi possível salvar as permissões de Recepcionista.")).toBeInTheDocument();
    expect(viewOwn).not.toHaveAccessibleDescription(expect.stringContaining("SQLSTATE"));
    expect(screen.queryByText(/SQLSTATE/)).not.toBeInTheDocument();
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
    await user.click(inTable().getByRole("button", { name: "Salvar permissões de Recepcionista" }));

    expect(await screen.findByText(/somente leitura/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Assinar" })).toHaveAttribute("href", "/billing/plans");
    expect(screen.queryByText(/Não foi possível salvar/)).not.toBeInTheDocument();
  });

  describe("ao tirar permissão do próprio papel", () => {
    function savedRole(name: string, permissions: string[]) {
      return {
        method: "PUT",
        path: `/api/proxy/api/v1/settings/permissions/${name}`,
        body: { data: { name, editable: true, permissions } },
      };
    }

    async function renderAsReceptionist() {
      const { client } = renderSection();
      await waitFor(() => expect(client.getQueryState(["me"])?.status).toBe("success"));
    }

    it("pede confirmação antes de salvar e só envia depois de confirmar", async () => {
      mockFetch([
        ME_AS_RECEPTIONIST,
        { path: "/api/proxy/api/v1/settings/permissions", body: { data: ESSENCIAL_MATRIX } },
        savedRole("receptionist", []),
      ]);
      await renderAsReceptionist();

      const user = userEvent.setup();
      await user.click(await screen.findByRole("checkbox", { name: "Fazer check-in: Recepcionista" }));
      await user.click(inTable().getByRole("button", { name: "Salvar permissões de Recepcionista" }));

      const dialog = await screen.findByRole("dialog", { name: "Remover permissões do seu papel" });
      expect(putBodies()).toEqual([]);

      await user.click(within(dialog).getByRole("button", { name: "Salvar" }));

      expect(await screen.findByText("Permissões de Recepcionista salvas.")).toBeInTheDocument();
      expect(putBodies()).toEqual([{ permissions: [] }]);
    });

    it.each([
      ["tirar de outro papel", "Fazer check-in: Profissional", "Profissional", "professional"],
      ["só acrescentar ao próprio papel", "Ver a própria agenda: Recepcionista", "Recepcionista", "receptionist"],
    ])("%s salva direto, sem confirmação", async (_case, checkbox, label, name) => {
      mockFetch([
        ME_AS_RECEPTIONIST,
        { path: "/api/proxy/api/v1/settings/permissions", body: { data: ESSENCIAL_MATRIX } },
        savedRole(name, []),
      ]);
      await renderAsReceptionist();

      const user = userEvent.setup();
      await user.click(await screen.findByRole("checkbox", { name: checkbox }));
      await user.click(inTable().getByRole("button", { name: `Salvar permissões de ${label}` }));

      expect(await screen.findByText(`Permissões de ${label} salvas.`)).toBeInTheDocument();
      expect(putBodies()).toHaveLength(1);
      expect(screen.queryByRole("dialog", { name: "Remover permissões do seu papel" })).not.toBeInTheDocument();
    });
  });

  describe("sem o perfil de quem edita carregado", () => {
    const UNKNOWN_ROLE_WARNING =
      "Se Profissional for o seu papel, ao salvar você perde na hora o acesso ao que foi desmarcado.";

    function holdMe() {
      const answered = globalThis.fetch;
      let answer: (response: Response) => void = () => {};
      globalThis.fetch = jest.fn((input: RequestInfo | URL, init?: RequestInit) =>
        String(input).endsWith("/api/v1/me")
          ? new Promise<Response>((resolve) => {
              answer = resolve;
            })
          : answered(input, init),
      ) as typeof fetch;
      return (body: unknown) => answer(fakeResponse(200, body));
    }

    async function renderWithMe(state: "error" | "pending") {
      const releaseMe = state === "pending" ? holdMe() : () => {};
      const { client } = renderSection();
      await waitFor(() => expect(client.getQueryState(["me"])?.status).toBe(state));
      return { client, releaseMe };
    }

    it.each(["error", "pending"] as const)(
      "com o perfil em %s, tirar permissão de qualquer papel pede confirmação antes de enviar",
      async (state) => {
        mockFetch([
          { path: "/api/proxy/api/v1/settings/permissions", body: { data: ESSENCIAL_MATRIX } },
          {
            method: "PUT",
            path: "/api/proxy/api/v1/settings/permissions/professional",
            body: { data: { name: "professional", editable: true, permissions: [] } },
          },
        ]);
        await renderWithMe(state);

        const user = userEvent.setup();
        await user.click(await screen.findByRole("checkbox", { name: "Fazer check-in: Profissional" }));
        await user.click(inTable().getByRole("button", { name: "Salvar permissões de Profissional" }));

        const dialog = await screen.findByRole("dialog", { name: "Remover permissões do papel" });
        expect(dialog).toHaveTextContent(UNKNOWN_ROLE_WARNING);
        expect(putBodies()).toEqual([]);

        await user.click(within(dialog).getByRole("button", { name: "Salvar" }));

        expect(await screen.findByText("Permissões de Profissional salvas.")).toBeInTheDocument();
        expect(putBodies()).toEqual([{ permissions: ["financial.view-own-commissions"] }]);
      },
    );

    it("o perfil chegando com o diálogo aberto e outro papel mantém o aviso condicional", async () => {
      mockFetch([{ path: "/api/proxy/api/v1/settings/permissions", body: { data: ESSENCIAL_MATRIX } }]);
      const { client, releaseMe } = await renderWithMe("pending");

      const user = userEvent.setup();
      await user.click(await screen.findByRole("checkbox", { name: "Fazer check-in: Profissional" }));
      await user.click(inTable().getByRole("button", { name: "Salvar permissões de Profissional" }));
      await screen.findByRole("dialog", { name: "Remover permissões do papel" });

      releaseMe(ME_AS_RECEPTIONIST.body);
      await waitFor(() => expect(client.getQueryState(["me"])?.status).toBe("success"));

      const dialog = screen.getByRole("dialog", { name: "Remover permissões do papel" });
      expect(dialog).toHaveTextContent(UNKNOWN_ROLE_WARNING);
      expect(dialog).not.toHaveTextContent("Você tem o papel");
    });

    it("só acrescentar permissão salva direto, sem confirmação", async () => {
      mockFetch([
        { path: "/api/proxy/api/v1/settings/permissions", body: { data: ESSENCIAL_MATRIX } },
        {
          method: "PUT",
          path: "/api/proxy/api/v1/settings/permissions/professional",
          body: { data: { name: "professional", editable: true, permissions: [] } },
        },
      ]);
      await renderWithMe("error");

      const user = userEvent.setup();
      await user.click(await screen.findByRole("checkbox", { name: "Ver a própria agenda: Profissional" }));
      await user.click(inTable().getByRole("button", { name: "Salvar permissões de Profissional" }));

      expect(await screen.findByText("Permissões de Profissional salvas.")).toBeInTheDocument();
      expect(putBodies()).toHaveLength(1);
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  describe("lista por papel do celular", () => {
    beforeAll(() => {
      Element.prototype.hasPointerCapture ??= () => false;
      Element.prototype.setPointerCapture ??= () => {};
      Element.prototype.releasePointerCapture ??= () => {};
      Element.prototype.scrollIntoView ??= () => {};
    });

    it("salva só o papel escolhido, com as permissões dele, e o rascunho de outro papel sobrevive à troca e fica indicado", async () => {
      const calls = mockFetch([
        { path: "/api/proxy/api/v1/settings/permissions", body: { data: ESSENCIAL_MATRIX } },
        {
          method: "PUT",
          path: "/api/proxy/api/v1/settings/permissions/receptionist",
          body: {
            data: {
              name: "receptionist",
              editable: true,
              permissions: ["appointments.check-in", "appointments.view-own"],
            },
          },
        },
      ]);

      renderSection();

      const user = userEvent.setup();
      await user.click(await screen.findByRole("checkbox", { name: "Ver a própria agenda" }));
      await chooseRole(user, "Recepcionista");

      expect(screen.getByText("Alteração não salva em Profissional.")).toBeInTheDocument();
      expect(screen.getByRole("checkbox", { name: "Ver a própria agenda" })).not.toBeChecked();

      await user.click(screen.getByRole("checkbox", { name: "Ver a própria agenda" }));
      const [save] = roleListSave("Recepcionista");
      await user.click(save);

      expect(await screen.findByText("Permissões de Recepcionista salvas.")).toBeInTheDocument();
      expect(calls.filter((call) => call.method === "PUT").map((call) => call.url)).toEqual([
        expect.stringMatching(/\/settings\/permissions\/receptionist$/),
      ]);
      expect(putBodies()).toEqual([{ permissions: ["appointments.check-in", "appointments.view-own"] }]);

      await chooseRole(user, "Profissional (alteração não salva)");

      expect(screen.getByRole("checkbox", { name: "Ver a própria agenda" })).toBeChecked();
    });

    it("abre no primeiro papel editável, trava módulo fora do plano e mostra papel não editável sem Salvar e com as caixas travadas", async () => {
      mockFetch([{ path: "/api/proxy/api/v1/settings/permissions", body: { data: OWNER_FIRST_MATRIX } }]);

      renderSection();

      const user = userEvent.setup();
      const reports = await screen.findByRole("checkbox", { name: "Ver relatórios financeiros" });

      expect(screen.getByRole("combobox", { name: "Papel" })).toHaveTextContent("Profissional");
      expect(reports).toBeDisabled();
      expect(reports).toHaveAccessibleDescription("Disponível no plano Profissional");
      expect(roleListSave("Profissional")).toHaveLength(1);

      await chooseRole(user, "Proprietário");

      expect(screen.getByRole("checkbox", { name: "Fazer check-in" })).toBeChecked();
      expect(screen.getByRole("checkbox", { name: "Fazer check-in" })).toBeDisabled();
      expect(roleListSave("Proprietário")).toHaveLength(0);
    });

    it("mostra o erro da permissão recusada na caixa dela e o erro do papel junto ao Salvar", async () => {
      mockFetch([
        { path: "/api/proxy/api/v1/settings/permissions", body: { data: ESSENCIAL_MATRIX } },
        {
          method: "PUT",
          path: "/api/proxy/api/v1/settings/permissions/professional",
          status: 422,
          body: {
            error: true,
            code: "VALIDATION_ERROR",
            message: "Os dados fornecidos são inválidos.",
            details: {
              "permissions.1": ["A permissão informada não pode ser concedida."],
              permissions: ["O conjunto de permissões é inválido."],
            },
          },
        },
      ]);

      renderSection();

      const user = userEvent.setup();
      const viewOwn = await screen.findByRole("checkbox", { name: "Ver a própria agenda" });
      await user.click(viewOwn);
      const [save] = roleListSave("Profissional");
      await user.click(save);

      expect(
        outsideTable(await screen.findAllByText("Profissional não foi salvo: 1 permissão com erro.")),
      ).toHaveLength(1);
      expect(outsideTable(screen.getAllByText("O conjunto de permissões é inválido."))).toHaveLength(1);
      expect(viewOwn).toHaveAccessibleDescription("A permissão informada não pode ser concedida.");
      expect(screen.getByRole("checkbox", { name: "Fazer check-in" })).not.toHaveAccessibleDescription(
        "A permissão informada não pode ser concedida.",
      );
    });

    it("papel recusado ao salvar fica marcado como erro, não como rascunho, enquanto outro papel está escolhido", async () => {
      mockFetch([
        { path: "/api/proxy/api/v1/settings/permissions", body: { data: ESSENCIAL_MATRIX } },
        {
          method: "PUT",
          path: "/api/proxy/api/v1/settings/permissions/professional",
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
      await user.click(await screen.findByRole("checkbox", { name: "Ver a própria agenda" }));
      const [save] = roleListSave("Profissional");
      await user.click(save);
      await screen.findAllByText("A permissão informada não pode ser concedida.");

      await chooseRole(user, "Recepcionista");

      expect(
        screen.getByText("Erro ao salvar Profissional: escolha o papel para ver o que foi recusado."),
      ).toBeInTheDocument();
      expect(screen.queryByText("Alteração não salva em Profissional.")).not.toBeInTheDocument();

      await chooseRole(user, "Profissional (erro ao salvar)");

      expect(screen.getByRole("checkbox", { name: "Ver a própria agenda" })).toHaveAccessibleDescription(
        "A permissão informada não pode ser concedida.",
      );
    });

    it("trava as caixas e o Salvar enquanto o papel está sendo salvo", async () => {
      mockFetch([{ path: "/api/proxy/api/v1/settings/permissions", body: { data: ESSENCIAL_MATRIX } }]);
      holdRequests("PUT");

      renderSection();

      const user = userEvent.setup();
      await user.click(await screen.findByRole("checkbox", { name: "Ver a própria agenda" }));
      const [save] = roleListSave("Profissional");
      await user.click(save);

      expect(save).toBeDisabled();
      expect(save).toHaveTextContent("Salvando…");
      expect(screen.getByRole("checkbox", { name: "Fazer check-in" })).toBeDisabled();
    });
  });
});
