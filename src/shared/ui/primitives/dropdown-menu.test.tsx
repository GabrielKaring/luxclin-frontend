import { render, screen } from "@testing-library/react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "./dropdown-menu";

describe("DropdownMenuItem", () => {
  it("tem altura mínima de 44px no toque mesmo com padding passado pelo chamador", () => {
    render(
      <DropdownMenu open>
        <DropdownMenuTrigger>Ações</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem className="py-1">Excluir</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );

    const item = screen.getByRole("menuitem", { name: "Excluir" });
    expect(item).toHaveClass("pointer-coarse:min-h-11", "py-1");
    expect(item).not.toHaveClass("min-h-11");
  });
});
