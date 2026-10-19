import { deltaOf } from "./delta";

describe("deltaOf", () => {
  test("marca alta com + e queda com o sinal de menos tipográfico, e não mostra variação zero", () => {
    expect(deltaOf(5, "5%")).toEqual({ label: "+5%", dir: "up" });
    expect(deltaOf(-5, "5%")).toEqual({ label: "−5%", dir: "down" });
    expect(deltaOf(0, "0%")).toBeUndefined();
  });
});
