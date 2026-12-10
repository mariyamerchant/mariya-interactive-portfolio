import "server-only";

import { createSupabaseServerClient } from "./supabase/server";

export type Session = { userId: string; role: "member" | "admin" };

export async function readSession(writeCookies = false): Promise<Session | null> {
  const supabase = await createSupabaseServerClient(writeCookies);
  const { data: { user }, error } = await supabase.auth.getUser();

  if (error || !user) return null;

  const { data: membership, error: membershipError } = await supabase
    .from("admin_memberships")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (membershipError) {
    console.error("[Authorization] Admin membership lookup failed", { code: membershipError.code });
  }

  return {
    userId: user.id,
    role: !membershipError && membership?.user_id === user.id ? "admin" : "member",
  };
}
