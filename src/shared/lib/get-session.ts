import "server-only";
import { cookies } from "next/headers";
import { COOKIE_NAMES } from "./session";

export interface SessionData {
  accessToken: string | undefined;
  refreshToken: string | undefined;
}

export async function getSession(): Promise<SessionData> {
  const store = await cookies();
  return {
    accessToken: store.get(COOKIE_NAMES.ACCESS_TOKEN)?.value,
    refreshToken: store.get(COOKIE_NAMES.REFRESH_TOKEN)?.value,
  };
}
