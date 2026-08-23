"use client";
import { useEffect, useState } from "react";
import { getToken, getUserId } from "@/lib/auth";

const INNOVEST = process.env.NEXT_PUBLIC_INNOVEST_API_BASE_URL?.trim().replace(/\/$/, "")
  || "https://api.chatbay.in";

export interface SessionUser {
  id: string;
  email?: string;
  phone_number?: string;
  full_name?: string;
  user_name?: string;
}

/**
 * Who is signed in, for display only — the cookie is what actually gates access (middleware).
 *
 * Falls back to the id in the cookie when the profile call fails: the header showing an
 * avatar with no name is a much smaller problem than the app deciding you are signed out.
 */
export function useSession(): SessionUser | null {
  const [user, setUser] = useState<SessionUser | null>(null);

  useEffect(() => {
    const token = getToken();
    const id = getUserId();
    if (!token || !id) { setUser(null); return; }

    setUser({ id });
    let alive = true;
    fetch(`${INNOVEST}/api/user/me/`, { headers: { Authorization: `Token ${token}` } })
      .then(r => (r.ok ? r.json() : null))
      .then(profile => { if (alive && profile) setUser({ id, ...profile }); })
      .catch(() => { /* keep the id-only session */ });
    return () => { alive = false; };
  }, []);

  return user;
}
