import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import type { User } from "@/shared/types/user";
import { mockFetch, type FakeRoute } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { UsersTable } from "./UsersTable";

jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: jest.fn(), push: jest.fn() }),
}));

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

beforeEach(() => {
  jest.clearAllMocks();
});

function staff(id: string, name: string, role: string): User {
  return {
    id,
    name,
    email: `${id}@clinica.com`,
    clinic_id: "c1",
    roles: [role],
    permissions: [],
    is_active: true,
    is_professional: false,
    pending_activation: false,
    email_verified_at: null,
    created_at: "2026-10-01T10:00:00Z",
  };
}

const IMPERATIVE_TITLE = /^(?!Nenhum|A clínica ainda não tem)/;
const NEUTRAL_TITLE = /^A clínica ainda não tem usuários cadastrados$/;

const ME = staff("u1", "Gabriel", "owner");
const COLLEAGUE = staff("u2", "Bia", "receptionist");

function renderUsers(
  permissions: string[],
  {
    me = ME,
    others = [COLLEAGUE],
    routes = [],
    listed = () => [me, ...others],
  }: { me?: User; others?: User[]; routes?: FakeRoute[]; listed?: () => User[] } = {},
) {
  const calls = mockFetch([
    ...routes,
    { path: "/api/proxy/api/v1/me", body: { data: me } },
    {
      path: "/api/proxy/api/v1/users",
      body: () => {
        const users = listed();
        return { data: users, meta: { current_page: 1, last_page: 1, per_page: 15, total: users.length } };
      },
    },
  ]);
  renderWithProviders(<UsersTable />, { permissions });
  return { listLoads: () => calls.filter((c) => c.method === "GET" && c.url.includes("/api/proxy/api/v1/users")).length };
}

function variant(base: User, overrides: Partial<User>): User {
  return { ...base, ...overrides };
}

async function rowOf(name: string) {
  const table = await screen.findByRole("table", { name: "Usuários da clínica" });
  return (await within(table).findByText(name)).closest("tr") as HTMLElement;
}

function putCalls(): unknown[] {
  return (globalThis.fetch as jest.Mock).mock.calls.filter(([, init]) => (init as RequestInit | undefined)?.method === "PUT");
}

async function colleagueCard() {
  const cards = await screen.findByRole("list", { name: "Usuários da clínica" });
  const name = await within(cards).findByText("Bia");
  return name.closest("li") as HTMLElement;
}

describe("UsersTable no card do celular", () => {
  it("sem users.manage mostra o usuário sem editar e com a chave de ativo travada", async () => {
    renderUsers([]);

    const card = await colleagueCard();

    expect(card).toHaveTextContent("Recepcionista");
    expect(within(card).queryByRole("button", { name: "Editar Bia" })).not.toBeInTheDocument();
    expect(within(card).getByRole("switch", { name: "Usuário ativo: Bia" })).toBeDisabled();
  });

  it("trunca o e-mail e deixa o endereço inteiro no title", async () => {
    renderUsers([]);

    const email = within(await colleagueCard()).getByText("u2@clinica.com");

    expect(email).toHaveClass("truncate");
    expect(email).toHaveAttribute("title", "u2@clinica.com");
  });

  it("mostra o nome longo inteiro, quebrando linha em vez de truncar", async () => {
    const longName = "Maria Aparecida dos Santos Albuquerque de Oliveira";
    renderUsers([], { others: [staff("u2", longName, "receptionist")] });

    const cards = await screen.findByRole("list", { name: "Usuários da clínica" });
    const name = await within(cards).findByText(longName);

    expect(name).not.toHaveClass("truncate");
    expect(name).toHaveClass("break-words");
  });

  it("com users.manage edita o colega pelo card e trava a própria desativação com o motivo", async () => {
    const user = userEvent.setup();
    renderUsers(["users.manage"]);

    const card = await colleagueCard();
    expect(await within(card).findByRole("switch", { name: "Usuário ativo: Bia" })).toBeEnabled();

    const cards = screen.getByRole("list", { name: "Usuários da clínica" });
    const ownCard = within(cards).getByText("Gabriel").closest("li") as HTMLElement;
    expect(within(ownCard).getByRole("switch", { name: "Usuário ativo: Gabriel" })).toBeDisabled();
    expect(ownCard).toHaveTextContent("Você não pode editar nem desativar a si mesmo.");

    await user.click(within(card).getByRole("button", { name: "Editar Bia" }));
    expect(await screen.findByRole("dialog", { name: "Editar usuário" })).toBeInTheDocument();
  });
});

describe("UsersTable na tabela", () => {
  it("só a partir de xl troca os cartões pela tabela, com nome e e-mail truncado numa coluna só e o endereço inteiro no title", async () => {
    renderUsers(["users.manage"]);

    const table = await screen.findByRole("table", { name: "Usuários da clínica" });
    expect(within(table).getAllByRole("columnheader").map((header) => header.textContent)).toEqual([
      "Usuário",
      "Papel",
      "Ativo",
      "Ações",
    ]);

    const row = await rowOf("Bia");
    const email = within(row).getByText("u2@clinica.com");
    expect(within(row).getByText("Bia").closest("td")).toBe(email.closest("td"));
    expect(email).toHaveClass("truncate");
    expect(email).toHaveAttribute("title", "u2@clinica.com");

    expect(screen.getByRole("list", { name: "Usuários da clínica" })).toHaveClass("xl:hidden");
    expect(table.parentElement?.closest(".xl\\:block")).not.toBeNull();
  });

  it("a chave de ativo de Profissional sem perfil abre a edição com o ativo já no estado pretendido e não salva sozinha", async () => {
    const user = userEvent.setup();
    renderUsers(["users.manage"], { others: [staff("u3", "Carla", "professional")] });

    const row = await rowOf("Carla");
    const toggle = await within(row).findByRole("switch", { name: "Usuário ativo: Carla" });
    await waitFor(() => expect(toggle).toBeEnabled());
    expect(toggle).toHaveAccessibleDescription("Sem perfil profissional: a chave abre a edição para informar a função.");
    await user.click(toggle);

    const dialog = await screen.findByRole("dialog", { name: "Editar usuário" });
    expect(within(dialog).getByRole("checkbox", { name: "Usuário ativo" })).not.toBeChecked();
    expect(within(dialog).getByLabelText("Função *")).toBeInTheDocument();
    expect(putCalls()).toEqual([]);
  });

  it("quem não é owner não edita nem desativa um Proprietário e vê o motivo", async () => {
    renderUsers(["users.manage"], { me: staff("u1", "Gabriel", "admin"), others: [staff("u4", "Dona", "owner")] });

    const row = await rowOf("Dona");
    const edit = within(row).getByRole("button", { name: "Editar Dona" });

    await waitFor(() => expect(edit).toHaveAccessibleDescription("Só o proprietário pode alterar outro proprietário."));
    expect(edit).toBeDisabled();
    expect(within(row).getByRole("switch", { name: "Usuário ativo: Dona" })).toBeDisabled();
  });

  it("na própria linha, Editar e a chave de ativo ficam travados com o motivo como descrição dos dois", async () => {
    renderUsers(["users.manage"]);

    const row = await rowOf("Gabriel");
    const edit = within(row).getByRole("button", { name: "Editar Gabriel" });
    const toggle = within(row).getByRole("switch", { name: "Usuário ativo: Gabriel" });

    await waitFor(() => expect(edit).toHaveAccessibleDescription("Você não pode editar nem desativar a si mesmo."));
    expect(toggle).toHaveAccessibleDescription("Você não pode editar nem desativar a si mesmo.");
    expect(edit).toBeDisabled();
    expect(toggle).toBeDisabled();
  });
});

function putBodiesTo(id: string): Record<string, unknown>[] {
  return (globalThis.fetch as jest.Mock).mock.calls
    .filter(([url, init]) => (init as RequestInit | undefined)?.method === "PUT" && String(url).endsWith(`/users/${id}`))
    .map(([, init]) => JSON.parse(String((init as RequestInit).body)));
}

describe("UsersTable, chave de ativo", () => {
  it("desativar pela chave pede confirmação dizendo que a pessoa perde o acesso; Cancelar não salva e Desativar salva", async () => {
    const user = userEvent.setup();
    renderUsers(["users.manage"], {
      routes: [{ method: "PUT", path: "/api/proxy/api/v1/users/u2", body: { data: variant(COLLEAGUE, { is_active: false }) } }],
    });

    const toggle = await within(await rowOf("Bia")).findByRole("switch", { name: "Usuário ativo: Bia" });
    await waitFor(() => expect(toggle).toBeEnabled());
    await user.click(toggle);

    const dialog = await screen.findByRole("dialog", { name: "Desativar usuário" });
    expect(dialog).toHaveTextContent("Bia perde o acesso ao sistema na hora.");
    await user.click(within(dialog).getByRole("button", { name: "Cancelar" }));

    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Desativar usuário" })).not.toBeInTheDocument());
    expect(putCalls()).toEqual([]);

    await user.click(toggle);
    await user.click(within(await screen.findByRole("dialog", { name: "Desativar usuário" })).getByRole("button", { name: "Desativar" }));

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Bia foi desativado."));
    expect(putBodiesTo("u2")).toEqual([{ name: "Bia", role: "receptionist", is_active: false }]);
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Desativar usuário" })).not.toBeInTheDocument());
  });

  it("reativar pela chave salva direto, sem confirmação", async () => {
    const user = userEvent.setup();
    const inactive = variant(COLLEAGUE, { is_active: false });
    renderUsers(["users.manage"], {
      others: [inactive],
      routes: [{ method: "PUT", path: "/api/proxy/api/v1/users/u2", body: { data: COLLEAGUE } }],
    });

    const toggle = await within(await rowOf("Bia")).findByRole("switch", { name: "Usuário ativo: Bia" });
    await waitFor(() => expect(toggle).toBeEnabled());
    await user.click(toggle);

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Bia foi reativado."));
    expect(putBodiesTo("u2")).toEqual([{ name: "Bia", role: "receptionist", is_active: true }]);
    expect(screen.queryByRole("dialog", { name: "Desativar usuário" })).not.toBeInTheDocument();
  });
});

const PENDING = variant(staff("u2", "Bia", "receptionist"), { pending_activation: true });
const ACTIVE = staff("u3", "Carla", "receptionist");
const DEACTIVATED = variant(staff("u5", "Duda", "receptionist"), { is_active: false, pending_activation: true });

describe("UsersTable, reenviar convite e excluir", () => {
  it("oferece Reenviar convite só ao pendente ativo e Excluir só ao desativado, com área de toque de 44px", async () => {
    renderUsers(["users.manage"], { others: [PENDING, ACTIVE, DEACTIVATED] });

    const pendingRow = await rowOf("Bia");
    const resend = await within(pendingRow).findByRole("button", { name: "Reenviar convite para Bia" });
    expect(resend).toHaveClass("size-11");
    expect(within(pendingRow).queryByRole("button", { name: "Excluir Bia" })).not.toBeInTheDocument();

    const activeRow = await rowOf("Carla");
    expect(within(activeRow).queryByRole("button", { name: /Reenviar convite/ })).not.toBeInTheDocument();
    expect(within(activeRow).queryByRole("button", { name: /Excluir/ })).not.toBeInTheDocument();

    const deactivatedRow = await rowOf("Duda");
    expect(within(deactivatedRow).getByRole("button", { name: "Excluir Duda" })).toHaveClass("size-11");
    expect(within(deactivatedRow).queryByRole("button", { name: /Reenviar convite/ })).not.toBeInTheDocument();

    const cards = screen.getByRole("list", { name: "Usuários da clínica" });
    expect(within(cards).getByRole("button", { name: "Reenviar convite para Bia" })).toHaveClass("size-11");
    expect(within(cards).getByRole("button", { name: "Excluir Duda" })).toHaveClass("size-11");
  });

  it("sem users.manage não oferece reenviar convite nem excluir, na tabela e no card", async () => {
    renderUsers([], { others: [PENDING, DEACTIVATED] });

    await rowOf("Duda");

    expect(screen.queryByRole("button", { name: /Reenviar convite/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Excluir/ })).not.toBeInTheDocument();
  });

  it("quem não é owner não reenvia o convite de um Proprietário pendente", async () => {
    renderUsers(["users.manage"], {
      me: staff("u1", "Gabriel", "admin"),
      others: [variant(staff("u4", "Dona", "owner"), { pending_activation: true })],
    });

    const row = await rowOf("Dona");
    await waitFor(() => expect(within(row).getByRole("button", { name: "Editar Dona" })).toHaveAccessibleDescription(/proprietário/));

    expect(within(row).queryByRole("button", { name: /Reenviar convite/ })).not.toBeInTheDocument();
  });

  it("o owner reenvia o convite de outro Proprietário pendente, mas não exclui Proprietário desativado", async () => {
    renderUsers(["users.manage"], {
      others: [
        variant(staff("u4", "Dona", "owner"), { pending_activation: true }),
        variant(staff("u6", "Eva", "owner"), { is_active: false }),
      ],
    });

    const pendingOwner = await rowOf("Dona");
    expect(await within(pendingOwner).findByRole("button", { name: "Reenviar convite para Dona" })).toBeInTheDocument();
    expect(within(await rowOf("Eva")).queryByRole("button", { name: /Excluir/ })).not.toBeInTheDocument();
  });

  it("reenvia o convite na hora, trava o botão até a resposta, avisa e recarrega a lista", async () => {
    const user = userEvent.setup();
    const { listLoads } = renderUsers(["users.manage"], {
      others: [PENDING],
      routes: [{ method: "POST", path: "/api/proxy/api/v1/users/u2/resend-invite", body: { data: PENDING } }],
    });
    const answered = holdRequests("POST");

    const resend = await within(await rowOf("Bia")).findByRole("button", { name: "Reenviar convite para Bia" });
    const loadsBefore = listLoads();
    await user.click(resend);

    await waitFor(() => expect(resend).toBeDisabled());
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    answered();

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("Convite reenviado para Bia. O link anterior deixou de valer."),
    );
    await waitFor(() => expect(listLoads()).toBeGreaterThan(loadsBefore));
    await waitFor(() => expect(within(screen.getByRole("table")).getByRole("button", { name: "Reenviar convite para Bia" })).toBeEnabled());
  });

  it.each([
    [
      422,
      {},
      {
        code: "VALIDATION_ERROR",
        message: "Os dados fornecidos são inválidos.",
        details: { email: ["Este e-mail foi devolvido pelo provedor e não recebe mensagens. Confirme o endereço com a pessoa."] },
      },
      "Este e-mail foi devolvido pelo provedor e não recebe mensagens. Confirme o endereço com a pessoa.",
    ],
    [429, { "Retry-After": "3592" }, { code: "TOO_MANY_REQUESTS" }, "Muitos reenvios para este usuário. Tente de novo em 60 minutos."],
    [429, {}, { code: "TOO_MANY_REQUESTS" }, "Muitos reenvios para este usuário. Tente de novo em 1 minuto."],
    [403, {}, { code: "FORBIDDEN", message: "Acesso negado." }, "Não foi possível reenviar o convite."],
    [500, {}, { code: "MAIL_CONFIGURATION_ERROR", message: "O mailer resend entrega e-mail de verdade." }, "Não foi possível reenviar o convite."],
  ])("reenvio respondido com %i mostra a mensagem certa e devolve o botão", async (status, headers, body, expected) => {
    const user = userEvent.setup();
    renderUsers(["users.manage"], {
      others: [PENDING],
      routes: [{ method: "POST", path: "/api/proxy/api/v1/users/u2/resend-invite", status, body, headers }],
    });

    const resend = await within(await rowOf("Bia")).findByRole("button", { name: "Reenviar convite para Bia" });
    await user.click(resend);

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(expected));
    expect(toast.success).not.toHaveBeenCalled();
    await waitFor(() => expect(resend).toBeEnabled());
  });

  it("o 409 do reenvio mostra o motivo da API e recarrega a lista", async () => {
    const user = userEvent.setup();
    const { listLoads } = renderUsers(["users.manage"], {
      others: [PENDING],
      routes: [
        {
          method: "POST",
          path: "/api/proxy/api/v1/users/u2/resend-invite",
          status: 409,
          body: { code: "RESOURCE_CONFLICT", message: "Este usuário já ativou a conta." },
        },
      ],
    });

    const resend = await within(await rowOf("Bia")).findByRole("button", { name: "Reenviar convite para Bia" });
    const loadsBefore = listLoads();
    await user.click(resend);

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Este usuário já ativou a conta."));
    expect(toast.success).not.toHaveBeenCalled();
    await waitFor(() => expect(listLoads()).toBeGreaterThan(loadsBefore));
  });

  it("exclui o desativado depois da confirmação, avisa e tira a pessoa da lista", async () => {
    const user = userEvent.setup();
    let deleted = false;
    renderUsers(["users.manage"], {
      others: [DEACTIVATED],
      listed: () => (deleted ? [ME] : [ME, DEACTIVATED]),
      routes: [
        {
          method: "DELETE",
          path: "/api/proxy/api/v1/users/u5",
          status: 204,
          body: () => {
            deleted = true;
            return undefined;
          },
        },
      ],
    });

    await user.click(within(await rowOf("Duda")).getByRole("button", { name: "Excluir Duda" }));

    const dialog = await screen.findByRole("dialog", { name: "Excluir usuário" });
    expect(dialog).toHaveTextContent(
      "Duda sai das listas e não acessa mais o sistema. O histórico de atendimentos e o prontuário continuam guardados, como exige a lei.",
    );
    expect(deleted).toBe(false);

    await user.click(within(dialog).getByRole("button", { name: "Excluir" }));

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Duda foi excluído(a)."));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    const table = screen.getByRole("table", { name: "Usuários da clínica" });
    await waitFor(() => expect(within(table).queryByText("Duda")).not.toBeInTheDocument());
  });

  it.each([
    [409, { code: "RESOURCE_CONFLICT", message: "Desative o usuário antes de excluí-lo." }, "Desative o usuário antes de excluí-lo."],
    [403, { code: "FORBIDDEN", message: "Acesso negado." }, "Acesso negado."],
    [404, { code: "NOT_FOUND", message: "Recurso não encontrado." }, "Não foi possível excluir o usuário."],
    [500, { code: "SERVER_ERROR", message: "Falha interna." }, "Não foi possível excluir o usuário."],
  ])("exclusão respondida com %i mostra a mensagem certa e mantém a pessoa na lista", async (status, body, expected) => {
    const user = userEvent.setup();
    renderUsers(["users.manage"], {
      others: [DEACTIVATED],
      routes: [{ method: "DELETE", path: "/api/proxy/api/v1/users/u5", status, body }],
    });

    await user.click(within(await rowOf("Duda")).getByRole("button", { name: "Excluir Duda" }));
    const dialog = await screen.findByRole("dialog", { name: "Excluir usuário" });
    await user.click(within(dialog).getByRole("button", { name: "Excluir" }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(expected));
    expect(toast.success).not.toHaveBeenCalled();
    expect(within(screen.getByRole("table", { name: "Usuários da clínica", hidden: true })).getByText("Duda")).toBeInTheDocument();
  });
});

function holdRequests(method: string): () => void {
  const answer = globalThis.fetch;
  let release: () => void = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    if ((init?.method ?? "GET").toUpperCase() === method) await gate;
    return answer(input, init);
  }) as typeof fetch;
  return release;
}

describe("UsersTable com a lista vazia", () => {
  it("sem users.manage mostra o primeiro uso com título neutro e sem convidar", async () => {
    renderUsers([], { listed: () => [] });

    expect(await screen.findByRole("heading", { level: 3, name: NEUTRAL_TITLE })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Convidar usuário" })).not.toBeInTheDocument();
  });

  it("com users.manage o Convidar usuário do primeiro uso abre o convite", async () => {
    renderUsers(["users.manage"], { listed: () => [] });
    await screen.findByRole("heading", { level: 3, name: IMPERATIVE_TITLE });

    const [, emptyStateButton] = screen.getAllByRole("button", { name: "Convidar usuário" });
    await userEvent.click(emptyStateButton);

    expect(await screen.findByRole("dialog", { name: "Convidar usuário" })).toBeInTheDocument();
  });

  it("busca sem resultado mostra o vazio compacto, e Limpar busca esvazia o campo e volta ao primeiro uso", async () => {
    renderUsers(["users.manage"], { listed: () => [] });
    await screen.findByRole("heading", { level: 3, name: IMPERATIVE_TITLE });

    await userEvent.type(screen.getByPlaceholderText("Buscar por nome ou e-mail..."), "Bia");

    expect(await screen.findByText("Nenhum usuário corresponde a “Bia”.")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Limpar busca" }));

    expect(await screen.findByRole("heading", { level: 3, name: IMPERATIVE_TITLE })).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Buscar por nome ou e-mail...")).toHaveValue("");
  });
});
