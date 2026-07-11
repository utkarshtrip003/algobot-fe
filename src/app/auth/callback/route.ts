import { NextResponse } from "next/server";
import { createSupabaseServer } from "@/lib/supabase-server";

// OAuth (Google) redirects here with a code; exchange it for a cookie session.
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/dashboard";

  // Behind Vercel's proxy, request.url's origin is the internal host, not the
  // one the browser is on — redirecting there loses the cookie we just set.
  const forwardedHost = request.headers.get("x-forwarded-host");
  const base = forwardedHost ? `https://${forwardedHost}` : origin;

  if (!code) {
    return NextResponse.redirect(`${base}/login?error=missing_code`);
  }

  const supabase = createSupabaseServer();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    return NextResponse.redirect(`${base}/login?error=${encodeURIComponent(error.message)}`);
  }

  return NextResponse.redirect(`${base}${next}`);
}
