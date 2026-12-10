import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { getSupabaseConfig, sessionCookieOptions } from "./config";

export async function createSupabaseServerClient(writeCookies = false) {
  // Supabase checks token expiry against the clock. Wait for a live request.
  await connection();
  const store = await cookies();
  const { url, key } = getSupabaseConfig();

  return createServerClient(url, key, {
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
    cookieOptions: sessionCookieOptions,
    cookies: {
      getAll: () => store.getAll(),
      setAll(cookiesToSet) {
        // The proxy persists refreshes before a read-only Server Component renders.
        if (!writeCookies) return;
        for (const { name, value, options } of cookiesToSet) {
          store.set(name, value, options);
        }
      },
    },
  });
}
