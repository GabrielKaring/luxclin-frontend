import { cache } from "react";
import { serverApi } from "@/shared/api/server";

export interface CurrentUser {
  name: string;
  roles: string[];
}

export type CurrentUserResult =
  | { status: "ok"; user: CurrentUser }
  | { status: "unidentified" }
  | { status: "unavailable" };

export const getCurrentUserResult = cache(async (): Promise<CurrentUserResult> => {
  try {
    const res = await serverApi("api/v1/me");
    if (res.status === 401 || res.status === 403) return { status: "unidentified" };
    if (!res.ok) return { status: "unavailable" };

    const { data } = (await res.json()) as { data?: { name?: string; roles?: string[] } };
    return { status: "ok", user: { name: data?.name ?? "", roles: data?.roles ?? [] } };
  } catch {
    return { status: "unavailable" };
  }
});

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const result = await getCurrentUserResult();
  return result.status === "ok" ? result.user : null;
}
