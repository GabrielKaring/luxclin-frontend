/** @jest-environment node */

import { apiUrl } from "./api-url";

const ORIGINAL_API_URL = process.env.API_URL;
const ORIGINAL_NODE_ENV = process.env.NODE_ENV;
const MISSING_API_URL_MESSAGE = "API_URL não definida: o front não sobe em produção sem o endereço da API";

function setEnv(name: string, value: string | undefined): void {
  const env = process.env as Record<string, string | undefined>;
  if (value === undefined) delete env[name];
  else env[name] = value;
}

afterEach(() => {
  setEnv("API_URL", ORIGINAL_API_URL);
  setEnv("NODE_ENV", ORIGINAL_NODE_ENV);
});

describe("apiUrl", () => {
  test("devolve o endereço configurado sem os espaços das pontas", () => {
    setEnv("NODE_ENV", "production");
    setEnv("API_URL", "  http://api.interna:8000 \n");

    expect(apiUrl()).toBe("http://api.interna:8000");
  });

  test.each([
    ["ausente", undefined],
    ["vazia", ""],
    ["só com espaços", "   "],
  ])("em produção recusa a variável %s com mensagem que nomeia API_URL", (_label, value) => {
    setEnv("NODE_ENV", "production");
    setEnv("API_URL", value);

    expect(() => apiUrl()).toThrow(new Error(MISSING_API_URL_MESSAGE));
  });

  test("fora de produção, sem a variável, cai no endereço local da API", () => {
    setEnv("NODE_ENV", "development");
    setEnv("API_URL", undefined);

    expect(apiUrl()).toBe("http://localhost:8000");
  });
});
