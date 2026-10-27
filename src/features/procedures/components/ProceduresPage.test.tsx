import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TanstackProvider } from "@/shared/providers/tanstack-provider";
import { mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { ProceduresPage } from "./ProceduresPage";

jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

const PROCEDURES_PATH = "/api/proxy/api/v1/procedures";
const MANAGE = "settings.manage-services";
const EMPTY = { data: [], meta: { current_page: 1, last_page: 1, per_page: 15, total: 0 } };
const RETRY_WAIT = { timeout: 4000 };
const IMPERATIVE_TITLE = /^(?!Nenhum|A clínica ainda não tem)/;
const NEUTRAL_TITLE = /^A clínica ainda não tem procedimentos cadastrados$/;

function renderPage(permissions: string[]) {
  return renderWithProviders(
    <TanstackProvider>
      <ProceduresPage />
    </TanstackProvider>,
    { permissions },
  );
}

function listCalls(calls: { url: string }[]) {
  return calls.filter((call) => call.url.includes(PROCEDURES_PATH)).length;
}

describe("ProceduresPage, acesso", () => {
  it("403 na carga mostra que falta permissão aos procedimentos, sem tentar de novo nem oferecer cadastro, e não repete a chamada", async () => {
    const calls = mockFetch([{ path: PROCEDURES_PATH, status: 403, body: { code: "FORBIDDEN", message: "Proibido" } }]);
    renderPage([MANAGE]);

    expect(await screen.findByText("Sem permissão de acesso")).toBeInTheDocument();
    expect(screen.getByText(/Seu perfil não tem acesso aos procedimentos da clínica/)).toBeInTheDocument();
    expect(screen.queryByText("O servidor não respondeu. Verifique a conexão e tente de novo.")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Tentar novamente" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Novo procedimento" })).not.toBeInTheDocument();
    expect(listCalls(calls)).toBe(1);
  });

  it("500 na carga é tentado de novo antes de mostrar a falha com nova tentativa", async () => {
    const calls = mockFetch([{ path: PROCEDURES_PATH, status: 500, body: { message: "erro" } }]);
    renderPage([MANAGE]);

    expect(await screen.findByRole("button", { name: "Tentar novamente" }, RETRY_WAIT)).toBeInTheDocument();
    expect(listCalls(calls)).toBe(2);
    expect(screen.queryByText("Sem permissão de acesso")).not.toBeInTheDocument();
  });

  it("403 de teste gratuito expirado não é tratado como falta de permissão do papel", async () => {
    mockFetch([
      { path: PROCEDURES_PATH, status: 403, body: { code: "TRIAL_EXPIRED", message: "Teste gratuito expirado." } },
    ]);
    renderPage([MANAGE]);

    expect(await screen.findByText("Não foi possível carregar os procedimentos")).toBeInTheDocument();
    expect(screen.queryByText("Sem permissão de acesso")).not.toBeInTheDocument();
  });

  it.each([
    { granted: true, title: IMPERATIVE_TITLE, kind: "imperativo", buttons: 2 },
    { granted: false, title: NEUTRAL_TITLE, kind: "neutro", buttons: 0 },
  ])(
    "com a lista vazia e permissão de gerenciar serviços $granted, mostra o primeiro uso de título $kind e $buttons botões de Novo procedimento no cabeçalho e no vazio",
    async ({ granted, title, buttons }) => {
      mockFetch([{ path: PROCEDURES_PATH, body: EMPTY }]);
      renderPage(granted ? [MANAGE] : []);

      expect(await screen.findByRole("heading", { level: 3, name: title })).toBeInTheDocument();
      expect(screen.queryAllByRole("button", { name: "Novo procedimento" })).toHaveLength(buttons);
    },
  );
});

describe("ProceduresPage, lista vazia", () => {
  it("o Novo procedimento do vazio abre a gaveta de novo procedimento", async () => {
    mockFetch([{ path: PROCEDURES_PATH, body: EMPTY }]);
    renderPage([MANAGE]);
    await screen.findByRole("heading", { level: 3, name: IMPERATIVE_TITLE });

    const [, emptyStateButton] = screen.getAllByRole("button", { name: "Novo procedimento" });
    await userEvent.click(emptyStateButton);

    expect(await screen.findByRole("dialog", { name: "Novo procedimento" })).toBeInTheDocument();
  });

  it("com busca sem resultado mostra o vazio compacto, e Limpar busca esvazia o campo e volta ao primeiro uso", async () => {
    mockFetch([{ path: PROCEDURES_PATH, body: EMPTY }]);
    renderPage([MANAGE]);
    await screen.findByRole("heading", { level: 3, name: IMPERATIVE_TITLE });

    await userEvent.type(screen.getByPlaceholderText("Buscar procedimento..."), "Peeling");

    expect(await screen.findByText("Nenhum procedimento corresponde a “Peeling”.")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Limpar busca" }));

    expect(await screen.findByRole("heading", { level: 3, name: IMPERATIVE_TITLE })).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Buscar procedimento...")).toHaveValue("");
  });
});
