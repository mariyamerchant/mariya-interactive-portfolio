"use server";

import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type AuthState = { error?: string; message?: string };
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function authenticate(
  mode: "login" | "signup",
  _state: AuthState,
  form: FormData,
): Promise<AuthState> {
  if (mode !== "login" && mode !== "signup") return { error: "Invalid request." };

  const email = form.get("email");
  const password = form.get("password");
  if (typeof email !== "string" || email.trim().length > 254 || !emailPattern.test(email.trim())) {
    return { error: "Enter a valid email address." };
  }
  if (typeof password !== "string" || !password || password.length > 256) {
    return { error: "Enter a password of up to 256 characters." };
  }
  if (mode === "signup" && password.length < 8) {
    return { error: "Choose a password with at least 8 characters." };
  }

  const supabase = await createSupabaseServerClient(true);
  const credentials = { email: email.trim(), password };
  const { data, error } = mode === "signup"
    ? await supabase.auth.signUp(credentials)
    : await supabase.auth.signInWithPassword(credentials);

  if (error) {
    if (error.status === 401 && /\binvalid api key\b/i.test(error.message)) {
      console.error("[Supabase Auth] Invalid project API key", { operation: mode, status: error.status });
      return { error: "Authentication is unavailable because the site’s Supabase connection is misconfigured. Contact the site owner." };
    }

    if (error.status === 429) return { error: "Too many attempts. Wait a moment and try again." };

    switch (error.code) {
      case "invalid_credentials":
        return { error: "The email or password is incorrect." };
      case "email_not_confirmed":
        return { error: "Confirm your email address before logging in." };
      case "email_address_invalid":
        return { error: "Enter a valid email address." };
      case "weak_password":
        return { error: "Choose a stronger password. Try a longer password with a mix of characters." };
      case "signup_disabled":
        return { error: "Account registration is currently closed." };
      case "user_already_exists":
      case "email_exists":
        if (mode === "signup") return confirmationMessage();
        break;
    }

    console.error("[Supabase Auth] Unhandled authentication error", {
      operation: mode,
      status: error.status,
      code: error.code,
    });
    return { error: "Authentication is temporarily unavailable. Try again in a moment." };
  }

  if (mode === "signup" && !data.session) return confirmationMessage();

  redirect("/workspace");
}

function confirmationMessage(): AuthState {
  return { message: "Check your inbox for a confirmation link. If you already have an account, log in with your existing password." };
}

export async function logout(): Promise<AuthState> {
  const supabase = await createSupabaseServerClient(true);
  const { error } = await supabase.auth.signOut({ scope: "local" });

  if (error) return { error: "Could not log out. Try again in a moment." };

  redirect("/login");
}
