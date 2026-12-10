import Link from "next/link";
import { Suspense } from "react";
import { readSession } from "@/lib/session";
import { CredentialsForm, LogoutForm } from "../auth/forms";

export const metadata = { title: "Login | Mariya Merchant" };

type LoginProps = { searchParams: Promise<{ notice?: string }> };

async function AccountPanel({ searchParams }: LoginProps) {
  const [session, { notice }] = await Promise.all([readSession(), searchParams]);

  return (
    <>
      <h1>{session ? "Account" : "Login"}</h1>
      {notice === "confirmation-failed" && (
        <p className="auth-error" role="alert">This confirmation link is invalid, expired, or already used. Try logging in or signing up again.</p>
      )}
      {session ? (
        <>
          <p>{notice === "admin-required" && session.role !== "admin"
            ? "This account does not have access to portfolio administration."
            : "You are logged in."}</p>
          <LogoutForm />
          <Link className="auth-link" href="/workspace">Open workspace</Link>
          {session.role === "admin" && <Link className="auth-link" href="/admin">Open Portfolio Studio</Link>}
        </>
      ) : (
        <>
          <CredentialsForm mode="login" />
          <Link className="auth-link" href="/signup">Create an account</Link>
        </>
      )}
    </>
  );
}

export default function LoginPage({ searchParams }: LoginProps) {
  return (
    <main className="login-page">
      <div className="glass login-panel">
        <p className="eyebrow">Mariya Merchant</p>
        <Suspense fallback={<p aria-busy="true">Checking session…</p>}>
          <AccountPanel searchParams={searchParams} />
        </Suspense>
        <Link className="button outline" href="/">← Back to portfolio</Link>
      </div>
    </main>
  );
}
