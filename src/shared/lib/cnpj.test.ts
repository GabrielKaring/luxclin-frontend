import { formatCnpj } from "@/shared/lib/cnpj";

describe("formatCnpj", () => {
  test("formata CNPJ numérico de 14 dígitos", () => {
    expect(formatCnpj("11222333000181")).toBe("11.222.333/0001-81");
  });

  test("formata CNPJ alfanumérico em maiúsculas", () => {
    expect(formatCnpj("12abc34501de35")).toBe("12.ABC.345/01DE-35");
  });

  test.each([
    ["com menos de 14 caracteres", "11.222.333/0001-8"],
    ["com letra nos dígitos verificadores", "12ABC34501DE3X"],
  ])("devolve o valor recebido quando ele não tem forma de CNPJ: %s", (_caso, valor) => {
    expect(formatCnpj(valor)).toBe(valor);
  });
});
