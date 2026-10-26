import { render, screen, within } from "@testing-library/react";
import { PortalLayout } from ".";
import { PORTAL_NAV } from "./nav-config";

jest.mock("next/navigation", () => ({ usePathname: () => "/portal/appointments" }));

function renderPortal() {
  return render(
    <PortalLayout userName="Maria Aparecida dos Santos Oliveira" showNav>
      <p>conteúdo</p>
    </PortalLayout>,
  );
}

describe("PortalLayout no toque", () => {
  it("logo e itens da navegação têm alvo mínimo de 44px no toque sem mudar o desktop", () => {
    renderPortal();

    const logo = screen.getByRole("link", { name: "Seu portal" });
    expect(logo).toHaveAttribute("href", "/portal");
    expect(logo).toHaveAttribute("aria-label", "Seu portal");
    expect(within(logo).getByText("Seu portal")).toHaveClass("hidden", "sm:inline");
    expect(logo).toHaveClass("pointer-coarse:min-h-11", "pointer-coarse:min-w-11", "shrink-0");
    expect(logo).not.toHaveClass("min-h-11");
    expect(logo).not.toHaveClass("min-w-11");

    const nav = screen.getByRole("navigation", { name: "Navegação do portal" });
    const items = within(nav).getAllByRole("link");
    expect(items).toHaveLength(PORTAL_NAV.length);
    for (const item of items) {
      expect(item).toHaveClass("pointer-coarse:min-h-11", "py-2");
      expect(item).not.toHaveClass("min-h-11");
    }
  });

  it("nome do paciente continua truncado e ganha alvo de 44px no toque", () => {
    renderPortal();

    const name = screen.getByRole("link", { name: "Maria Aparecida dos Santos Oliveira" });
    expect(name).toHaveAttribute("href", "/portal/profile");
    expect(name).toHaveClass("truncate", "pointer-coarse:min-w-11", "pointer-coarse:leading-11");
    expect(name).not.toHaveClass("min-w-11");
    expect(name).not.toHaveClass("leading-11");
  });

  it("no celular o fim do conteúdo soma a área segura do rodapé ao respiro da barra, e na tela larga o respiro segue o mesmo", () => {
    renderPortal();

    const content = screen.getByRole("main").parentElement;
    expect(content).toHaveClass("pb-[calc(6rem+env(safe-area-inset-bottom))]", "sm:pb-10");
    expect(content).not.toHaveClass("pb-24");
  });

  it("topo e conteúdo recuam pela área segura de cada lado, com 16px de mínimo quando não há recorte", () => {
    renderPortal();

    const lateralSafeArea = [
      "pl-[max(1rem,env(safe-area-inset-left))]",
      "pr-[max(1rem,env(safe-area-inset-right))]",
    ];
    const top = screen.getByRole("link", { name: "Seu portal" }).parentElement;
    const content = screen.getByRole("main").parentElement;

    for (const container of [top, content]) {
      expect(container).toHaveClass(...lateralSafeArea);
      expect(container).not.toHaveClass("px-4");
    }
    expect(content).toHaveClass("pb-[calc(6rem+env(safe-area-inset-bottom))]");
  });
});
