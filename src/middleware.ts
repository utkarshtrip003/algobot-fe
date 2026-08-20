import { NextResponse, type NextRequest } from "next/server";

// Routes reachable without a session. Everything else requires auth.
const PUBLIC_PATHS = ["/", "/login"];

/**
 * The route guard.
 *
 * Identity is innovest's: a DRF token in a cookie. The middleware only checks that one is
 * present — verifying it means a database round trip on every navigation, and the API rejects
 * an invalid token on the first call anyway (the client then redirects here). A stolen-cookie
 * check at this layer would buy nothing the API does not already enforce.
 */
export function middleware(req: NextRequest) {
  const token = req.cookies.get("algobot_token")?.value;
  const path = req.nextUrl.pathname;
  const isPublic = PUBLIC_PATHS.includes(path);

  if (!token && !isPublic) {
    return NextResponse.redirect(new URL("/login", req.url));
  }
  // Signed in? The landing and login pages have nothing to offer — go to the app.
  if (token && (path === "/login" || path === "/")) {
    return NextResponse.redirect(new URL("/dashboard", req.url));
  }
  return NextResponse.next({ request: req });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
