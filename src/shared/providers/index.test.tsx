import { act, render, screen, waitFor } from "@testing-library/react";
import { toast } from "sonner";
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

  it("mostra o aviso na moldura da marca, sem cores ricas, com o ícone do tipo", async () => {
    render(<Providers>conteúdo</Providers>);

    act(() => {
      toast.error("Não foi possível salvar.");
      toast.success("Paciente salvo.");
    });

    const error = (await screen.findByText("Não foi possível salvar.")).closest("[data-sonner-toast]")!;
    const success = (await screen.findByText("Paciente salvo.")).closest("[data-sonner-toast]")!;
    expect(error.closest("[data-sonner-toaster]")).toHaveClass("lux-toaster");
    expect(error).not.toHaveAttribute("data-rich-colors", "true");
    expect(success).not.toHaveAttribute("data-rich-colors", "true");
    expect(error.querySelector("[data-icon] svg")).toHaveClass("lucide-circle-x");
    expect(success.querySelector("[data-icon] svg")).toHaveClass("lucide-circle-check");
  });

  it("afasta o aviso das bordas laterais pela área segura, com 24px no mínimo", async () => {
    render(<Providers>conteúdo</Providers>);

    act(() => {
      toast("Aviso.");
    });

    const toaster = (await screen.findByText("Aviso.")).closest<HTMLElement>("[data-sonner-toaster]")!;
    expect(toaster.style.getPropertyValue("--offset-right")).toBe("max(24px, env(safe-area-inset-right))");
    expect(toaster.style.getPropertyValue("--offset-left")).toBe("max(24px, env(safe-area-inset-left))");
  });
});
