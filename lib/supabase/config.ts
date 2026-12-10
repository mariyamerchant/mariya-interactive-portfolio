export const sessionCookieOptions = {
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
} as const;

export function getSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) throw new Error("Missing Supabase URL or publishable key.");

  return { url, key };
}
