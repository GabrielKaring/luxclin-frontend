import { ClientNotFoundError, retryUnlessClientNotFound } from "./errors";

describe("retryUnlessClientNotFound", () => {
  test("não repete paciente não encontrado e repete outro erro uma única vez", () => {
    expect(retryUnlessClientNotFound(0, new ClientNotFoundError())).toBe(false);
    expect(retryUnlessClientNotFound(0, new Error("503"))).toBe(true);
    expect(retryUnlessClientNotFound(1, new Error("503"))).toBe(false);
  });
});
