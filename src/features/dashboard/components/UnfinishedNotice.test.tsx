import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { type FakeRoute, mockFetch } from "../../../../tests/support/fetch";
import { renderWithProviders } from "../../../../tests/support/render";
import { UnfinishedNotice } from "./UnfinishedNotice";

const UNFINISHED_PATH = "/api/proxy/api/v1/appointments/unfinished";

function started(index: number) {
  const startsAt = new Date(Date.UTC(2026, 9, 20, 12) - index * 3_600_000).toISOString();

  return {
    id: `u${index}`,
    status: "in_progress",
    starts_at: startsAt,
    ends_at: startsAt,
    client: { id: `c${index}`, name: `Paciente ${index}` },
    professional: { id: "p1", name: "Ana" },
    procedure: { id: "pr1", name: "Limpeza de pele", duration_minutes: 30 },
  };
}

function unfinished(count: number, total = count): FakeRoute {
  return {
    path: UNFINISHED_PATH,
    body: { data: Array.from({ length: count }, (_, index) => started(index + 1)), meta: { total } },
  };
}

function renderOwnNotice() {
  return renderWithProviders(<UnfinishedNotice scope="own" timeZone="America/Sao_Paulo" />, {
    permissions: ["medical-records.create"],
  });
}

describe("UnfinishedNotice", () => {
  it("lista cinco e Ver todos abre os demais devolvidos, contando sem link os que passam do limite da resposta", async () => {
    mockFetch([unfinished(50, 57)]);

    renderOwnNotice();

    const notice = await screen.findByRole("region", { name: /Você tem 57 atendimentos iniciados/ });
    expect(within(notice).getAllByRole("link")).toHaveLength(5);

    fireEvent.click(within(notice).getByRole("button", { name: "Ver todos" }));

    expect(within(notice).getAllByRole("link")).toHaveLength(50);
    expect(within(notice).getByText("e mais 7").closest("a")).toBeNull();
  });

  it.each<[string, FakeRoute]>([
    ["sem nenhum atendimento em aberto", unfinished(0)],
    [
      "quando a consulta falha",
      { path: UNFINISHED_PATH, status: 403, body: { error: true, code: "FORBIDDEN", message: "Sem acesso." } },
    ],
  ])("não mostra aviso %s", async (_, route) => {
    const calls = mockFetch([route]);

    const { client, container } = renderOwnNotice();

    await waitFor(() => expect(client.getQueryState(["appointments", "unfinished"])?.fetchStatus).toBe("idle"));
    expect(calls).toHaveLength(1);
    expect(container).toBeEmptyDOMElement();
  });

  it("num erro do servidor avisa que não verificou os atendimentos e Tentar novamente traz o aviso", async () => {
    const route: FakeRoute = {
      path: UNFINISHED_PATH,
      status: 500,
      body: { error: true, code: "SERVER_ERROR", message: "Erro interno." },
    };
    mockFetch([route]);

    renderOwnNotice();

    expect(
      await screen.findByText("Não foi possível verificar os atendimentos não finalizados.", undefined, { timeout: 3_000 }),
    ).toBeInTheDocument();
    Object.assign(route, unfinished(1), { status: 200 });
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));

    expect(await screen.findByRole("link", { name: /Paciente 1/ })).toBeInTheDocument();
    expect(screen.queryByText("Não foi possível verificar os atendimentos não finalizados.")).not.toBeInTheDocument();
  });

  it("depois de um atendimento finalizado, a invalidação dos agendamentos tira o item do aviso", async () => {
    let remaining = 2;
    mockFetch([
      {
        path: UNFINISHED_PATH,
        body: () => ({
          data: Array.from({ length: remaining }, (_, index) => started(index + 1)),
          meta: { total: remaining },
        }),
      },
    ]);

    const { client } = renderOwnNotice();

    await screen.findByRole("link", { name: /Paciente 2/ });
    remaining = 1;
    await act(() => client.invalidateQueries({ queryKey: ["appointments"] }));

    expect(
      await screen.findByRole("region", {
        name: "Você tem 1 atendimento iniciado e não finalizado. Sem finalizar, a comissão não é lançada.",
      }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Paciente 2/ })).not.toBeInTheDocument();
  });
});
