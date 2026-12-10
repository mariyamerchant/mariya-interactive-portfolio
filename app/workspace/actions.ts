"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isTaskDate, parseDeadline, type TaskActionState } from "./tasks";

const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export async function changeTask(
  operation: "add" | "edit" | "complete" | "reopen" | "archive",
  target: { date: string; id?: string; completedAt?: string | null },
  _state: TaskActionState,
  form: FormData,
): Promise<TaskActionState> {
  const supabase = await createSupabaseServerClient(true);
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { error: "Your session has expired. Log in again to change tasks." };

  const { date, id = "", completedAt } = target;
  if (!isTaskDate(date) || (operation !== "add" && (typeof id !== "string" || !uuid.test(id)))) {
    return { error: "Invalid task or date. Reload the workspace and try again." };
  }

  const unavailable = { error: "This task has changed or is no longer available. Reload the workspace and try again." };
  let error;

  switch (operation) {
    case "add":
    case "edit": {
      const title = form.get("title");
      const description = form.get("description");
      const priority = form.get("priority");
      const due_at = parseDeadline(form.get("deadline"));
      if (typeof title !== "string" || !title.trim() || title.trim().length > 200) {
        return { error: "Enter a title of up to 200 characters." };
      }
      if (typeof description !== "string" || description.trim().length > 5000) {
        return { error: "Enter a description of up to 5,000 characters." };
      }
      if (priority !== "low" && priority !== "normal" && priority !== "high") {
        return { error: "Choose a priority." };
      }
      if (due_at === undefined) return { error: "Enter a valid deadline." };

      const fields = { title: title.trim(), description: description.trim() || null, priority, due_at };
      if (operation === "add") {
        ({ error } = await supabase.from("daily_tasks").insert({ ...fields, task_date: date }));
      } else {
        const result = await supabase.from("daily_tasks").update(fields)
          .eq("user_id", user.id).eq("id", id).eq("task_date", date).is("archived_at", null)
          .select("id").maybeSingle();
        error = result.error;
        if (!error && !result.data) return unavailable;
      }
      break;
    }
    case "archive": {
      const result = await supabase.from("daily_tasks").update({ archived_at: new Date().toISOString() })
        .eq("user_id", user.id).eq("id", id).eq("task_date", date).is("archived_at", null)
        .select("id").maybeSingle();
      error = result.error;
      if (!error && !result.data) return unavailable;
      break;
    }
    case "complete":
    case "reopen": {
      const task = await supabase.from("daily_task_status").select("completed_at")
        .eq("user_id", user.id).eq("id", id).eq("task_date", date).is("archived_at", null)
        .maybeSingle();
      if (task.error) {
        error = task.error;
        break;
      }
      if (!task.data) return unavailable;

      if (operation === "complete") {
        if (!task.data.completed_at) {
          ({ error } = await supabase.from("task_completions").insert({ task_id: id }));
          // A concurrent completion already produced the requested state.
          if (error?.code === "23505") error = null;
        }
      } else {
        if (!completedAt || task.data.completed_at !== completedAt) return unavailable;
        const result = await supabase.from("task_completions")
          .update({ reopened_at: new Date().toISOString() })
          .eq("user_id", user.id).eq("task_id", id).eq("completed_at", completedAt)
          .is("reopened_at", null).select("id").maybeSingle();
        error = result.error;
        if (!error && !result.data) return unavailable;
      }
      break;
    }
    default:
      return { error: "Invalid task action." };
  }

  if (error) {
    console.error("[Workspace] Task change failed", { operation, code: error.code });
    return { error: "The task could not be saved. Try again in a moment." };
  }

  revalidatePath("/workspace");
  return { saved: true };
}
