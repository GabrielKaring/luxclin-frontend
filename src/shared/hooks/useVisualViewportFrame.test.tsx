import { act, render, renderHook, screen } from "@testing-library/react";
import { LuxDrawer } from "@/shared/ui/components/Drawer";
import { useVisualViewportFrame } from "./useVisualViewportFrame";

class FakeVisualViewport extends EventTarget {
  constructor(
    public height: number,
    public offsetTop = 0,
    public scale = 1,
  ) {
    super();
  }

  resizeTo(height: number, offsetTop: number) {
    this.height = height;
    this.offsetTop = offsetTop;
    this.dispatchEvent(new Event("resize"));
  }
}

function installViewport(viewport: FakeVisualViewport) {
  Object.defineProperty(window, "innerHeight", { configurable: true, value: 800 });
  Object.defineProperty(window, "visualViewport", { configurable: true, value: viewport });
  return viewport;
}

afterEach(() => {
  Object.defineProperty(window, "visualViewport", { configurable: true, value: undefined });
});

describe("useVisualViewportFrame", () => {
  it.each([
    { when: "a área visível ocupa a janela inteira", viewport: new FakeVisualViewport(800) },
    { when: "a página está com zoom de pinça", viewport: new FakeVisualViewport(400, 120, 2) },
  ])("não devolve recorte quando $when", ({ viewport }) => {
    installViewport(viewport);

    const { result } = renderHook(() => useVisualViewportFrame());

    expect(result.current).toBeUndefined();
  });

  it("devolve o topo e a altura da área visível quando o teclado a encolhe e acompanha o redimensionamento", () => {
    const viewport = installViewport(new FakeVisualViewport(800));
    const { result } = renderHook(() => useVisualViewportFrame());

    act(() => viewport.resizeTo(450, 30));
    expect(result.current).toEqual({ top: 30, height: 450 });

    act(() => viewport.resizeTo(800, 0));
    expect(result.current).toBeUndefined();
  });

  it("inativo não assina a área visível nem devolve recorte, mesmo com o teclado aberto", () => {
    const viewport = installViewport(new FakeVisualViewport(450, 30));
    const subscribe = jest.spyOn(viewport, "addEventListener");

    const { result } = renderHook(() => useVisualViewportFrame(false));

    expect(subscribe).not.toHaveBeenCalled();
    expect(result.current).toBeUndefined();
  });
});

describe("LuxDrawer com o teclado aberto", () => {
  it("prende a gaveta na área visível acima do teclado", () => {
    installViewport(new FakeVisualViewport(450, 30));

    render(
      <LuxDrawer open onOpenChange={jest.fn()} title="Paciente" subtitle="Ficha do paciente">
        <p>detalhes</p>
      </LuxDrawer>,
    );

    expect(screen.getByRole("dialog")).toHaveStyle({ top: "30px", height: "450px", bottom: "auto" });
  });
});

describe("LuxDrawer fechado", () => {
  it("não assina a área visível", () => {
    const viewport = installViewport(new FakeVisualViewport(450, 30));
    const subscribe = jest.spyOn(viewport, "addEventListener");

    render(
      <LuxDrawer open={false} onOpenChange={jest.fn()} title="Paciente">
        <p>detalhes</p>
      </LuxDrawer>,
    );

    expect(subscribe).not.toHaveBeenCalled();
  });
});
