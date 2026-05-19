"use server";

import { redirect } from "next/navigation";
import type { LoginSchema, RegisterSchema } from "../schemas";

interface ActionResult {
  success: boolean;
  message?: string;
}

export async function signInAction(data: LoginSchema): Promise<ActionResult> {
  const response = await fetch(
    `${process.env.NEXT_PUBLIC_APP_URL}/api/proxy/api/v1/auth/login`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    }
  );

  if (!response.ok) {
    return { success: false, message: "E-mail ou senha incorretos." };
  }

  redirect("/dashboard");
}

export async function signUpAction(
  data: Omit<RegisterSchema, "confirmPassword">
): Promise<ActionResult> {
  const response = await fetch(
    `${process.env.NEXT_PUBLIC_APP_URL}/api/proxy/api/v1/auth/register`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    }
  );

  if (!response.ok) {
    return { success: false, message: "Não foi possível criar sua conta." };
  }

  redirect("/login");
}

export async function signOutAction(): Promise<void> {
  await fetch(`${process.env.NEXT_PUBLIC_APP_URL}/api/proxy/api/v1/auth/logout`, {
    method: "POST",
  });

  redirect("/login");
}
