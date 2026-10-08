import { formatAgreedCommission } from "./format";

describe("formatAgreedCommission", () => {
  test("comissão percentual sai em %, e fixa em reais", () => {
    expect(formatAgreedCommission("percentage", 12.5)).toBe("12,5%");
    expect(formatAgreedCommission("fixed", 50).replace(/\s/g, " ")).toBe("R$ 50,00");
  });
});
