import { stepIndex } from "./steps";

describe("stepIndex", () => {
  test("recém-cadastrado está no primeiro passo e passo fora do fluxo fica no último", () => {
    expect(stepIndex("registered")).toBe(0);
    expect(stepIndex("clinic_setup")).toBe(2);
    expect(stepIndex("completed")).toBe(3);
  });
});
