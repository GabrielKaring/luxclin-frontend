import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { COOKIE_NAMES, cookieOptions } from "@/shared/lib/session";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export async function POST() {
  const store = await cookies();
  const refreshToken = store.get(COOKIE_NAMES.REFRESH_TOKEN)?.value;

  if (!refreshToken) {
    return NextResponse.json({ error: "Sem refresh token." }, { status: 401 });
  }

  const response = await fetch(`${API_URL}/api/v1/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh_token: refreshToken }),
  });

  if (!response.ok) {
    const res = NextResponse.json({ error: "Sessão expirada." }, { status: 401 });
    res.cookies.delete(COOKIE_NAMES.ACCESS_TOKEN);
    res.cookies.delete(COOKIE_NAMES.REFRESH_TOKEN);
    return res;
  }

  const json = await response.json();
  const { access_token, refresh_token } = json?.data ?? json;

  if (!access_token || !refresh_token) {
    return NextResponse.json({ error: "Resposta de autenticação inválida." }, { status: 502 });
  }

  const res = NextResponse.json({ ok: true, data: { access_token, refresh_token } });
  res.cookies.set(COOKIE_NAMES.ACCESS_TOKEN, access_token, cookieOptions);
  res.cookies.set(COOKIE_NAMES.REFRESH_TOKEN, refresh_token, cookieOptions);
  return res;
}
