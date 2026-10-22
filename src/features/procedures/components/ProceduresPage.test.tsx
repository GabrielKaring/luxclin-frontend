import { screen } from "@testing-library/react";
import { TanstackProvider } from "@/shared/providers/tanstack-provider";
import { mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { ProceduresPage } from "./ProceduresPage";

jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

const PROCEDURES_PATH = "/api/proxy/api/v1/procedures";
const MANAGE = "settings.manage-services";
const EMPTY = { data: [], meta: { current_page: 1, last_page: 1, per_page: 15, total: 0 } };
const RETRY_WAIT = { timeout: 4000 };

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
    { granted: true, buttons: 2 },
    { granted: false, buttons: 0 },
  ])(
    "com a lista vazia e permissão de gerenciar serviços $granted, mostra $buttons botões de Novo procedimento no cabeçalho e no vazio",
    async ({ granted, buttons }) => {
      mockFetch([{ path: PROCEDURES_PATH, body: EMPTY }]);
      renderPage(granted ? [MANAGE] : []);

      expect(await screen.findByText("Nenhum procedimento cadastrado")).toBeInTheDocument();
      expect(screen.queryAllByRole("button", { name: "Novo procedimento" })).toHaveLength(buttons);
    },
  );
});
