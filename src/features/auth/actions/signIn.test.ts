/** @jest-environment node */

import { getURLFromRedirectError } from "next/dist/client/components/redirect";
import { isRedirectError } from "next/dist/client/components/redirect-error";

jest.mock("next/headers", () => ({
  cookies: async () => ({ set: jest.fn(), delete: jest.fn(), get: jest.fn() }),
  headers: async () => new Headers({ "x-forwarded-for": "203.0.113.7" }),
}));

const ORIGINAL_API_URL = process.env.NEXT_PUBLIC_API_URL;
const LOGIN_URL = "http://api.test/api/v1/auth/login";
const ME_URL = "http://api.test/api/v1/me";
const ACCESS_TOKEN = "access-do-login";

const LOGIN = {
  data: {
    token_type: "Bearer",
    expires_in: 3600,
    access_token: ACCESS_TOKEN,
    refresh_token: "refresh-do-login",
    refresh_token_expires_in: 604800,
  },
};

const TRIAL_EXPIRED_ACCESS = {
  status: "trial_expired",
  trial_ends_at: "2026-10-12T14:17:57.000000Z",
  deletion_at: "2027-01-10T14:17:57.000000Z",
  current_period_end: null,
  grace_ends_at: null,
  blocked_at: null,
};

const PAST_DUE_ACCESS = {
  status: "past_due",
  trial_ends_at: null,
  deletion_at: null,
  current_period_end: "2026-10-11T14:17:57.000000Z",
  grace_ends_at: "2026-10-18T14:17:57.000000Z",
  blocked_at: "2026-11-17T14:17:57.000000Z",
};

function meOf(roles: string[], clinic: Record<string, unknown>) {
  return { status: 200, body: { data: { name: "Mauro", roles, clinic } } };
}

const OWNER_TRIAL_EXPIRED = meOf(["owner"], {
  access: TRIAL_EXPIRED_ACCESS,
  billing: { can_manage: true, contact_name: "Mauro Adriano Aragão" },
});
const RECEPTION_TRIAL_EXPIRED = meOf(["receptionist"], {
  access: TRIAL_EXPIRED_ACCESS,
  billing: { can_manage: false, contact_name: "Mauro Adriano Aragão" },
});
const OWNER_PAST_DUE = meOf(["owner"], {
  access: PAST_DUE_ACCESS,
  billing: { can_manage: true, contact_name: "José de Aguiar Dias" },
});
const CLIENT_TRIAL_EXPIRED = meOf(["client"], {
  access: {
    status: "trial_expired",
    trial_ends_at: "2026-10-12T14:17:57.000000Z",
    deletion_at: "2027-01-10T14:17:57.000000Z",
  },
});

type MeReply = { status: number; body: unknown } | "network-down";

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function serveLoginThenMe(me: MeReply) {
  globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = (init?.method ?? "GET").toUpperCase();
    if (method === "POST" && url === LOGIN_URL) return json(200, LOGIN);
    if (method !== "GET" || url !== ME_URL) return json(404, { code: "NOT_FOUND" });
    if (new Headers(init?.headers).get("Authorization") !== `Bearer ${ACCESS_TOKEN}`) {
      return json(401, { code: "UNAUTHENTICATED" });
    }
    if (me === "network-down") throw new TypeError("fetch failed");
    return json(me.status, me.body);
  }) as typeof fetch;
}

async function destinationAfterLogin(): Promise<string> {
  const { signInAction } = await import(".");
  try {
    await signInAction({ email: "mauro@clinica.com", password: "Senha@Forte1" });
  } catch (error) {
    if (isRedirectError(error)) return getURLFromRedirectError(error);
    throw error;
  }
  throw new Error("o login terminou sem redirecionar");
}

beforeEach(() => {
  process.env.NEXT_PUBLIC_API_URL = "http://api.test";
  jest.resetModules();
});

afterAll(() => {
  if (ORIGINAL_API_URL === undefined) delete process.env.NEXT_PUBLIC_API_URL;
  else process.env.NEXT_PUBLIC_API_URL = ORIGINAL_API_URL;
});

describe("destino depois do login", () => {
  it.each([
    { who: "o owner com o teste vencido", me: OWNER_TRIAL_EXPIRED, destination: "/billing/plans" },
    { who: "a recepção com o teste vencido", me: RECEPTION_TRIAL_EXPIRED, destination: "/dashboard" },
    { who: "o owner com o pagamento pendente", me: OWNER_PAST_DUE, destination: "/dashboard" },
    { who: "o paciente da clínica com o teste vencido", me: CLIENT_TRIAL_EXPIRED, destination: "/portal" },
    { who: "quem tem o /me recusado pelo servidor", me: { status: 500, body: { code: "SERVER_ERROR" } }, destination: "/dashboard" },
    { who: "quem perde a conexão ao ler o /me", me: "network-down" as const, destination: "/dashboard" },
  ])("leva $who para $destination", async ({ me, destination }) => {
    serveLoginThenMe(me);

    expect(await destinationAfterLogin()).toBe(destination);
  });
});
