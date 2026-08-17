"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_NAMES, cookieOptions } from "@/shared/lib/session";
import type { LoginSchema, RegisterSchema } from "../schemas";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

interface ActionResult {
  success: boolean;
  message?: string;
}

export async function signInAction(data: LoginSchema): Promise<ActionResult> {
  const response = await fetch(`${API_URL}/api/v1/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    return { success: false, message: "E-mail ou senha incorretos." };
  }

  const json = await response.json();
  const { access_token, refresh_token } = json?.data ?? json;

  if (!access_token || !refresh_token) {
    return { success: false, message: "Resposta de autenticação inválida." };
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

export async function signUpAction(
  data: Omit<RegisterSchema, "confirmPassword">
): Promise<ActionResult> {
  const response = await fetch(`${API_URL}/api/v1/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    return { success: false, message: "Não foi possível criar sua conta." };
  }

  redirect("/login");
}

export async function signOutAction(): Promise<void> {
  const store = await cookies();
  const accessToken = store.get(COOKIE_NAMES.ACCESS_TOKEN)?.value;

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
