import { renderHook, act } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { useNow } from "./useAgendaNow";

const START = Date.parse("2026-10-22T12:00:00Z");

function NowProbe() {
  return <span>{String(useNow())}</span>;
}

beforeEach(() => {
  jest.useFakeTimers({ now: START });
});

afterEach(() => {
  jest.useRealTimers();
});

describe("useNow", () => {
  it("no HTML do servidor ainda não tem hora, para não divergir da hidratação", () => {
    expect(renderToString(<NowProbe />)).toBe("<span>null</span>");
  });

  it("ao montar lê o relógio e só avança a cada 30 segundos", () => {
    const { result } = renderHook(() => useNow());

    expect(result.current).toBe(START);

    act(() => jest.advanceTimersByTime(29_999));
    expect(result.current).toBe(START);

    act(() => jest.advanceTimersByTime(1));
    expect(result.current).toBe(START + 30_000);
  });

  it("ao desmontar não deixa intervalo rodando", () => {
    const { unmount } = renderHook(() => useNow());
    expect(jest.getTimerCount()).toBe(1);

    unmount();

    expect(jest.getTimerCount()).toBe(0);
  });

  it("desligado não cria intervalo e fica sem hora", () => {
    const { result } = renderHook(() => useNow(30_000, Date.now, false));

    expect(result.current).toBeNull();
    expect(jest.getTimerCount()).toBe(0);
  });

  it("ao ser desligado volta a ficar sem hora e encerra o intervalo", () => {
    const { result, rerender } = renderHook(({ enabled }) => useNow(30_000, Date.now, enabled), {
      initialProps: { enabled: true },
    });
    expect(result.current).toBe(START);

    rerender({ enabled: false });

    expect(result.current).toBeNull();
    expect(jest.getTimerCount()).toBe(0);
  });
});
