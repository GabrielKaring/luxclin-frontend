import * as Sentry from "@sentry/nextjs";
import type { HttpLoadError } from "@/shared/lib/http-error";

jest.mock("@sentry/nextjs", () => ({
  init: jest.fn(),
  captureRouterTransitionStart: jest.fn(),
}));

const init = jest.mocked(Sentry.init);
const DSN = "https://chavepublica@o1.ingest.sentry.io/2";
const ORIGINAL_DSN = process.env.NEXT_PUBLIC_SENTRY_DSN;

function setDsn(value: string | undefined): void {
  if (value === undefined) delete process.env.NEXT_PUBLIC_SENTRY_DSN;
  else process.env.NEXT_PUBLIC_SENTRY_DSN = value;
}

async function loadClientInstrumentation(): Promise<typeof HttpLoadError> {
  let isolatedHttpLoadError: typeof HttpLoadError | undefined;
  await jest.isolateModulesAsync(async () => {
    await import("./instrumentation-client");
    isolatedHttpLoadError = (await import("@/shared/lib/http-error")).HttpLoadError;
  });
  return isolatedHttpLoadError!;
}

beforeEach(() => {
  init.mockClear();
});

afterEach(() => {
  setDsn(ORIGINAL_DSN);
});

describe("Sentry no navegador", () => {
  test.each([
    ["ausente", undefined],
    ["só com espaços", "   "],
  ])("com NEXT_PUBLIC_SENTRY_DSN %s o Sentry não inicializa", async (_label, value) => {
    setDsn(value);

    await loadClientInstrumentation();

    expect(init).not.toHaveBeenCalled();
  });

  test("com NEXT_PUBLIC_SENTRY_DSN inicializa sem dado pessoal, descartando erro de negócio e sem mandar cookie ao túnel", async () => {
    setDsn(DSN);

    const IsolatedHttpLoadError = await loadClientInstrumentation();

    expect(init).toHaveBeenCalledTimes(1);
    const options = init.mock.calls[0][0]!;
    expect(options.dsn).toBe(DSN);
    expect(options.dataCollection).toMatchObject({
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      urlQueryParams: false,
    });
    expect(options.transportOptions).toEqual({ fetchOptions: { credentials: "omit" } });
    expect(
      options.beforeSend!({ type: undefined }, { originalException: new IsolatedHttpLoadError(404, "não encontrado") }),
    ).toBeNull();
  });
});
