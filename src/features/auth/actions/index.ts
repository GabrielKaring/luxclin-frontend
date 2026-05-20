"use server";

import { getIronSession } from "iron-session";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { type SessionData, sessionOptions } from "@/shared/lib/session";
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

  const session = await getIronSession<SessionData>(await cookies(), sessionOptions);
  session.accessToken = access_token;
  session.refreshToken = refresh_token;
  await session.save();

  redirect("/dashboard");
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
  const session = await getIronSession<SessionData>(await cookies(), sessionOptions);

  if (session.accessToken) {
    await fetch(`${API_URL}/api/v1/auth/logout`, {
      method: "POST",
      headers: { Authorization: `Bearer ${session.accessToken}` },
    }).catch(() => {});
  }

  session.destroy();

  redirect("/login");
}
