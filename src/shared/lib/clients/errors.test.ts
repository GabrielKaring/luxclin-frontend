import { HttpLoadError } from "@/shared/lib/http-error";
import { ClientNotFoundError, retryUnlessClientNotFound } from "./errors";

describe("retryUnlessClientNotFound", () => {
  test("não repete paciente não encontrado e repete outro erro uma única vez", () => {
    expect(retryUnlessClientNotFound(0, new ClientNotFoundError())).toBe(false);
    expect(retryUnlessClientNotFound(0, new Error("503"))).toBe(true);
    expect(retryUnlessClientNotFound(1, new Error("503"))).toBe(false);
  });

  test("não repete o acesso negado e repete o erro de servidor uma vez", () => {
    expect(retryUnlessClientNotFound(0, new HttpLoadError(403, "Sem acesso.", undefined, "FORBIDDEN"))).toBe(false);
    expect(retryUnlessClientNotFound(0, new HttpLoadError(500, "Erro interno."))).toBe(true);
  });
});
