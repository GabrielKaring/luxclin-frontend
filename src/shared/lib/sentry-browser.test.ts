import type { ErrorEvent } from "@sentry/nextjs";
import { SessionExpiredError } from "@/shared/api/client";
import { HttpLoadError, PayloadError } from "./http-error";
import { browserBeforeSend, sentryBrowserOptions } from "./sentry-browser";

function abortedRequestReason(): unknown {
  const controller = new AbortController();
  controller.abort();
  return controller.signal.reason;
}

function eventWithPersonalData(): ErrorEvent {
  return {
    type: undefined,
    user: { email: "ana@clinica.test" },
    transaction: "/patients/77",
    request: {
      url: "http://app.test/patients/77?search=Maria&token=abc",
      cookies: { session: "segredo" },
      headers: { Authorization: "Bearer abc" },
      query_string: "search=Maria&token=abc",
    },
  } as ErrorEvent;
}

describe("browserBeforeSend", () => {
  test.each([
    ["HttpLoadError 403", new HttpLoadError(403, "sem permissão")],
    ["HttpLoadError 404", new HttpLoadError(404, "não encontrado")],
    ["HttpLoadError 422", new HttpLoadError(422, "dados inválidos")],
    ["clínica bloqueada mesmo com status 500", new HttpLoadError(500, "bloqueada", undefined, "CLINIC_ACCESS_BLOCKED")],
    ["PayloadError", new PayloadError("resposta fora do formato")],
    ["SessionExpiredError", new SessionExpiredError("Sessão expirada. Faça login novamente.")],
    ["requisição abortada", abortedRequestReason()],
  ])("descarta erro de negócio já tratado pela tela: %s", (_label, error) => {
    expect(browserBeforeSend(eventWithPersonalData(), { originalException: error })).toBeNull();
  });

  test.each([
    ["HttpLoadError 503", new HttpLoadError(503, "indisponível")],
    ["Error genérico", new Error("quebrou no render")],
  ])("reporta %s com o evento sem dado pessoal, cookie, header nem query", (_label, error) => {
    const sent = browserBeforeSend(eventWithPersonalData(), { originalException: error });

    expect(sent).not.toBeNull();
    expect(sent?.user).toBeUndefined();
    expect(sent?.request).toEqual({ url: "http://app.test/patients/:id" });
    expect(sent?.transaction).toBe("/patients/:id");
  });
});

describe("sentryBrowserOptions", () => {
  test("o navegador envia os eventos pelo túnel /monitoring da própria origem", () => {
    expect(sentryBrowserOptions.tunnel).toBe("/monitoring");
  });
});
