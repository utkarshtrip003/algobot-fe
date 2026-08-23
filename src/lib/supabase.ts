import { createBrowserClient } from "@supabase/ssr";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL as string;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string;

if (!url || !key) {
  console.warn("Supabase env vars not set. Auth will not work.");
}

// Browser client: persists the session in cookies so the server (middleware,
// server components, route handlers) can read it too.
export const supabase = createBrowserClient(url || "", key || "");
