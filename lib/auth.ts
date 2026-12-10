import "server-only";

import { redirect } from "next/navigation";
import { readSession } from "./session";

export async function requireSession() {
  const session = await readSession();
  if (!session) redirect("/login");
  return session;
}

export async function requireAdmin() {
  const session = await requireSession();
  if (session.role !== "admin") redirect("/workspace?notice=admin-required");
  return session;
}
