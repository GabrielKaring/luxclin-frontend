import { cache } from "react";
import { serverApi } from "@/shared/api/server";

export interface CurrentUser {
  name: string;
  roles: string[];
}


export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  try {
    const res = await serverApi("api/v1/me");
    if (!res.ok) return null;

    const { data } = (await res.json()) as { data?: { name?: string; roles?: string[] } };
    return { name: data?.name ?? "", roles: data?.roles ?? [] };
  } catch {
    return null;
  }
});
