import { isValidCpf, maskCpf } from "@/shared/lib/cpf";

describe("isValidCpf", () => {
  test("aceita CPF com dígitos verificadores corretos, com ou sem máscara", () => {
    expect(isValidCpf("52998224725")).toBe(true);
    expect(isValidCpf("529.982.247-25")).toBe(true);
  });

  test.each([
    ["primeiro", "529.982.247-33"],
    ["segundo", "529.982.247-24"],
  ])("rejeita CPF com o %s dígito verificador errado", (_posicao, cpf) => {
    expect(isValidCpf(cpf)).toBe(false);
  });

  test("rejeita CPF de dígitos todos iguais, mesmo com dígitos verificadores consistentes", () => {
    expect(isValidCpf("111.111.111-11")).toBe(false);
  });
});

describe("maskCpf", () => {
  test("aplica a máscara à medida que os dígitos são digitados", () => {
    expect(maskCpf("5299")).toBe("529.9");
    expect(maskCpf("5299822")).toBe("529.982.2");
    expect(maskCpf("529982247")).toBe("529.982.247");
    expect(maskCpf("5299822472")).toBe("529.982.247-2");
  });

  test("descarta o que não é dígito e o que passa do décimo primeiro dígito", () => {
    expect(maskCpf("529a982.247-2599")).toBe("529.982.247-25");
  });
});
