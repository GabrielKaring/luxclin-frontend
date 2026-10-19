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
});
