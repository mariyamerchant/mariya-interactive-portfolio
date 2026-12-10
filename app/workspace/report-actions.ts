"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { encodeReport, reportFieldLimit, type DailyReport, type SavedReport } from "./report";
import { generateReportTasks, loadSavedReport } from "./report-data";
import { isTaskDate } from "./tasks";

export async function saveReport(date: string, version: string | null, regenerate: boolean, form: FormData):
  Promise<{ saved?: SavedReport; error?: string }> {
  if (!isTaskDate(date)) return { error: "Choose a valid report date." };
  const challenges = form.get("challenges");
  const learnings = form.get("learnings");
  const notes = form.get("notes");
  if (typeof challenges !== "string" || typeof learnings !== "string" || typeof notes !== "string" ||
      [challenges, learnings, notes].some((text) => text.length > reportFieldLimit)) {
    return { error: "Challenges, learnings and notes can each contain up to 5,000 characters." };
  }

  const supabase = await createSupabaseServerClient(true);
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { error: "Your session has expired. Log in again to save reports." };
  const current = await loadSavedReport(supabase, user.id, date);
  if (current.error) return { error: "The saved report could not be loaded. Try again." };

  const conflict = { error: "This report changed since you opened it. Copy your draft before reloading." };
  const existing = current.saved;
  if ((existing?.version ?? null) !== version) return conflict;

  const facts = !existing || existing.legacy || regenerate === true
    ? await generateReportTasks(supabase, user.id, date)
    : existing.report;
  if (!facts) return { error: "Task records could not be loaded. Try again before saving." };

  const report: DailyReport = { completed: facts.completed, pending: facts.pending, challenges, learnings, notes };
  const summary = encodeReport(report);
  const result = existing
    ? await supabase.from("daily_reports").update({ summary }).eq("user_id", user.id)
      .eq("report_date", date).eq("updated_at", existing.version).select("updated_at").maybeSingle()
    : await supabase.from("daily_reports").insert({ report_date: date, summary }).select("updated_at").single();
  if (result.error?.code === "23505") return conflict;
  if (result.error) {
    console.error("[Workspace] Report save failed", { code: result.error.code });
    return { error: "The report could not be saved. Try again." };
  }
  if (!result.data) return conflict;
  revalidatePath("/workspace");
  return { saved: { version: result.data.updated_at, report } };
}
