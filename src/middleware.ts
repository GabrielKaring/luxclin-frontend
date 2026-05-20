import { unsealData } from "iron-session";
import { type NextRequest, NextResponse } from "next/server";
import { type SessionData, sessionOptions } from "@/shared/lib/session";

const PUBLIC_PATHS = ["/login", "/register", "/set-password"];
const COOKIE_NAME = sessionOptions.cookieName;

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isPublic = PUBLIC_PATHS.some((p) => pathname.startsWith(p));

  const sealed = request.cookies.get(COOKIE_NAME)?.value;
  let isAuthenticated = false;

  if (sealed) {
    try {
      const data = await unsealData<SessionData>(sealed, {
        password: sessionOptions.password,
      });
      isAuthenticated = !!data.accessToken;
    } catch {
      isAuthenticated = false;
    }
  }

  if (!isAuthenticated && !isPublic) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (isAuthenticated && isPublic) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
