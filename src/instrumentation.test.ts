/** @jest-environment node */

import * as Sentry from "@sentry/nextjs";
import type { Breadcrumb, ErrorEvent, EventHint } from "@sentry/nextjs";
import { onRequestError, register } from "./instrumentation";

jest.mock("@sentry/nextjs", () => ({
  init: jest.fn(),
  captureRequestError: jest.fn(),
}));

const init = jest.mocked(Sentry.init);
const DSN = "https://chavepublica@o1.ingest.sentry.io/2";

const ORIGINAL_ENV = {
  SENTRY_DSN: process.env.SENTRY_DSN,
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
  setEnv("API_URL", "http://api.interna:8000");
  init.mockClear();
});

afterEach(() => {
  exit.mockRestore();
  error.mockRestore();
  for (const [name, value] of Object.entries(ORIGINAL_ENV)) setEnv(name, value);
});

describe("register", () => {
  test("no runtime node em produção sem API_URL encerra o processo com código 1 e loga a mensagem uma vez", async () => {
    setEnv("NEXT_RUNTIME", "nodejs");
    setEnv("API_URL", undefined);

    await register();

    expect(exit).toHaveBeenCalledWith(1);
    expect(error).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalledWith("API_URL não definida: o front não sobe em produção sem o endereço da API");
  });

  test("no runtime node em produção com API_URL definida segue o boot", async () => {
    setEnv("NEXT_RUNTIME", "nodejs");
    setEnv("API_URL", "http://api.interna:8000");

    await register();

    expect(exit).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
  });

  test("no runtime edge não confere API_URL nem encerra o processo", async () => {
    setEnv("NEXT_RUNTIME", "edge");
    setEnv("API_URL", undefined);

    await expect(register()).resolves.toBeUndefined();
    expect(exit).not.toHaveBeenCalled();
  });

  test("fora dos runtimes node e edge não confere API_URL nem inicializa o Sentry", async () => {
    setEnv("NEXT_RUNTIME", undefined);
    setEnv("API_URL", undefined);
    setEnv("SENTRY_DSN", DSN);

    await register();

    expect(exit).not.toHaveBeenCalled();
    expect(init).not.toHaveBeenCalled();
  });
});

describe("Sentry no servidor", () => {
  test.each(["nodejs", "edge"])("no runtime %s com SENTRY_DSN vazio o Sentry não inicializa e o boot segue", async (runtime) => {
    setEnv("NEXT_RUNTIME", runtime);
    setEnv("SENTRY_DSN", "");

    await register();

    expect(init).not.toHaveBeenCalled();
    expect(exit).not.toHaveBeenCalled();
  });

  test.each(["nodejs", "edge"])(
    "no runtime %s com SENTRY_DSN o Sentry inicializa com o DSN, sem dado pessoal e com o filtro em eventos e breadcrumbs",
    async (runtime) => {
      setEnv("NEXT_RUNTIME", runtime);
      setEnv("SENTRY_DSN", DSN);

      await register();

      expect(init).toHaveBeenCalledTimes(1);
      const options = init.mock.calls[0][0]!;
      expect(options.dsn).toBe(DSN);
      expect(options.dataCollection).toMatchObject({
        userInfo: false,
        cookies: false,
        httpHeaders: false,
        urlQueryParams: false,
      });
      const event = options.beforeSend!(
        {
          type: undefined,
          user: { email: "ana@clinica.test" },
          request: { method: "GET", url: "http://app.test/patients/77?search=Maria", cookies: { s: "segredo" } },
        } as ErrorEvent,
        {} as EventHint,
      ) as ErrorEvent;
      expect(event.user).toBeUndefined();
      expect(event.request).toEqual({ method: "GET", url: "http://app.test/patients/:id" });
      const breadcrumb = options.beforeBreadcrumb!({
        category: "http",
        data: { url: "http://api.interna:8000/api/v1/patients/77?search=Maria" },
      } as Breadcrumb);
      expect(breadcrumb?.data).toEqual({ url: "http://api.interna:8000/api/v1/patients/:id" });
    },
  );

  test("erro não tratado de requisição do servidor é entregue ao Sentry com a requisição e o contexto", async () => {
    const error = new Error("falhou no Server Component");
    const request = { path: "/patients/77", method: "GET", headers: {} };
    const context = { routerKind: "App Router", routePath: "/patients/[id]", routeType: "render" } as const;

    await onRequestError(error, request, context);

    expect(Sentry.captureRequestError).toHaveBeenCalledWith(error, request, context);
  });
});
