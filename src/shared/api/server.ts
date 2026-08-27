import "server-only";
import { getSession } from "@/shared/lib/get-session";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

/**
 * HTTP client para Server Components — injeta o token da sessão diretamente,
 * sem passar pelo proxy BFF (que é destinado a chamadas client-side).
 */
export async function serverApi(path: string, init?: RequestInit): Promise<Response> {
  const session = await getSession();
  const headers = new Headers(init?.headers);
  if (session.accessToken) {
    headers.set("Authorization", `Bearer ${session.accessToken}`);
  }
  return fetch(`${API_URL}/${path.replace(/^\/+/, "")}`, {
    ...init,
    headers,
    cache: "no-store",
  });
}
