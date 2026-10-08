import { maskZipCode } from "./zip-code";

describe("maskZipCode", () => {
  test("mascara como 00000-000 e corta o que passa de oito dígitos", () => {
    expect(maskZipCode("01310")).toBe("01310");
    expect(maskZipCode("013101")).toBe("01310-1");
    expect(maskZipCode("01310-100 999")).toBe("01310-100");
  });
});
