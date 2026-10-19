import { maskPhone } from "./phone";

describe("maskPhone", () => {
  test("mascara fixo com quatro dígitos antes do hífen e celular com cinco, cortando o que passa de onze", () => {
    expect(maskPhone("1133334444")).toBe("(11) 3333-4444");
    expect(maskPhone("11987654321")).toBe("(11) 98765-4321");
    expect(maskPhone("(11) 98765-43219999")).toBe("(11) 98765-4321");
  });
});
