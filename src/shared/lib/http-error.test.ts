import {
  failureMessage,
  HttpLoadError,
  isAutoRetryable,
  isForbidden,
  isUserRetryable,
  PayloadError,
  TERMINAL_MESSAGE,
} from "./http-error";

describe("retentativa", () => {
  test.each([
    ["429 deixa o usuário tentar de novo, mas não repete sozinho", new HttpLoadError(429, "x"), true, false],
    ["408 repete pelo usuário e automaticamente", new HttpLoadError(408, "x"), true, true],
    ["5xx repete pelo usuário e automaticamente", new HttpLoadError(503, "x"), true, true],
    ["outro 4xx não repete", new HttpLoadError(422, "x"), false, false],
    ["resposta ilegível nunca repete", new PayloadError("x"), false, false],
    ["erro desconhecido, como falha de rede, sempre repete", new TypeError("Failed to fetch"), true, true],
  ])("%s", (_regra, error, user, auto) => {
    expect(isUserRetryable(error)).toBe(user);
    expect(isAutoRetryable(error)).toBe(auto);
  });
});

describe("isForbidden", () => {
  test("decide pelo code quando a resposta traz um, e pelo status 403 quando não traz", () => {
    expect(isForbidden(new HttpLoadError(403, "x", undefined, "FORBIDDEN"))).toBe(true);
    expect(isForbidden(new HttpLoadError(403, "x", undefined, "ONBOARDING_INCOMPLETE"))).toBe(false);
    expect(isForbidden(new HttpLoadError(403, "x"))).toBe(true);
    expect(isForbidden(new HttpLoadError(404, "x"))).toBe(false);
  });
});

describe("failureMessage", () => {
  test("mostra a mensagem da resposta ilegível, a terminal para erro sem retentativa e nada para erro retentável comum", () => {
    expect(failureMessage(new PayloadError("Resposta inesperada do servidor."))).toBe(
      "Resposta inesperada do servidor.",
    );
    expect(failureMessage(new HttpLoadError(422, "x"))).toBe(TERMINAL_MESSAGE);
    expect(failureMessage(new HttpLoadError(503, "x"))).toBeUndefined();
  });

  test("429 mostra a espera informada pelo servidor, ou 60 segundos quando ele não informa", () => {
    expect(failureMessage(new HttpLoadError(429, "x", 90))).toBe(
      "Muitas requisições em pouco tempo. Aguarde 1 minuto e 30 segundos antes de tentar de novo.",
    );
    expect(failureMessage(new HttpLoadError(429, "x"))).toBe(
      "Muitas requisições em pouco tempo. Aguarde 1 minuto antes de tentar de novo.",
    );
  });
});
