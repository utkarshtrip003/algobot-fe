import { NextResponse } from "next/server";
import { createSupabaseServer } from "@/lib/supabase-server";

// OAuth (Google) redirects here with a code; exchange it for a cookie session.
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/dashboard";

  if (code) {
    const supabase = createSupabaseServer();
    await supabase.auth.exchangeCodeForSession(code);
  }

  return NextResponse.redirect(`${origin}${next}`);
}
