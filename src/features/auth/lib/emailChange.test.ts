/** @jest-environment node */
import { QueryClient } from "@tanstack/react-query";
import { jsonResponse, mockFetch } from "../../../../tests/support/fetch";
import {
  CONNECTION_MESSAGE,
  emailChangeFailure,
  requestPendingEmail,
  syncPendingEmail,
} from "./emailChange";

const FALLBACK = "Não foi possível alterar o e-mail.";

describe("emailChangeFailure", () => {
  test("429 vira mensagem de espera com os segundos do Retry-After", async () => {
    const error = await emailChangeFailure(
      jsonResponse(429, { message: "Too Many Attempts." }, { "Retry-After": "90" }),
      FALLBACK,
    );

    expect(error.message).toBe(
      "Muitas requisições em pouco tempo. Aguarde 1 minuto e 30 segundos antes de tentar de novo.",
    );
    expect(error.retryAfterSeconds).toBe(90);
  });

  test("abaixo de 500 usa a mensagem, o code e os campos do servidor; 5xx e mensagem em branco usam o fallback", async () => {
    const invalid = await emailChangeFailure(
      jsonResponse(422, { code: "VALIDATION_ERROR", message: "E-mail inválido.", details: { email: ["Já está em uso."] } }),
      FALLBACK,
    );
    expect(invalid).toMatchObject({
      message: "E-mail inválido.",
      code: "VALIDATION_ERROR",
      fields: { email: "Já está em uso." },
    });

    expect((await emailChangeFailure(jsonResponse(500, { message: "SQLSTATE[23000]" }), FALLBACK)).message).toBe(FALLBACK);
    expect((await emailChangeFailure(jsonResponse(409, { message: "  " }), FALLBACK)).message).toBe(FALLBACK);
  });
});

describe("requestPendingEmail", () => {
  const PATH = "/api/proxy/api/v1/me/email";

  function backend(status: number, body: unknown) {
    mockFetch([{ method: "PATCH", path: PATH, status, body }]);
  }

  test("devolve o e-mail pendente, ou null quando o servidor não traz um", async () => {
    backend(200, { data: { pending_email: "nova@clinica.com" } });
    await expect(requestPendingEmail(PATH, { method: "PATCH" }, FALLBACK)).resolves.toBe("nova@clinica.com");

    backend(200, { data: { pending_email: null } });
    await expect(requestPendingEmail(PATH, { method: "PATCH" }, FALLBACK)).resolves.toBeNull();
  });

  test("falha de rede vira a mensagem de conexão, e resposta de erro vira a falha classificada", async () => {
    globalThis.fetch = jest.fn(async () => {
      throw new TypeError("fetch failed");
    }) as typeof fetch;
    await expect(requestPendingEmail(PATH, { method: "PATCH" }, FALLBACK)).rejects.toThrow(CONNECTION_MESSAGE);

    backend(422, { message: "E-mail inválido." });
    await expect(requestPendingEmail(PATH, { method: "PATCH" }, FALLBACK)).rejects.toThrow("E-mail inválido.");
  });
});

describe("syncPendingEmail", () => {
  test("grava o e-mail pendente no usuário em cache só quando ele existe, e invalida o usuário sempre", () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(["me"], { data: { email: "atual@clinica.com", pending_email: "antiga@clinica.com" } });

    syncPendingEmail(queryClient, null);
    expect(queryClient.getQueryData(["me"])).toEqual({
      data: { email: "atual@clinica.com", pending_email: "antiga@clinica.com" },
    });
    expect(queryClient.getQueryState(["me"])?.isInvalidated).toBe(true);

    syncPendingEmail(queryClient, "nova@clinica.com");
    expect(queryClient.getQueryData(["me"])).toEqual({
      data: { email: "atual@clinica.com", pending_email: "nova@clinica.com" },
    });
  });
});
