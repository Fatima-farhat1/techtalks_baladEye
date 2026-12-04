import { NextResponse, type NextRequest } from "next/server";

/**
 * Tells the signed-in layouts which page was asked for (a layout can't read the URL), so a
 * visitor sent to /login comes back to it afterwards. Only adds a header: the access check
 * itself is in server/auth/page-guard.ts. Set here for every request, so a client can't
 * supply its own value.
 */
export function proxy(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.set("x-requested-path", request.nextUrl.pathname + request.nextUrl.search);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: ["/dashboard", "/my-reports", "/report/:path*", "/municipality/:path*"],
};
