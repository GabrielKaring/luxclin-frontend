import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_NAMES } from "@/shared/lib/session";
import { clearAuthCookies, refreshAuthTokens, setAuthCookies } from "@/shared/lib/auth-tokens";

export async function POST(request: NextRequest) {
  const store = await cookies();
  const refreshToken = store.get(COOKIE_NAMES.REFRESH_TOKEN)?.value;

  if (!refreshToken) {
    const res = NextResponse.json({ error: "Sem refresh token." }, { status: 401 });
    clearAuthCookies(res, refreshToken);
    return res;
  }

  const result = await refreshAuthTokens(refreshToken, request.headers);

  if (result.status === "rejected") {
    const res = NextResponse.json({ error: "Sessão expirada." }, { status: 401 });
    clearAuthCookies(res, refreshToken);
    return res;
  }

  if (result.status === "unavailable") {
    return NextResponse.json({ error: "Serviço indisponível." }, { status: 503 });
  }

  if (result.status === "invalid") {
    return NextResponse.json({ error: "Resposta de autenticação inválida." }, { status: 502 });
  }

  const res = NextResponse.json({ ok: true });
  setAuthCookies(res, result.tokens);
  return res;
}
