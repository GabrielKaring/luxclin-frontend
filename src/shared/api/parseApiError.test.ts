import { parseApiError } from "./parseApiError";

const FALLBACK = "Ocorreu um erro inesperado. Tente novamente.";

describe("parseApiError", () => {
  test("prefere a primeira mensagem não vazia de details, em lista ou texto, à message", () => {
    expect(
      parseApiError({
        message: "Dados inválidos.",
        details: { name: ["  "], email: ["E-mail já cadastrado.", "outra"] },
      }),
    ).toBe("E-mail já cadastrado.");
    expect(parseApiError({ message: "Dados inválidos.", details: { cpf: "CPF inválido." } })).toBe(
      "CPF inválido.",
    );
  });

  test("usa a message quando details não traz mensagem, e o fallback quando nada serve", () => {
    expect(parseApiError({ message: "Dados inválidos.", details: { name: [" "] } })).toBe(
      "Dados inválidos.",
    );
    expect(parseApiError({ message: "   ", details: null })).toBe(FALLBACK);
    expect(parseApiError("Internal Server Error")).toBe(FALLBACK);
    expect(parseApiError(null, "Não foi possível salvar.")).toBe("Não foi possível salvar.");
  });
});
