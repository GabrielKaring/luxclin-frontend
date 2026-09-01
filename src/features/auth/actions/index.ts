"use server";

import { cookies, headers as requestHeaders } from "next/headers";
import { redirect } from "next/navigation";
import type { ApiErrorBody } from "@/shared/api";
import { forgetIssuedTokens } from "@/shared/lib/auth-tokens";
import { trustedClientIp } from "@/shared/lib/client-ip";
import { COOKIE_NAMES, cookieOptions } from "@/shared/lib/session";
import type { LoginSchema } from "../schemas";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

const LOGIN_FAILURE_CODES = [
  "INVALID_CREDENTIALS",
  "TOO_MANY_REQUESTS",
  "ACCOUNT_LOCKED",
] as const;

export type LoginFailureCode =
  | (typeof LOGIN_FAILURE_CODES)[number]
  | "CONNECTION_ERROR"
  | "UNKNOWN";

interface ActionResult {
  success: boolean;
  code?: LoginFailureCode;
  retryAfter?: number;
}

function failureCode(body: ApiErrorBody): LoginFailureCode {
  const code = LOGIN_FAILURE_CODES.find((known) => known === body.code);

  return code ?? "UNKNOWN";
}

function retryAfterSeconds(response: Response): number | undefined {
  const seconds = Number.parseInt(response.headers.get("Retry-After") ?? "", 10);

  return Number.isFinite(seconds) && seconds > 0 ? seconds : undefined;
}

export async function signInAction(data: LoginSchema): Promise<ActionResult> {
  const clientIp = trustedClientIp(await requestHeaders());

  let response: Response;

  try {
    response = await fetch(`${API_URL}/api/v1/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(clientIp ? { "X-Forwarded-For": clientIp } : {}),
      },
      body: JSON.stringify(data),
    });
  } catch {
    return { success: false, code: "CONNECTION_ERROR" };
  }

  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as ApiErrorBody;

    return {
      success: false,
      code: failureCode(body),
      retryAfter: retryAfterSeconds(response),
    };
  }

  const json = await response.json().catch(() => null);
  const { access_token, refresh_token } = json?.data ?? json ?? {};

  if (!access_token || !refresh_token) {
    return { success: false, code: "UNKNOWN" };
  }

  const store = await cookies();
  store.set(COOKIE_NAMES.ACCESS_TOKEN, access_token, cookieOptions);
  store.set(COOKIE_NAMES.REFRESH_TOKEN, refresh_token, cookieOptions);
  store.delete(COOKIE_NAMES.SESSION_RETRY);

  const destination = (await isClientRole(access_token)) ? "/portal" : "/dashboard";
  redirect(destination);
}

async function isClientRole(accessToken: string): Promise<boolean> {
  try {
    const response = await fetch(`${API_URL}/api/v1/me`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
      cache: "no-store",
    });
    if (!response.ok) return false;
    const json = await response.json();
    const roles: string[] = json?.data?.roles ?? json?.roles ?? [];
    return roles.includes("client");
  } catch {
    return false;
  }
}

export async function signOutAction(): Promise<void> {
  const store = await cookies();
  const accessToken = store.get(COOKIE_NAMES.ACCESS_TOKEN)?.value;

  forgetIssuedTokens(store.get(COOKIE_NAMES.REFRESH_TOKEN)?.value);

  if (accessToken) {
    await fetch(`${API_URL}/api/v1/auth/logout`, {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}` },
    }).catch(() => {});
  }

  store.delete(COOKIE_NAMES.ACCESS_TOKEN);
  store.delete(COOKIE_NAMES.REFRESH_TOKEN);
  store.delete(COOKIE_NAMES.SESSION_RETRY);

  redirect("/login");
}
