import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LuxClientSearch } from ".";

const ANA = { id: "c1", name: "Ana Souza" };
const BIA = { id: "c2", name: "Bia Lima" };

function renderSearch(results: readonly { id: string; name: string }[] | undefined, term = "") {
  return render(
    <LuxClientSearch
      search={term}
      onSearchChange={() => {}}
      term={term}
      results={results}
      isSearching={false}
      isError={false}
      onSelect={() => {}}
    />,
  );
}

function renderFocusable(onSelect: (client: { id: string; name: string }) => void = () => {}) {
  const props = {
    search: "",
    onSearchChange: () => {},
    term: "",
    results: [ANA, BIA],
    isSearching: false,
    isError: false,
    onSelect,
  };
  const view = render(
    <>
      <LuxClientSearch {...props} />
      <button type="button">Fora da busca</button>
    </>,
  );
  const rerenderWith = (changes: Partial<typeof props>) =>
    view.rerender(
      <>
        <LuxClientSearch {...props} {...changes} />
        <button type="button">Fora da busca</button>
      </>,
    );
  return { rerenderWith };
}

describe("LuxClientSearch", () => {
  it("mostra a lupa em neutral-500", () => {
    const { container } = renderSearch(undefined);

    expect(container.querySelector("svg.lucide-search")).toHaveClass("text-neutral-500");
  });

  it.each([
    { results: [], status: "Nenhum paciente encontrado." },
    { results: [ANA], status: "1 paciente encontrado." },
    { results: [ANA, BIA], status: "2 pacientes encontrados." },
  ])("anuncia no masculino a contagem da busca: $status", ({ results, status }) => {
    renderSearch(results, "a");

    expect(screen.getByRole("searchbox")).toHaveAccessibleDescription(status);
  });

  it("pede o nome do paciente e lista os resultados como pacientes encontrados", () => {
    renderSearch([ANA, BIA], "a");

    expect(screen.getByRole("searchbox", { name: "Buscar paciente" })).toHaveAttribute(
      "placeholder",
      "Digite o nome do paciente",
    );
    expect(screen.getByRole("list", { name: "Pacientes encontrados" })).toBeInTheDocument();
  });

  describe("lista inicial com o campo vazio", () => {
    it("aparece ao focar o campo e fecha quando o foco sai do bloco da busca", async () => {
      const user = userEvent.setup();
      renderFocusable();

      expect(screen.queryByRole("list", { name: "Pacientes encontrados" })).not.toBeInTheDocument();

      await user.click(screen.getByRole("searchbox", { name: "Buscar paciente" }));

      const list = screen.getByRole("list", { name: "Pacientes encontrados" });
      expect(list).toHaveTextContent("Ana Souza");
      expect(list).toHaveTextContent("Bia Lima");
      expect(screen.getByRole("searchbox")).toHaveAccessibleDescription("2 pacientes encontrados.");

      await user.click(screen.getByRole("button", { name: "Fora da busca" }));

      expect(screen.queryByRole("list", { name: "Pacientes encontrados" })).not.toBeInTheDocument();
    });

    it("clicar numa paciente da lista inicial seleciona a paciente e mantém o foco no campo", async () => {
      const user = userEvent.setup();
      const onSelect = jest.fn();
      renderFocusable(onSelect);
      const field = screen.getByRole("searchbox", { name: "Buscar paciente" });

      await user.click(field);
      await user.click(screen.getByRole("button", { name: "Bia Lima" }));

      expect(onSelect).toHaveBeenCalledWith(BIA);
      expect(field).toHaveFocus();
    });

    it("volta quando o termo é apagado com o foco no campo", async () => {
      const user = userEvent.setup();
      const { rerenderWith } = renderFocusable();

      await user.click(screen.getByRole("searchbox", { name: "Buscar paciente" }));
      rerenderWith({ search: "ana", term: "ana", results: [ANA] });
      expect(screen.getByRole("list", { name: "Pacientes encontrados" })).not.toHaveTextContent("Bia Lima");

      rerenderWith({});

      expect(screen.getByRole("list", { name: "Pacientes encontrados" })).toHaveTextContent("Bia Lima");
    });
  });
});
