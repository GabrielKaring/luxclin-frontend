const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

let refreshPromise: Promise<string> | null = null;

async function refreshToken(): Promise<string> {
  const response = await fetch(`${APP_URL}/api/auth/refresh-token`, {
    method: "POST",
    credentials: "include",
  });

  if (!response.ok) {
    throw new Error("Sessão expirada. Faça login novamente.");
  }

  const data = await response.json();
  return data.access_token as string;
}

/**
 * Single-flight: chamadas concorrentes compartilham o mesmo refresh em
 * andamento. Com rotação de refresh token no backend, dois refreshes
 * simultâneos invalidariam a sessão.
 */
function refreshTokenOnce(): Promise<string> {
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
  } catch {
    if (typeof window !== "undefined") {
      window.location.href = "/login";
    }
    throw new Error("Sessão expirada.");
  }
}

/**
 * Renova a sessão (refresh token). Exposto para fluxos que não passam pelo
 * `api()` — ex.: upload via XMLHttpRequest, que precisa de barra de progresso.
 * Compartilha o single-flight e o redirect de sessão expirada do `api()`.
 */
export async function refreshSession(): Promise<void> {
  await refreshOrRedirect();
}

/**
 * Cliente HTTP com refresh token automático e transparente.
 * Use este cliente para todas as chamadas a rotas protegidas da API.
 *
 * @example
 * const data = await api("/api/proxy/api/v1/appointments").then(r => r.json());
 */
export async function api(
  input: string,
  init?: RequestInit,
  retry = true
): Promise<Response> {
  const response = await fetch(input, {
    ...init,
    credentials: "include",
  });

  if (response.status === 401 && retry) {
    await refreshOrRedirect();
    return api(input, init, false);
  }

  return response;
}
