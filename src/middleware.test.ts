/** @jest-environment node */

import { unstable_doesMiddlewareMatch } from "next/experimental/testing/server";
import { config } from "./middleware";

describe("matcher do middleware", () => {
  test("deixa o túnel do Sentry passar sem sessão", () => {
    expect(unstable_doesMiddlewareMatch({ config, url: "/monitoring?o=1&p=2&r=us" })).toBe(false);
  });

  test("continua interceptando rota privada", () => {
    expect(unstable_doesMiddlewareMatch({ config, url: "/patients/42" })).toBe(true);
  });

  test("intercepta página com ponto no caminho, para ela receber a CSP, e deixa de fora os arquivos estáticos servidos na raiz", () => {
    expect(unstable_doesMiddlewareMatch({ config, url: "/patients/maria.silva" })).toBe(true);
    for (const url of ["/icon.svg?6b1e4f1d2c3a", "/apple-icon.png?6b1e4f1d2c3a", "/favicon.ico"]) {
      expect({ url, matched: unstable_doesMiddlewareMatch({ config, url }) }).toEqual({ url, matched: false });
    }
  });
});
