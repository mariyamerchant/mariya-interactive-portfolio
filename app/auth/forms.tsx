"use client";

import { useActionState, useState } from "react";
import { authenticate, logout } from "./actions";

export function CredentialsForm({ mode }: { mode: "login" | "signup" }) {
  const [state, action, pending] = useActionState(authenticate.bind(null, mode), {});
  const [email, setEmail] = useState("");
  const signup = mode === "signup";

  return (
    <form action={action} className="auth-form" aria-busy={pending}>
      <label>
        Email address
        <input name="email" type="email" autoComplete="email" maxLength={254} required
          value={email} onChange={(event) => setEmail(event.target.value)} />
      </label>
      <label>
        Password
        <input name="password" type="password" maxLength={256} required
          minLength={signup ? 8 : undefined}
          autoComplete={signup ? "new-password" : "current-password"}
          aria-describedby={signup ? "password-help" : undefined} />
        {signup && <span id="password-help">Use at least 8 characters.</span>}
      </label>
      {state.error && <p className="auth-error" role="alert">{state.error}</p>}
      {state.message && <p role="status">{state.message}</p>}
      <button className="button" disabled={pending}>
        {pending ? (signup ? "Creating account…" : "Logging in…") : (signup ? "Create account" : "Log in")}
      </button>
    </form>
  );
}

export function LogoutForm() {
  const [state, action, pending] = useActionState(logout, {});

  return (
    <form action={action} className="auth-form" aria-busy={pending}>
      {state.error && <p className="auth-error" role="alert">{state.error}</p>}
      <button className="button" disabled={pending}>{pending ? "Logging out…" : "Log out"}</button>
    </form>
  );
}
