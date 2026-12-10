"use client";

import { createBrowserClient } from "@supabase/ssr";
import { getSupabaseConfig, sessionCookieOptions } from "./config";

export function createSupabaseBrowserClient() {
  const { url, key } = getSupabaseConfig();
  return createBrowserClient(url, key, { cookieOptions: sessionCookieOptions });
}
