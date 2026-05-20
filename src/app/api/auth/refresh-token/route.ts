import { getIronSession } from "iron-session";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { type SessionData, sessionOptions } from "@/shared/lib/session";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export async function POST() {
  const session = await getIronSession<SessionData>(await cookies(), sessionOptions);

  if (!session.refreshToken) {
    return NextResponse.json({ error: "Sem refresh token." }, { status: 401 });
  }

  const response = await fetch(`${API_URL}/api/v1/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh_token: session.refreshToken }),
  });

  if (!response.ok) {
    session.destroy();
    return NextResponse.json({ error: "Sessão expirada." }, { status: 401 });
  }

  const json = await response.json();
  const { access_token } = json?.data ?? json;

  if (!access_token) {
    session.destroy();
    return NextResponse.json({ error: "Resposta de autenticação inválida." }, { status: 502 });
  }

  session.accessToken = access_token;
  await session.save();

  return NextResponse.json({ ok: true });
}
