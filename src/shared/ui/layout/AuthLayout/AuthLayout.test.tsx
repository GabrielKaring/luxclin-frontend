import { render, screen, within } from "@testing-library/react";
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
  it("exibe a citação, o subtítulo e o conteúdo principal recebidos", () => {
    renderLayout();

    expect(screen.getByText("organizada").tagName).toBe("EM");
    expect(screen.getByText("Agenda, pacientes e financeiro num só lugar.")).toBeInTheDocument();
    expect(screen.getByRole("form", { name: "Cadastro" })).toBeInTheDocument();
  });

  it("abaixo de lg tira o conteúdo do topo do cabeçalho e o mostra centralizado depois do conteúdo principal", () => {
    renderLayout();

    const form = screen.getByRole("form", { name: "Cadastro" });
    const belowForm = within(screen.getByRole("main")).getByRole("link", { name: "Já tenho conta" });
    const inHeader = within(screen.getByRole("banner")).getByRole("link", { name: "Já tenho conta" });

    expect(inHeader.closest(".hidden")).not.toBeNull();
    expect(belowForm.closest(".hidden")).toBeNull();
    expect(belowForm.closest(".text-center")).not.toBeNull();
    expect(form.compareDocumentPosition(belowForm) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("a partir de lg mantém o conteúdo do topo só no cabeçalho", () => {
    renderLayout();

    const belowForm = within(screen.getByRole("main")).getByRole("link", { name: "Já tenho conta" });
    const inHeader = within(screen.getByRole("banner")).getByRole("link", { name: "Já tenho conta" });

    expect(belowForm.closest(".lg\\:hidden")).not.toBeNull();
    expect(inHeader.closest(".hidden")?.className).toMatch(/(^|\s)lg:(contents|flex|block)(\s|$)/);
  });

  it("com toque dá 44px de alvo a termos, privacidade e ajuda do rodapé, sem mudar a altura com mouse e sem desalinhar o copyright", () => {
    renderLayout();

    expect(screen.getByRole("contentinfo")).toHaveClass("items-center");
    for (const name of ["Termos", "Privacidade", "Ajuda"]) {
      const link = screen.getByRole("link", { name });
      expect(link).toHaveClass("pointer-coarse:leading-11", "pointer-coarse:min-w-11");
      expect(link).not.toHaveClass("leading-11");
    }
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
