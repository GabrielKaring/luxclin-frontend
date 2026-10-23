import { render, screen } from "@testing-library/react";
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
});
