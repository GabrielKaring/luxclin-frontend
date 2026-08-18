import type { BrowserContext } from "@playwright/test";
import {
  accessTokenFor,
  onboardingAccessToken,
  refreshTokenFor,
  type Fault,
  type Role,
} from "../stub/fixtures";

// Seed de cookies de sessão para E2E. O token codifica o papel (`e2e.<role>`):
// o middleware libera a rota privada pela presença do `access_token`, e o stub
// de backend deriva o papel do Bearer para responder GET /api/v1/me — então a
// UI dependente de papel (inclusive o layout server-side) funciona nos testes.
// Injete ANTES de navegar.

type SeedOptions = {
  role?: Role;
  baseUrl?: string;
  fault?: Fault;
};

export async function seedAuth(
  context: BrowserContext,
  opts: SeedOptions = {},
): Promise<void> {
  const {
    role = "admin",
    fault,
    baseUrl = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000",
  } = opts;
  const { hostname } = new URL(baseUrl);
  const base = { domain: hostname, path: "/", httpOnly: false as const };

  await context.addCookies([
    { name: "access_token", value: accessTokenFor(role, fault), ...base },
    { name: "refresh_token", value: refreshTokenFor(role), ...base },
  ]);
}

export async function switchAuth(
  context: BrowserContext,
  opts: SeedOptions = {},
): Promise<void> {
  await seedAuth(context, opts);
  await context.clearCookies({ name: "session_retry" });
}

/**
 * Sessão de um dono com o cadastro pendente, parado no passo informado.
 *
 * A `tag` isola o avanço deste teste no stub compartilhado — use um valor
 * exclusivo por caso, senão dois testes disputam o mesmo passo.
 */
export async function seedOnboardingAuth(
  context: BrowserContext,
  opts: { step: string; tag: string; baseUrl?: string },
): Promise<void> {
  const {
    step,
    tag,
    baseUrl = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000",
  } = opts;
  const { hostname } = new URL(baseUrl);
  const base = { domain: hostname, path: "/", httpOnly: false as const };

  await context.addCookies([
    { name: "access_token", value: onboardingAccessToken(step, tag), ...base },
    { name: "refresh_token", value: refreshTokenFor("owner"), ...base },
  ]);
}
