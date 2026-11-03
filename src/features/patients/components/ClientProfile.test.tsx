import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import type { Client } from "@/shared/types/client";
import { mockFetch, type FakeRoute, type FetchCall } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { ClientProfile } from "./ClientProfile";

const push = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: jest.fn(), back: jest.fn(), refresh: jest.fn() }),
  usePathname: () => "/patients/c1",
  useSearchParams: () => new URLSearchParams(),
}));

jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

beforeEach(() => {
  jest.clearAllMocks();
});

const ANA: Client = {
  id: "c1",
  full_name: "Ana Lima Souza",
  cpf: null,
  phone: null,
  email: null,
  birth_date: null,
  age: null,
  gender: null,
  notes: null,
  guardian_name: null,
  guardian_cpf: null,
  is_active: false,
  is_vip: false,
  created_at: "2026-09-01T10:00:00Z",
  updated_at: "2026-09-01T10:00:00Z",
};

const DELETE_ACCOUNT = { method: "DELETE", path: "/api/proxy/api/v1/clients/c1/account" };

function renderProfile(
  permissions: string[],
  { client = ANA, routes = [] }: { client?: Client; routes?: FakeRoute[] } = {},
): { calls: FetchCall[]; queryClient: ReturnType<typeof renderWithProviders>["client"] } {
  const calls = mockFetch([
    ...routes,
    { path: "/api/proxy/api/v1/clients/c1/summary", body: { data: null } },
    { path: "/api/proxy/api/v1/clients/c1/appointments", body: { data: [], meta: { current_page: 1, last_page: 1, per_page: 15, total: 0 } } },
    { path: "/api/proxy/api/v1/clients/c1", body: { data: client } },
  ]);
  const { client: queryClient } = renderWithProviders(<ClientProfile clientId="c1" />, { permissions });
  return { calls, queryClient };
}

async function openDeleteDialog(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole("button", { name: "Excluir paciente" }));
  return screen.findByRole("dialog", { name: "Excluir paciente" });
}

describe("ClientProfile, exclusão do paciente", () => {
  it("oferece Excluir paciente ao paciente inativo para quem tem patients.delete, com 44px só no toque", async () => {
    renderProfile(["patients.delete"]);

    const button = await screen.findByRole("button", { name: "Excluir paciente" });
    expect(button).toHaveClass("pointer-coarse:min-h-11", "h-9");
    expect(button).not.toHaveClass("h-11");
    expect(screen.queryByText("Inative o paciente para poder excluí-lo.")).not.toBeInTheDocument();
  });

  it("com o paciente ativo, não oferece excluir e orienta a inativar antes, numa linha própria que não alarga as ações", async () => {
    renderProfile(["patients.delete"], { client: { ...ANA, is_active: true } });

    const note = await screen.findByText("Inative o paciente para poder excluí-lo.");
    expect(note).toHaveClass("w-0", "min-w-full");
    expect(note).not.toHaveClass("w-full");
    expect(screen.queryByRole("button", { name: "Excluir paciente" })).not.toBeInTheDocument();
  });

  it("sem patients.delete não oferece excluir nem a orientação", async () => {
    renderProfile(["patients.edit"]);

    await screen.findByRole("button", { name: /Editar/ });

    expect(screen.queryByRole("button", { name: "Excluir paciente" })).not.toBeInTheDocument();
    expect(screen.queryByText("Inative o paciente para poder excluí-lo.")).not.toBeInTheDocument();
  });

  it("só exclui depois de digitar o nome completo, avisa, descarta o paciente do cache e volta para a lista", async () => {
    const user = userEvent.setup();
    const { calls, queryClient } = renderProfile(["patients.delete"], {
      routes: [{ ...DELETE_ACCOUNT, status: 204 }],
    });
    queryClient.setQueryData(["clients", "", 1], { data: [ANA] });

    const dialog = await openDeleteDialog(user);
    expect(dialog).toHaveTextContent(
      "Ana Lima Souza sai das listas e não acessa mais o sistema. O histórico de atendimentos e o prontuário continuam guardados, como exige a lei.",
    );
    const confirm = within(dialog).getByRole("button", { name: "Excluir paciente" });

    await user.type(within(dialog).getByLabelText("Nome do paciente"), "Ana Lima");
    expect(confirm).toBeDisabled();

    await user.type(within(dialog).getByLabelText("Nome do paciente"), " Souza");
    await user.click(confirm);

    await waitFor(() => expect(push).toHaveBeenCalledWith("/patients"));
    expect(toast.success).toHaveBeenCalledWith("Ana Lima Souza foi excluído(a).");
    expect(calls.filter((c) => c.method === "DELETE").map((c) => c.url)).toEqual(["/api/proxy/api/v1/clients/c1/account"]);
    expect(queryClient.getQueryState(["clients", "", 1])?.isInvalidated).toBe(true);
    expect(queryClient.getQueryCache().find({ queryKey: ["client", "c1"], exact: true })).toBeUndefined();
  });

  it("o 409 mostra o motivo da API e mantém o diálogo e o paciente", async () => {
    const user = userEvent.setup();
    renderProfile(["patients.delete"], {
      routes: [
        {
          ...DELETE_ACCOUNT,
          status: 409,
          body: { code: "RESOURCE_CONFLICT", message: "O paciente tem agendamento futuro; cancele antes de excluir." },
        },
      ],
    });

    const dialog = await openDeleteDialog(user);
    await user.type(within(dialog).getByLabelText("Nome do paciente"), "Ana Lima Souza");
    await user.click(within(dialog).getByRole("button", { name: "Excluir paciente" }));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("O paciente tem agendamento futuro; cancele antes de excluir."),
    );
    expect(screen.getByRole("dialog", { name: "Excluir paciente" })).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
    expect(toast.success).not.toHaveBeenCalled();
  });

  it.each([
    [403, { code: "FORBIDDEN", message: "Acesso negado." }],
    [404, { code: "NOT_FOUND", message: "Recurso não encontrado." }],
    [500, { code: "SERVER_ERROR", message: "Falha interna." }],
  ])("a exclusão respondida com %i dá a mensagem padrão e não sai do perfil", async (status, body) => {
    const user = userEvent.setup();
    renderProfile(["patients.delete"], { routes: [{ ...DELETE_ACCOUNT, status, body }] });

    const dialog = await openDeleteDialog(user);
    await user.type(within(dialog).getByLabelText("Nome do paciente"), "Ana Lima Souza");
    await user.click(within(dialog).getByRole("button", { name: "Excluir paciente" }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Não foi possível excluir o paciente."));
    expect(push).not.toHaveBeenCalled();
  });
});

describe("ClientProfile, paciente que não existe mais", () => {
  it("mostra Paciente não encontrado quando a API responde 404", async () => {
    renderProfile(["patients.delete"], {
      routes: [{ path: "/api/proxy/api/v1/clients/c1", status: 404, body: { code: "NOT_FOUND", message: "Recurso não encontrado." } }],
    });

    expect(await screen.findByText("Paciente não encontrado")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Excluir paciente" })).not.toBeInTheDocument();
  });
});

describe("ClientProfile, sem permissão de acesso", () => {
  it("um 403 na busca do paciente mostra o acesso negado aos pacientes, sem Tentar novamente", async () => {
    renderProfile(["patients.delete"], {
      routes: [{ path: "/api/proxy/api/v1/clients/c1", status: 403, body: { error: true, code: "FORBIDDEN", message: "Acesso negado." } }],
    });

    expect(await screen.findByText("Sem permissão de acesso")).toBeInTheDocument();
    expect(
      screen.getByText("Seu perfil não tem acesso aos pacientes da clínica. Fale com um administrador da clínica se precisar dele."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Tentar novamente" })).not.toBeInTheDocument();
  });
});
