import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LuxClientSearch } from ".";

const ANA = { id: "c1", name: "Ana Souza" };
const BIA = { id: "c2", name: "Bia Lima" };

describe("LuxClientSearch e o foco", () => {
  it("clicar numa paciente da lista inicial mantém o foco no campo", async () => {
    const user = userEvent.setup();
    render(
      <LuxClientSearch
        search=""
        onSearchChange={() => {}}
        term=""
        results={[ANA, BIA]}
        isSearching={false}
        isError={false}
        onSelect={() => {}}
      />,
    );
    const field = screen.getByRole("searchbox", { name: "Buscar paciente" });

    await user.click(field);
    await user.click(screen.getByRole("button", { name: "Bia Lima" }));

    expect(field).toHaveFocus();
  });
});
