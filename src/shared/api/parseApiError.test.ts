import { fakeResponse } from "../../../tests/support/fetch";
import { errorBody, parseApiError } from "./parseApiError";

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

describe("errorBody", () => {
  test.each([500, 503])(
    "na resposta %i descarta a message e os details do servidor e mantém o code",
    async (status) => {
      const body = await errorBody(
        fakeResponse(status, {
          code: "SERVICE_UNAVAILABLE",
          message: "Unable to write file at location: http://169.254.169.254/latest/meta-data",
          details: { photos: ["SQLSTATE[08006] connection refused"] },
        }),
      );

      expect(body.code).toBe("SERVICE_UNAVAILABLE");
      expect(parseApiError(body)).toBe(FALLBACK);
      expect(parseApiError(body, "Não foi possível salvar.")).toBe("Não foi possível salvar.");
    },
  );

  test("no 502 API_UNAVAILABLE mostra a mensagem do front, não a message nem os details do corpo", async () => {
    const body = await errorBody(
      fakeResponse(502, {
        code: "API_UNAVAILABLE",
        message: "connect ECONNREFUSED 10.0.3.7:8000",
        details: { upstream: ["getaddrinfo ENOTFOUND api.interna"] },
      }),
    );

    expect(body.code).toBe("API_UNAVAILABLE");
    expect(body.details).toBeUndefined();
    expect(parseApiError(body, "Não foi possível salvar.")).toBe(
      "Não foi possível falar com o servidor. Tente novamente em instantes.",
    );
  });

  test("na resposta 4xx mantém a message e os details do servidor", async () => {
    const conflict = await errorBody(
      fakeResponse(409, { code: "RESOURCE_CONFLICT", message: "Já existe um agendamento neste horário." }),
    );
    const invalid = await errorBody(
      fakeResponse(422, {
        code: "VALIDATION_ERROR",
        message: "Os dados fornecidos são inválidos.",
        details: { email: ["E-mail já cadastrado."] },
      }),
    );

    expect(parseApiError(conflict, "x")).toBe("Já existe um agendamento neste horário.");
    expect(invalid.details).toEqual({ email: ["E-mail já cadastrado."] });
    expect(parseApiError(invalid, "x")).toBe("E-mail já cadastrado.");
  });
});
