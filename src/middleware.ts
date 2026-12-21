import { NextResponse, type NextRequest } from "next/server";

/** Passes the pathname to server layouts so the shell can check page access. */
export function middleware(req: NextRequest) {
  const headers = new Headers(req.headers);
  headers.set("x-pathname", req.nextUrl.pathname);
  return NextResponse.next({ request: { headers } });
}

export const config = { matcher: ["/((?!_next|api|brand|icon.png|favicon.ico).*)"] };
