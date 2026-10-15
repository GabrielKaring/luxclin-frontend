/** @jest-environment node */

import { register } from "./instrumentation";

const ORIGINAL_ENV = {
  API_URL: process.env.API_URL,
  NODE_ENV: process.env.NODE_ENV,
  NEXT_RUNTIME: process.env.NEXT_RUNTIME,
};

let exit: jest.SpyInstance;
let error: jest.SpyInstance;

function setEnv(name: string, value: string | undefined): void {
  const env = process.env as Record<string, string | undefined>;
  if (value === undefined) delete env[name];
  else env[name] = value;
}

beforeEach(() => {
  exit = jest.spyOn(process, "exit").mockImplementation((() => undefined) as never);
  error = jest.spyOn(console, "error").mockImplementation(() => {});
  setEnv("NODE_ENV", "production");
});

afterEach(() => {
  exit.mockRestore();
  error.mockRestore();
  for (const [name, value] of Object.entries(ORIGINAL_ENV)) setEnv(name, value);
});

describe("register", () => {
  test("no runtime node em produção sem API_URL encerra o processo com código 1 e loga a mensagem uma vez", () => {
    setEnv("NEXT_RUNTIME", "nodejs");
    setEnv("API_URL", undefined);

    register();

    expect(exit).toHaveBeenCalledWith(1);
    expect(error).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalledWith("API_URL não definida: o front não sobe em produção sem o endereço da API");
  });

  test("no runtime node em produção com API_URL definida segue o boot", () => {
    setEnv("NEXT_RUNTIME", "nodejs");
    setEnv("API_URL", "http://api.interna:8000");

    register();

    expect(exit).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
  });

  test("no runtime edge não confere API_URL nem encerra o processo", () => {
    setEnv("NEXT_RUNTIME", "edge");
    setEnv("API_URL", undefined);

    expect(() => register()).not.toThrow();
    expect(exit).not.toHaveBeenCalled();
  });
});
