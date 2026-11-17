"use server";

import { cookies, headers as requestHeaders } from "next/headers";
import { redirect } from "next/navigation";
import { parseFieldErrors, type ApiErrorBody } from "@/shared/api";
import { apiUrl } from "@/shared/lib/api-url";
import { forgetIssuedTokens } from "@/shared/lib/auth-tokens";
import { trustedClientIp } from "@/shared/lib/client-ip";
import { COOKIE_NAMES, cookieOptions } from "@/shared/lib/session";
import { ACCEPTED, TOO_MANY_REQUESTS, UNPROCESSABLE_ENTITY } from "@/shared/lib/http-status";
import { parseRetryAfterSeconds, retryAfterOrDefault } from "@/shared/lib/throttle";
import type { LoginSchema, NewPasswordSchema } from "../schemas";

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

export async function signInAction(data: LoginSchema): Promise<ActionResult> {
  const clientIp = trustedClientIp(await requestHeaders());

  let response: Response;

  try {
    response = await fetch(`${apiUrl()}/api/v1/auth/login`, {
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
      retryAfter: parseRetryAfterSeconds(response),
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

  redirect(await loginDestination(access_token));
}

async function loginDestination(accessToken: string): Promise<string> {
  try {
    const response = await fetch(`${apiUrl()}/api/v1/me`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
      cache: "no-store",
    });
    if (!response.ok) return "/dashboard";
    const json = await response.json();
    const roles: string[] = json?.data?.roles ?? json?.roles ?? [];
    if (roles.includes("client")) return "/portal";
    const clinic = json?.data?.clinic;
    const trialEnded = clinic?.access?.status === "trial_expired";
    return trialEnded && clinic?.billing?.can_manage === true ? "/billing/plans" : "/dashboard";
  } catch {
    return "/dashboard";
  }
}

export type ConfirmPatientRegistrationResult =
  | { status: "ok" }
  | { status: "pending-approval" }
  | { status: "link-refused"; message: string }
  | { status: "invalid-fields"; fields: Record<string, string> }
  | { status: "throttled"; retryAfter: number }
  | { status: "unavailable" };

interface ConfirmPatientRegistrationInput extends NewPasswordSchema {
  token: string;
}

export async function confirmPatientRegistrationAction({
  token,
  password,
  confirmPassword,
}: ConfirmPatientRegistrationInput): Promise<ConfirmPatientRegistrationResult> {
  const clientIp = trustedClientIp(await requestHeaders());

  let response: Response;

  try {
    response = await fetch(`${apiUrl()}/api/v1/portal/register/confirm`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(clientIp ? { "X-Forwarded-For": clientIp } : {}),
      },
      body: JSON.stringify({ token, password, password_confirmation: confirmPassword }),
      cache: "no-store",
    });
  } catch {
    return { status: "unavailable" };
  }

  if (response.status === TOO_MANY_REQUESTS) {
    return { status: "throttled", retryAfter: retryAfterOrDefault(response) };
  }

  if (response.status === UNPROCESSABLE_ENTITY) {
    const body = (await response.json().catch(() => null)) as ApiErrorBody | null;

    if (body?.code !== "VALIDATION_ERROR") return { status: "unavailable" };

    const fields = parseFieldErrors(body);

    if (fields.token) return { status: "link-refused", message: fields.token };

    return { status: "invalid-fields", fields };
  }

  if (!response.ok) return { status: "unavailable" };

  const json = await response.json().catch(() => null);

  if (response.status === ACCEPTED) {
    return json?.data?.status === "pending_approval"
      ? { status: "pending-approval" }
      : { status: "unavailable" };
  }

  const { access_token, refresh_token } = json?.data ?? {};

  if (!access_token || !refresh_token) return { status: "unavailable" };

  const store = await cookies();
  store.set(COOKIE_NAMES.ACCESS_TOKEN, access_token, cookieOptions);
  store.set(COOKIE_NAMES.REFRESH_TOKEN, refresh_token, cookieOptions);
  store.delete(COOKIE_NAMES.SESSION_RETRY);

  return { status: "ok" };
}

export async function signOutAction(): Promise<void> {
  const store = await cookies();
  const accessToken = store.get(COOKIE_NAMES.ACCESS_TOKEN)?.value;

  forgetIssuedTokens(store.get(COOKIE_NAMES.REFRESH_TOKEN)?.value);

  if (accessToken) {
    await fetch(`${apiUrl()}/api/v1/auth/logout`, {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}` },
    }).catch(() => {});
  }

  store.delete(COOKIE_NAMES.ACCESS_TOKEN);
  store.delete(COOKIE_NAMES.REFRESH_TOKEN);
  store.delete(COOKIE_NAMES.SESSION_RETRY);

  redirect("/login");
}
