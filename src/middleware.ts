import type { NextRequest } from "next/server";
import { proxy } from "@/shared/lib/proxy";

export function middleware(request: NextRequest) {
  return proxy(request);

}

export const config = {
  matcher: ["/((?!api|monitoring|_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
