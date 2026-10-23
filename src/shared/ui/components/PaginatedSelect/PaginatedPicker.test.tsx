import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PaginatedPicker } from "./PaginatedPicker";
import type { PaginatedSelectSource } from "./source";

const source: PaginatedSelectSource = {
  options: [{ value: "r1", label: "Sala 01" }],
  meta: { current_page: 1, last_page: 1, per_page: 10, total: 1 },
  search: "",
  term: "",
  perPage: 10,
  onSearchChange: jest.fn(),
  onPageChange: jest.fn(),
  onPerPageChange: jest.fn(),
  isLoading: false,
  isFetching: false,
  isError: false,
  onRetry: jest.fn(),
};

const messages = {
  searchLabel: "Buscar sala",
  itemLabel: "salas",
  loading: "Carregando salas...",
  error: "Erro ao carregar as salas.",
  empty: "Nenhuma sala cadastrada.",
  noResults: "Nenhuma sala encontrada para a busca.",
};

describe("PaginatedPicker", () => {
  it("Enter na busca não envia o formulário em que o select está", async () => {
    const onSubmit = jest.fn((event: { preventDefault: () => void }) => event.preventDefault());
    const user = userEvent.setup();
    render(
      <form onSubmit={onSubmit}>
        <PaginatedPicker
          value=""
          onChange={jest.fn()}
          label="Sala"
          placeholder="Selecione"
          source={source}
          messages={messages}
        />
        <button type="submit">Salvar</button>
      </form>,
    );

    await user.click(screen.getByRole("button", { name: "Sala" }));
    await user.type(screen.getByRole("searchbox", { name: "Buscar sala" }), "Sala{Enter}");

    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("o gatilho usa o raio de controle dos demais campos", () => {
    render(
      <PaginatedPicker
        value=""
        onChange={jest.fn()}
        label="Sala"
        placeholder="Selecione"
        source={source}
        messages={messages}
      />,
    );

    const trigger = screen.getByRole("button", { name: "Sala" });
    expect(trigger).toHaveClass("rounded-control");
    expect(trigger).not.toHaveClass("rounded-md");
  });
});
