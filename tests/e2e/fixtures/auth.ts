import type { BrowserContext } from "@playwright/test";
import {
  accessTokenFor,
  ONBOARDING_CLINIC_DOCUMENT,
  onboardingAccessToken,
  refreshTokenFor,
  type Fault,
  type OnboardingConflict,
  type Role,
} from "../stub/fixtures";

type SeedOptions = {
  role?: Role;
  baseUrl?: string;
  fault?: Fault;
  permissions?: readonly string[];
  session?: string;
};

export async function seedAuth(
  context: BrowserContext,
  opts: SeedOptions = {},
): Promise<void> {
  const {
    role = "admin",
    fault,
    permissions,
    session,
    baseUrl = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000",
  } = opts;
  const { hostname } = new URL(baseUrl);
  const base = { domain: hostname, path: "/", httpOnly: false as const };

  await context.addCookies([
    { name: "access_token", value: accessTokenFor(role, fault, permissions, session), ...base },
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
 * A `tag` isola o avanço deste teste no stub compartilhado — use um valor
 * exclusivo por caso, senão dois testes disputam o mesmo passo. `document` é o
 * CNPJ que o `/me` devolve para a clínica; `null` reproduz o payload sem ele.
 * Com `conflict`, gravar qualquer passo é recusado com o 409 correspondente.
 */
export async function seedOnboardingAuth(
  context: BrowserContext,
  opts: {
    step: string;
    tag: string;
    document?: string | null;
    conflict?: OnboardingConflict;
    baseUrl?: string;
  },
): Promise<void> {
  const {
    step,
    tag,
    document = ONBOARDING_CLINIC_DOCUMENT,
    conflict = null,
    baseUrl = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000",
  } = opts;
  const { hostname } = new URL(baseUrl);
  const base = { domain: hostname, path: "/", httpOnly: false as const };

  await context.addCookies([
    {
      name: "access_token",
      value: onboardingAccessToken(step, tag, document, conflict),
      ...base,
    },
    { name: "refresh_token", value: refreshTokenFor("owner"), ...base },
  ]);
}
