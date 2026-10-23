import { render, screen } from "@testing-library/react";
import { LuxBlockSkeleton, LuxCardSkeleton, LuxSkeleton } from "./lux-skeleton";

describe("LuxSkeleton", () => {
  it("brilha com o shimmer quente no lugar do pulso", () => {
    const { container } = render(<LuxSkeleton className="h-4" />);

    expect(container.firstElementChild).toHaveClass("lux-shimmer", "h-4");
    expect(container.firstElementChild).not.toHaveClass("animate-pulse");
  });
});

describe("LuxCardSkeleton", () => {
  it("tem uma única moldura de card, recortada, com um só shimmer dentro", () => {
    render(<LuxCardSkeleton label="Carregando os agendamentos" className="h-28" />);
    const frames = screen.getByRole("status").querySelectorAll(".shadow-card");

    expect(frames).toHaveLength(1);
    expect(frames[0]).toHaveClass("rounded-card", "overflow-hidden", "h-28");
    expect(frames[0]).not.toHaveClass("lux-shimmer");
    expect(frames[0].querySelectorAll(".lux-shimmer")).toHaveLength(1);
    expect(frames[0]).toHaveAttribute("aria-hidden", "true");
  });

  it("com várias linhas anuncia o carregamento uma vez só e esconde cada card, com uma sombra por card", () => {
    const { container } = render(<LuxCardSkeleton label="Carregando os agendamentos" rows={2} />);
    const status = screen.getAllByRole("status");
    const frames = container.querySelectorAll(".shadow-card");

    expect(status).toHaveLength(1);
    expect(status[0]).toHaveTextContent("Carregando os agendamentos");
    expect(frames).toHaveLength(2);
    frames.forEach((frame) => {
      expect(frame).toHaveAttribute("aria-hidden", "true");
      expect(frame.querySelectorAll(".shadow-card")).toHaveLength(0);
    });
  });
});

describe("LuxBlockSkeleton", () => {
  it("anuncia o rótulo e mostra o shimmer escondido no tamanho pedido", () => {
    render(<LuxBlockSkeleton label="Carregando o faturamento por dia" className="h-64" />);
    const status = screen.getByRole("status");
    const shimmer = status.querySelector(".lux-shimmer");

    expect(status).toHaveTextContent("Carregando o faturamento por dia");
    expect(shimmer).toHaveClass("h-64");
    expect(shimmer).toHaveAttribute("aria-hidden", "true");
  });
});
