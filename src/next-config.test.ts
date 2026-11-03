/** @jest-environment node */

import nextConfig from "../next.config";

describe("configuração exportada do Next", () => {
  test("o servidor não anuncia o framework no cabeçalho X-Powered-By", () => {
    expect(nextConfig.poweredByHeader).toBe(false);
  });
});
