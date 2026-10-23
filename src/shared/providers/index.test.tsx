import { render, waitFor } from "@testing-library/react";
import { Providers } from "./index";

function preferDarkScheme() {
  // Responde só à consulta inicial: não emite evento de mudança quando o sistema troca de tema.
  window.matchMedia = jest.fn((query: string) => ({
    matches: query.includes("prefers-color-scheme: dark"),
    media: query,
    onchange: null,
    addListener: jest.fn(),
    removeListener: jest.fn(),
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    dispatchEvent: jest.fn(),
  }));
}

describe("Providers", () => {
  afterEach(() => {
    localStorage.clear();
    document.documentElement.className = "";
  });

  it("mantém o tema claro com o sistema em modo escuro e um tema escuro salvo de antes", async () => {
    preferDarkScheme();
    localStorage.setItem("theme", "dark");

    render(<Providers>conteúdo</Providers>);

    await waitFor(() => expect(document.documentElement).toHaveClass("light"));
    expect(document.documentElement).not.toHaveClass("dark");
  });
});
