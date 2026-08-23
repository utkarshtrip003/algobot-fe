import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

// Routes reachable without a session. Everything else requires auth.
const PUBLIC_PATHS = ["/", "/login", "/auth/callback"];

export async function middleware(req: NextRequest) {
  // Supabase falls back to the Site URL when redirectTo isn't in the Redirect URLs allow-list,
  // so Google drops the OAuth code on "/" instead of /auth/callback. Verified live: after a
  // real sign-in the browser sat on "/?code=…" and only a refresh reached the dashboard.
  // Route the code to the handler that knows how to exchange it, wherever it lands.
  const code = req.nextUrl.searchParams.get("code");
  if (code && req.nextUrl.pathname !== "/auth/callback") {
    const url = new URL("/auth/callback", req.url);
    url.searchParams.set("code", code);
    return NextResponse.redirect(url);
  }

  let res = NextResponse.next({ request: req });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => req.cookies.getAll(),
        setAll: (list) => {
          list.forEach(({ name, value }) => req.cookies.set(name, value));
          res = NextResponse.next({ request: req });
          list.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
        },
      },
    },
  );

  // Refreshes the session cookie if expired and tells us who's signed in.
  const { data: { user } } = await supabase.auth.getUser();

  const path = req.nextUrl.pathname;
  const isPublic = PUBLIC_PATHS.includes(path);

  if (!user && !isPublic) {
    return NextResponse.redirect(new URL("/login", req.url));
  }
  // Signed in? The landing and login pages have nothing to offer — go to the app.
  if (user && (path === "/login" || path === "/")) {
    return NextResponse.redirect(new URL("/dashboard", req.url));
  }

  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
