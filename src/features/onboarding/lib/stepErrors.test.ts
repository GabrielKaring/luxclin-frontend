import { applyStepErrors, OnboardingStepError } from "./stepErrors";

describe("applyStepErrors", () => {
  const error = new OnboardingStepError("Não foi possível salvar a clínica.", {
    details: { name: ["Nome obrigatório."], cnpj: ["CNPJ inválido."] },
  });

  test("marca só os campos exibidos nesta etapa e, quando marca algum, não devolve mensagem geral", () => {
    const setError = jest.fn();

    expect(applyStepErrors(error, setError, ["name", "phone"])).toBeNull();
    expect(setError).toHaveBeenCalledTimes(1);
    expect(setError).toHaveBeenCalledWith("name", { message: "Nome obrigatório." });
  });

  test("sem campo da etapa para marcar, devolve a mensagem geral", () => {
    const setError = jest.fn();

    expect(applyStepErrors(error, setError, ["phone"])).toBe("Não foi possível salvar a clínica.");
    expect(setError).not.toHaveBeenCalled();
  });
});
