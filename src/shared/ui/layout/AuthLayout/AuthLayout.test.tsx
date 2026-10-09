import { render, screen } from "@testing-library/react";
import { AuthLayout } from "./AuthLayout";

function renderLayout(copyrightYear = 2031) {
  render(
    <AuthLayout
      copyrightYear={copyrightYear}
      quote={
        <>
          Sua clínica <em>organizada</em>
        </>
      }
      subtitle="Agenda, pacientes e financeiro num só lugar."
      topSlot={<a href="/login">Já tenho conta</a>}
    >
      <form aria-label="Cadastro" />
    </AuthLayout>,
  );
}

describe("AuthLayout", () => {
  it("exibe a citação, o subtítulo, o conteúdo do topo e o conteúdo principal recebidos", () => {
    renderLayout();

    expect(screen.getByText("organizada").tagName).toBe("EM");
    expect(screen.getByText("Agenda, pacientes e financeiro num só lugar.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Já tenho conta" })).toHaveAttribute("href", "/login");
    expect(screen.getByRole("form", { name: "Cadastro" })).toBeInTheDocument();
  });

  it("abre termos e privacidade da landing em nova aba, avisando isso ao leitor de tela, sem expor a janela de origem", () => {
    renderLayout();

    const terms = screen.getByRole("link", { name: "Termos" });
    const privacy = screen.getByRole("link", { name: "Privacidade" });

    expect(terms).toHaveAttribute("href", "https://luxclin.app.br/termos/");
    expect(privacy).toHaveAttribute("href", "https://luxclin.app.br/privacidade/");
    for (const link of [terms, privacy]) {
      expect(link).toHaveAttribute("target", "_blank");
      expect(link).toHaveAttribute("rel", "noopener noreferrer");
      expect(link).toHaveAccessibleDescription("Abre em nova aba");
    }
  });

  it("mostra no rodapé o ano de copyright recebido, não o do relógio de quem renderiza", () => {
    renderLayout(1999);

    expect(screen.getByText("© 1999 Luxclin")).toBeInTheDocument();
  });

  it("leva a ajuda ao e-mail de contato", () => {
    renderLayout();

    expect(screen.getByRole("link", { name: "Ajuda" })).toHaveAttribute(
      "href",
      "mailto:contato@luxclin.app.br",
    );
  });
});
