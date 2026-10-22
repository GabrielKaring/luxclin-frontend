import { render, screen, within } from "@testing-library/react";
import { AppLayout } from "./AppLayout";

jest.mock("next/navigation", () => ({ usePathname: () => "/dashboard" }));

function renderLayout() {
  return render(
    <AppLayout
      permissions={["dashboard.view"]}
      user={{ name: "Bia Souza", role: "Recepção" }}
      help={<button type="button">Ajuda</button>}
    >
      <p>conteúdo</p>
    </AppLayout>,
  );
}

describe("shell do painel da clínica", () => {
  it("mostra no topo o menu, a ajuda e o avatar, sem botão de notificações", () => {
    renderLayout();

    const topo = within(screen.getByRole("banner"));

    expect(topo.queryByRole("button", { name: "Notificações" })).not.toBeInTheDocument();
    expect(topo.getByRole("button", { name: "Abrir menu" })).toBeInTheDocument();
    expect(topo.getByRole("button", { name: "Ajuda" })).toBeInTheDocument();
    expect(topo.getByText("BS")).toBeInTheDocument();
  });

  it("ocupa a altura da área visível do navegador, não a do viewport inteiro", () => {
    const { container } = renderLayout();

    const shell = container.firstElementChild;

    expect(shell).toHaveClass("h-dvh");
    expect(shell).not.toHaveClass("h-screen");
  });
});
