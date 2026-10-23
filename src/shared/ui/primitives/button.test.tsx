import { render, screen } from "@testing-library/react";
import { Button } from "./button";

describe("Button no toque", () => {
  it("mantém o alvo mínimo de 44px quando o chamador fixa size-8, sem mudar o tamanho com mouse", () => {
    render(
      <Button size="icon" className="size-8" aria-label="Editar">
        x
      </Button>,
    );

    const button = screen.getByRole("button", { name: "Editar" });
    expect(button).toHaveClass("pointer-coarse:min-h-11", "pointer-coarse:min-w-11", "size-8", "text-sm");
    expect(button).not.toHaveClass("min-h-11");
    expect(button).not.toHaveClass("min-w-11");
  });
});

describe("Button destrutivo", () => {
  it("pinta com o token destrutivo e, desabilitado, esmaece só até 80% de opacidade", () => {
    render(
      <Button variant="destructive" disabled>
        Excluir
      </Button>,
    );

    const button = screen.getByRole("button", { name: "Excluir" });
    expect(button).toHaveClass("bg-destructive", "text-destructive-foreground", "disabled:opacity-80");
    expect(button).not.toHaveClass("disabled:opacity-50");
  });
});

describe("Button nas variantes de ação", () => {
  it.each([
    { variant: "default" as const, esperado: ["bg-action", "text-action-foreground"], antigo: ["bg-primary", "text-primary-foreground"] },
    { variant: "link" as const, esperado: ["text-action"], antigo: ["text-primary"] },
  ])("pinta a variante $variant com o token action, não com o rosé primary", ({ variant, esperado, antigo }) => {
    render(<Button variant={variant}>Salvar</Button>);

    const button = screen.getByRole("button", { name: "Salvar" });
    expect(button).toHaveClass(...esperado);
    for (const classe of antigo) expect(button).not.toHaveClass(classe);
  });
});

describe("Button no raio de controle", () => {
  it("usa o raio de controle no tamanho sm, cede ao raio inteiro do chamador e convive com o raio de um lado só", () => {
    render(
      <>
        <Button size="sm">Padrão</Button>
        <Button size="sm" className="rounded-full">
          Redondo
        </Button>
        <Button size="sm" className="rounded-l-none">
          Agrupado
        </Button>
      </>,
    );

    expect(screen.getByRole("button", { name: "Padrão" })).toHaveClass("rounded-control");
    expect(screen.getByRole("button", { name: "Padrão" })).not.toHaveClass("rounded-md");
    expect(screen.getByRole("button", { name: "Redondo" })).toHaveClass("rounded-full");
    expect(screen.getByRole("button", { name: "Redondo" })).not.toHaveClass("rounded-control");
    expect(screen.getByRole("button", { name: "Agrupado" })).toHaveClass("rounded-control", "rounded-l-none");
  });
});

describe("Button ao ser pressionado", () => {
  it("responde na duração instantânea e só encolhe quando o sistema permite movimento", () => {
    render(<Button>Salvar</Button>);

    const button = screen.getByRole("button", { name: "Salvar" });
    expect(button).toHaveClass("active:duration-(--dur-instant)", "motion-safe:active:scale-98");
    expect(button.className).not.toMatch(/(^|\s)active:scale-/);
  });
});
