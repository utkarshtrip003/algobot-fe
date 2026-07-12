import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

// OAuth (Google) redirects here with a code; exchange it for a cookie session.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/dashboard";

  // Behind Vercel's proxy, request.url's origin is the internal host, not the one the browser
  // is on — redirecting there loses the cookie we just set. Take the scheme from the request
  // too: hardcoding https sent local sign-ins to https://localhost:3000, which has no TLS and
  // dies with ERR_SSL_PROTOCOL_ERROR.
  const forwardedHost  = request.headers.get("x-forwarded-host");
  const forwardedProto = request.headers.get("x-forwarded-proto") ?? new URL(request.url).protocol.replace(":", "");
  const base = forwardedHost ? `${forwardedProto}://${forwardedHost}` : origin;

  if (!code) {
    return NextResponse.redirect(`${base}/login?error=missing_code`);
  }

  // The redirect is built first so the session cookies land on the response we
  // actually return — cookies() from next/headers wouldn't reach it.
  const res = NextResponse.redirect(`${base}${next}`);

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list) =>
          list.forEach(({ name, value, options }) => res.cookies.set(name, value, options)),
      },
    },
  );

  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    return NextResponse.redirect(`${base}/login?error=${encodeURIComponent(error.message)}`);
  }

  return res;
}
