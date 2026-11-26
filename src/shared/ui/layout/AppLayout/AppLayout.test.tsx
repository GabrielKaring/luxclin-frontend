import { render, screen, within } from "@testing-library/react";
import { AppLayout } from "./AppLayout";

jest.mock("next/navigation", () => ({ usePathname: () => "/dashboard" }));

function renderLayout(permissions: string[] = ["dashboard.view"]) {
  return render(
    <AppLayout
      permissions={permissions}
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

  it("prende ao shell os elementos posicionados da página, que rolam com a área principal sem estender o documento", () => {
    const { container } = renderLayout();

    const main = screen.getByRole("main");

    expect(container.firstElementChild).toHaveClass("relative");
    expect(main).toHaveClass("relative", "overflow-auto");
  });

  it("rola o menu lateral por dentro sem repassar a rolagem para a página", () => {
    renderLayout();

    const menu = within(screen.getByRole("complementary")).getByRole("navigation");

    expect(menu).toHaveClass("overflow-y-auto", "overscroll-contain");
  });

  it.each([
    [["appointments.view-own"], "Meu dia"],
    [["dashboard.view", "appointments.view-own"], "Dashboard"],
    [["dashboard.view"], "Dashboard"],
  ])("com as permissões %j chama o item do painel de %s no menu e o marca como página atual em /dashboard", (permissions, label) => {
    renderLayout(permissions);

    const sidebar = within(screen.getByRole("complementary"));

    const item = sidebar.getByRole("link", { name: label });
    expect(item).toHaveAttribute("href", "/dashboard");
    expect(item).toHaveAttribute("aria-current", "page");
  });
});
