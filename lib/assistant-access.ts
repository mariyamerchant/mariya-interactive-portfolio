import "server-only";

import { readSession } from "./session";

export async function canUseAssistant() {
  if (process.env.VERCEL !== "1" && process.env.MUSEUM_HOSTED_AI_ADMIN_ONLY !== "1") return true;
  try {
    return (await readSession(true))?.role === "admin";
  } catch {
    return false;
  }
}
