import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth";
import { readStudioContent } from "@/lib/portfolio-content";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { LogoutForm } from "../auth/forms";
import { Studio } from "./studio";

export const metadata = { title: "Portfolio Studio | Mariya Merchant" };

async function AdminContent() {
  await requireAdmin();
  const result = await readStudioContent(await createSupabaseServerClient());

  return (
    <>
      <header className="glass studio-header">
        <div>
          <p className="studio-status">● Administrator</p>
          <h1>Portfolio Studio</h1>
          <p>Manage your digital presence</p>
        </div>
        <nav className="studio-actions" aria-label="Studio">
          <Link className="button" href="/">View Public Portfolio ↗</Link>
          <Link className="button outline" href="/workspace">Back to Workspace</Link>
          <LogoutForm />
        </nav>
      </header>
      {result.status === "ready" ? <Studio content={result.content} /> : (
        <section className="glass studio-card studio-notice">
          <h2>{result.status === "unconfigured" ? "Connect your public profile" : "Studio could not load"}</h2>
          {result.status === "error" && <p>The portfolio query failed ({result.code}). The development terminal shows the Supabase diagnostic.</p>}
          {result.status === "profile-unavailable" && <p>A public profile is selected, but the signed-in account could not read it. Check the profile’s access policies.</p>}
          {result.status === "unconfigured" && <p>Follow the Studio setup in the project README to select a public profile and import the current portfolio.</p>}
          <a className="button outline" href="/admin">Reload Studio</a>
        </section>
      )}
    </>
  );
}

export default function AdminPage() {
  return (
    <main className="studio-page">
      <div className="wrap studio-shell">
        <Suspense fallback={<p className="glass studio-notice" role="status" aria-busy="true">Loading Portfolio Studio…</p>}>
          <AdminContent />
        </Suspense>
      </div>
    </main>
  );
}
