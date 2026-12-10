import "server-only";

import type { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Priority, Task } from "./tasks";

export type WorkspaceClient = Awaited<ReturnType<typeof createSupabaseServerClient>>;

export async function collectRows<Row extends { id: string }>(
  label: string,
  read: (cursor?: string) => PromiseLike<{ data: Row[] | null; error: { code: string } | null }>,
) {
  const rows: Row[] = [];
  let cursor: string | undefined;
  for (;;) {
    const { data, error } = await read(cursor);
    if (error) {
      console.error("[Workspace] " + label, { code: error.code });
      return null;
    }
    if (!data?.length) return rows;
    rows.push(...data);
    cursor = data[data.length - 1].id;
  }
}

export async function loadTasks(supabase: WorkspaceClient, userId: string, date: string) {
  const tasks = await collectRows<Task>("Task lookup failed", (cursor) => {
    const query = supabase.from("daily_task_status")
      .select("id,title,description,priority,due_at,created_at,completed_at,status")
      .eq("user_id", userId).eq("task_date", date).is("archived_at", null)
      .order("id").limit(200);
    return (cursor ? query.gt("id", cursor) : query).returns<Task[]>();
  });

  return tasks?.sort((first, second) => Number(first.status === "completed") - Number(second.status === "completed")
    || second.created_at.localeCompare(first.created_at)) ?? null;
}

export type Completion = {
  id: string;
  task_id: string;
  completed_at: string;
  reopened_at: string | null;
  task: {
    title: string;
    description: string | null;
    priority: Priority;
    archived_at: string | null;
  };
};

export function loadCompletions(supabase: WorkspaceClient, userId: string, from?: string, to?: string) {
  return collectRows<Completion>("Completion lookup failed", (cursor) => {
    // The attempt ID and task ID are the existing keys for future proof links.
    const query = supabase.from("task_completions")
      .select("id,task_id,completed_at,reopened_at,task:daily_tasks!task_completions_user_id_task_id_fkey!inner(title,description,priority,archived_at)")
      .eq("user_id", userId).order("id").limit(200);
    if (from) query.gte("completed_at", from + "T00:00:00+05:30");
    if (to) {
      const end = Date.parse(to + "T00:00:00+05:30") + 86_400_000;
      query.lt("completed_at", new Date(end).toISOString());
    }
    return (cursor ? query.gt("id", cursor) : query).returns<Completion[]>();
  });
}
