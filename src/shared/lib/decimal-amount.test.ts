import { decimalAmount } from "./decimal-amount";

describe("decimalAmount", () => {
  test.each([
    ["150.00", 150],
    ["10", 10],
    ["0.00", 0],
  ])("decimal sem sinal em texto %p vira o número %p", (value, expected) => {
    expect(decimalAmount(value)).toBe(expected);
  });

  test.each([["abc"], ["1e3"], ["0x10"], [""], [" 150.00"], ["-5.00"], [null], [150]])(
    "%p fora do formato decimal em texto vira null",
    (value) => {
      expect(decimalAmount(value)).toBeNull();
    },
  );
});
