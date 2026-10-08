import { applyFieldErrors } from "./fieldErrors";

describe("applyFieldErrors", () => {
  test("aplica só os campos mapeados no formulário e devolve quantos aplicou", () => {
    const setError = jest.fn();

    const applied = applyFieldErrors(
      { new_email: "Já está em uso.", token: "Expirado." },
      { new_email: "email" },
      setError,
    );

    expect(applied).toBe(1);
    expect(setError).toHaveBeenCalledTimes(1);
    expect(setError).toHaveBeenCalledWith("email", { message: "Já está em uso." });
  });
});
