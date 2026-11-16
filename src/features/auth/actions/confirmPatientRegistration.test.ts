/** @jest-environment node */

export {};

const sessionCookies = { set: jest.fn(), delete: jest.fn(), get: jest.fn() };

jest.mock("next/headers", () => ({
  cookies: async () => sessionCookies,
  headers: async () => new Headers({ "x-forwarded-for": "203.0.113.7" }),
}));

const ORIGINAL_API_URL = process.env.API_URL;
const CONFIRM_URL = "http://api.test/api/v1/portal/register/confirm";
const TOKEN = "a".repeat(64);
const INPUT = { token: TOKEN, password: "Senha@Forte1", confirmPassword: "Senha@Forte1" };
const REFUSAL =
  "Não foi possível concluir o cadastro com este link. Faça o cadastro de novo ou procure a clínica.";

const SESSION = {
  data: {
    user: { id: 1, name: "Bia" },
    token_type: "Bearer",
    expires_in: 3600,
    access_token: "access-novo",
    refresh_token: "refresh-novo",
    refresh_token_expires_in: 604800,
  },
};

type Reply = () => Response;

interface ConfirmCall {
  url: string;
  method: string;
  body: unknown;
}

function json(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function serveConfirm(reply: Reply) {
  const calls: ConfirmCall[] = [];
  globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = (init?.method ?? "GET").toUpperCase();
    calls.push({ url, method, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    if (method !== "POST" || url !== CONFIRM_URL) return json(404, { code: "NOT_FOUND" });
    return reply();
  }) as typeof fetch;
  return calls;
}

async function confirm() {
  const { confirmPatientRegistrationAction } = await import(".");
  return confirmPatientRegistrationAction(INPUT);
}

beforeEach(() => {
  process.env.API_URL = "http://api.test";
  jest.resetModules();
  sessionCookies.set.mockReset();
  sessionCookies.delete.mockReset();
});

afterAll(() => {
  if (ORIGINAL_API_URL === undefined) delete process.env.API_URL;
  else process.env.API_URL = ORIGINAL_API_URL;
});

describe("confirmação do cadastro do paciente", () => {
  it("troca o token e a senha pela sessão do 201 e grava os cookies de acesso e de renovação", async () => {
    const calls = serveConfirm(() => json(201, SESSION));

    await expect(confirm()).resolves.toEqual({ status: "ok" });

    expect(calls).toEqual([
      {
        url: CONFIRM_URL,
        method: "POST",
        body: { token: TOKEN, password: "Senha@Forte1", password_confirmation: "Senha@Forte1" },
      },
    ]);
    expect(sessionCookies.set).toHaveBeenCalledWith("access_token", "access-novo", expect.objectContaining({ httpOnly: true }));
    expect(sessionCookies.set).toHaveBeenCalledWith("refresh_token", "refresh-novo", expect.objectContaining({ httpOnly: true }));
    expect(sessionCookies.delete).toHaveBeenCalledWith("session_retry");
  });

  it("no 202 da ficha que aguarda a clínica, devolve a espera pela aprovação sem gravar sessão", async () => {
    serveConfirm(() =>
      json(202, {
        data: {
          status: "pending_approval",
          message:
            "Recebemos seu cadastro. A clínica vai conferir seus dados e liberar o acesso ao portal; avisaremos por e-mail.",
        },
      }),
    );

    await expect(confirm()).resolves.toEqual({ status: "pending-approval" });

    expect(sessionCookies.set).not.toHaveBeenCalled();
    expect(sessionCookies.delete).not.toHaveBeenCalled();
  });

  it.each<[string, Reply, unknown]>([
    [
      "a recusa genérica do link",
      () =>
        json(422, {
          error: true,
          code: "VALIDATION_ERROR",
          message: "Os dados fornecidos são inválidos.",
          details: { token: [REFUSAL] },
        }),
      { status: "link-refused", message: REFUSAL },
    ],
    [
      "a senha recusada pela política",
      () =>
        json(422, {
          code: "VALIDATION_ERROR",
          details: { password: ["A senha deve conter ao menos um símbolo."] },
        }),
      { status: "invalid-fields", fields: { password: "A senha deve conter ao menos um símbolo." } },
    ],
    [
      "o limite de tentativas",
      () => json(429, { code: "TOO_MANY_REQUESTS" }, { "Retry-After": "75" }),
      { status: "throttled", retryAfter: 75 },
    ],
    ["o erro do servidor", () => json(503, { code: "SERVICE_UNAVAILABLE" }), { status: "unavailable" }],
    [
      "a falha de rede",
      () => {
        throw new TypeError("fetch failed");
      },
      { status: "unavailable" },
    ],
  ])("devolve %s sem gravar sessão", async (_case, reply, expected) => {
    serveConfirm(reply);

    await expect(confirm()).resolves.toEqual(expected);

    expect(sessionCookies.set).not.toHaveBeenCalled();
  });
});
