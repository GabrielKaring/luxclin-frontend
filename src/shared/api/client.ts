import { ONBOARDING_ROUTE } from "@/shared/lib/routes";
import type { ApiErrorBody } from "./parseApiError";

let refreshPromise: Promise<void> | null = null;

export class SessionExpiredError extends Error {}

export class NetworkError extends Error {
  constructor(cause?: unknown) {
    super("Não foi possível falar com o servidor. Verifique a conexão.", { cause });
    this.name = "NetworkError";
  }
}

async function request(input: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(input, init);
  } catch (error) {
    if (error instanceof TypeError) throw new NetworkError(error);
    throw error;
  }
}

async function refreshToken(): Promise<void> {
  const response = await request("/api/auth/refresh-token", {
    method: "POST",
    credentials: "include",
  });

  if (response.status === 401) {
    throw new SessionExpiredError("Sessão expirada. Faça login novamente.");
  }

  if (!response.ok) {
    throw new Error("Não foi possível renovar sua sessão. Tente novamente em instantes.");
  }
}

function refreshTokenOnce(): Promise<void> {
  if (!refreshPromise) {
    refreshPromise = refreshToken().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

async function refreshOrRedirect(): Promise<void> {
  try {
    await refreshTokenOnce();
  } catch (error) {
    if (error instanceof SessionExpiredError && typeof window !== "undefined") {
      window.location.href = "/login";
    }
    throw error;
  }
}

export async function refreshSession(): Promise<void> {
  await refreshOrRedirect();
}

async function redirectPendingOnboarding(response: Response): Promise<void> {
  if (typeof window === "undefined") return;

  const body = await response
    .clone()
    .json()
    .catch(() => null);

  if ((body as ApiErrorBody | null)?.code !== "ONBOARDING_INCOMPLETE") return;

  if (window.location.pathname === ONBOARDING_ROUTE) return;

  window.location.href = ONBOARDING_ROUTE;
}

export async function api(
  input: string,
  init?: RequestInit,
  retry = true
): Promise<Response> {
  const response = await request(input, {
    ...init,
    credentials: "include",
  });

  if (response.status === 401 && retry) {
    await refreshOrRedirect();
    return api(input, init, false);
  }

  if (response.status === 403) {
    await redirectPendingOnboarding(response);
  }

  return response;
}
