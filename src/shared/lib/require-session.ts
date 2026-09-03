import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getCurrentUserResult, type CurrentUserResult } from "@/shared/lib/get-current-user";
import { PATHNAME_HEADER } from "@/shared/lib/routes";

export type SessionResult = Exclude<CurrentUserResult, { status: "unidentified" }>;

async function sessionExpiredUrl(): Promise<string> {
  const requestHeaders = await headers();
  const pathname = requestHeaders.get(PATHNAME_HEADER);

  if (!pathname) return "/api/auth/session-expired";

  return `/api/auth/session-expired?next=${encodeURIComponent(pathname)}`;
}


export async function requireSession(): Promise<SessionResult> {
  const result = await getCurrentUserResult();

  if (result.status === "unidentified") {
    redirect(await sessionExpiredUrl());
  }

  return result;
}
