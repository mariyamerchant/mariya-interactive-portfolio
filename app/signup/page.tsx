import Link from "next/link";
import { CredentialsForm } from "../auth/forms";

export const metadata = { title: "Create account | Mariya Merchant" };

export default function SignupPage() {
  return (
    <main className="login-page">
      <div className="glass login-panel">
        <p className="eyebrow">Mariya Merchant</p>
        <h1>Sign up</h1>
        <CredentialsForm mode="signup" />
        <Link className="auth-link" href="/login">Already have an account? Log in</Link>
        <Link className="button outline" href="/">← Back to portfolio</Link>
      </div>
    </main>
  );
}
