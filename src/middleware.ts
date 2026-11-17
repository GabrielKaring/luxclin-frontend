import type { NextRequest } from "next/server";
import { proxy } from "@/shared/lib/proxy";

export function middleware(request: NextRequest) {
  return proxy(request);

}

export const config = {
  runtime: "nodejs",
  matcher: [
    "/((?!api|monitoring|_next/static|_next/image|favicon.ico|.*\\.(?:[iI][cC][oO]|[pP][nN][gG]|[jJ][pP][eE]?[gG]|[gG][iI][fF]|[wW][eE][bB][pP]|[aA][vV][iI][fF]|[sS][vV][gG]|[wW][oO][fF][fF]2?|[tT][tT][fF]|[oO][tT][fF]|[tT][xX][tT]|[xX][mM][lL]|[wW][eE][bB][mM][aA][nN][iI][fF][eE][sS][tT]|[mM][aA][pP])$).*)",
  ],
};
