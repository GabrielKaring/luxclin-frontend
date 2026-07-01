const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

let isRefreshing = false;
let refreshQueue: Array<(token: string) => void> = [];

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
 * Renova a sessão (refresh token). Exposto para fluxos que não passam pelo
 * `api()` — ex.: upload via XMLHttpRequest, que precisa de barra de progresso.
 */
export async function refreshSession(): Promise<void> {
  await refreshToken();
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
    if (isRefreshing) {
      // Aguarda o refresh em andamento
      return new Promise((resolve) => {
        refreshQueue.push(async () => {
          resolve(await api(input, init, false));
        });
      });
    }

    isRefreshing = true;

    try {
      await refreshToken();
      const queued = refreshQueue;
      refreshQueue = [];
      isRefreshing = false;
      queued.forEach((cb) => cb(""));
      return api(input, init, false);
    } catch {
      isRefreshing = false;
      refreshQueue = [];
      if (typeof window !== "undefined") {
        window.location.href = "/login";
      }
      throw new Error("Sessão expirada.");
    }
  }

  return response;
}
