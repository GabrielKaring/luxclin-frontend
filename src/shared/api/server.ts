import "server-only";
import { apiUrl } from "@/shared/lib/api-url";
import { getSession } from "@/shared/lib/get-session";

export async function serverApi(path: string, init?: RequestInit): Promise<Response> {
  const session = await getSession();
  const headers = new Headers(init?.headers);
  if (session.accessToken) {
    headers.set("Authorization", `Bearer ${session.accessToken}`);
  }
  return fetch(`${apiUrl()}/${path.replace(/^\/+/, "")}`, {
    ...init,
    headers,
    cache: "no-store",
  });
}
