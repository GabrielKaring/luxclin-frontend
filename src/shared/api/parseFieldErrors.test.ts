import { parseFieldErrors } from "./parseFieldErrors";

describe("parseFieldErrors", () => {
  test("associa a cada campo de details a primeira mensagem, ignorando as vazias", () => {
    expect(
      parseFieldErrors({
        details: { email: ["E-mail já cadastrado.", "outra"], phone: "Telefone inválido.", name: [" "] },
      }),
    ).toEqual({ email: "E-mail já cadastrado.", phone: "Telefone inválido." });
  });

  test("devolve nenhum erro de campo quando o corpo não tem details ou não é objeto", () => {
    expect(parseFieldErrors({ message: "Dados inválidos." })).toEqual({});
    expect(parseFieldErrors("Bad Gateway")).toEqual({});
  });
});
