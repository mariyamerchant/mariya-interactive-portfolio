import "server-only";

import { loadCompletions, loadTasks, type WorkspaceClient } from "./data";
import { decodeReport } from "./report";
import { workspaceDateTime } from "./tasks";

export async function loadSavedReport(supabase: WorkspaceClient, userId: string, date: string) {
  const { data, error } = await supabase.from("daily_reports").select("summary,updated_at")
    .eq("user_id", userId).eq("report_date", date).maybeSingle();
  if (error) {
    console.error("[Workspace] Report lookup failed", { code: error.code });
    return { error: true } as const;
  }
  return { saved: data ? { version: data.updated_at as string, ...decodeReport(data.summary) } : null };
}

export async function generateReportTasks(supabase: WorkspaceClient, userId: string, date: string) {
  const [history, tasks] = await Promise.all([
    loadCompletions(supabase, userId, date, date),
    loadTasks(supabase, userId, date),
  ]);
  if (!history || !tasks) return null;

  const completed: string[] = [];
  const seen = new Set<string>();
  const title = (value: string) => value.replace(/\s+/g, " ").trim();
  for (const attempt of history.sort((a, b) => b.completed_at.localeCompare(a.completed_at))) {
    if (seen.has(attempt.task_id)) continue;
    seen.add(attempt.task_id);
    const time = workspaceDateTime(new Date(attempt.completed_at)).slice(11);
    completed.push(`${title(attempt.task.title)} (${attempt.task.priority} priority, ${time} IST)`);
  }
  const pending = tasks.filter((task) => task.status === "open").map((task) => {
    const due = task.due_at ? `, due ${workspaceDateTime(new Date(task.due_at)).replace("T", " ")} IST` : "";
    return `${title(task.title)} (${task.priority} priority${due})`;
  });
  return { completed, pending };
}
