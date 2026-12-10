"use client";

import { useActionState, useState } from "react";
import { changeTask } from "./actions";
import { priorities, workspaceDateTime, type Task, type TaskActionState } from "./tasks";

const emptyFields = { title: "", description: "", priority: "normal", deadline: "" };

export function TaskEditor({ date, task, onClose }: { date: string; task?: Task; onClose?: () => void }) {
  const [fields, setFields] = useState(task ? {
    title: task.title,
    description: task.description ?? "",
    priority: task.priority,
    deadline: task.due_at ? workspaceDateTime(new Date(task.due_at)) : "",
  } : emptyFields);
  const [state, action, pending] = useActionState(async (previous: TaskActionState, form: FormData) => {
    const result = await changeTask(task ? "edit" : "add", { date, id: task?.id }, previous, form);
    if (result.saved) {
      setFields(emptyFields);
      onClose?.();
    }
    return result;
  }, {});

  function update(field: keyof typeof emptyFields, value: string) {
    setFields((current) => ({ ...current, [field]: value }));
  }

  return (
    <form action={action} className="auth-form workspace-form" aria-label={task ? "Edit task" : "Add task"} aria-busy={pending}>
      <fieldset disabled={pending}>
        <label>
          Title
          <input name="title" required maxLength={200} value={fields.title} onChange={(event) => update("title", event.target.value)} />
        </label>
        <label>
          Description
          <textarea name="description" rows={3} maxLength={5000} value={fields.description} onChange={(event) => update("description", event.target.value)} />
        </label>
        <label>
          Priority
          <select name="priority" value={fields.priority} onChange={(event) => update("priority", event.target.value)}>
            {priorities.map((priority) => <option key={priority} value={priority}>{priority[0].toUpperCase() + priority.slice(1)}</option>)}
          </select>
        </label>
        <label>
          Deadline (IST)
          <input name="deadline" type="datetime-local" value={fields.deadline} onChange={(event) => update("deadline", event.target.value)} />
        </label>
        <div className="actions">
          <button className="button">{pending ? "Saving…" : task ? "Save changes" : "Add task"}</button>
          {onClose && <button className="button outline" type="button" onClick={onClose}>Cancel</button>}
        </div>
      </fieldset>
      {state.error && <p className="auth-error" role="alert">{state.error}</p>}
      {!pending && state.saved && !task && <p role="status">Task added.</p>}
    </form>
  );
}

export function TaskCard({ task, date }: { task: Task; date: string }) {
  const [editing, setEditing] = useState(false);
  const [state, action, pending] = useActionState(async (_previous: TaskActionState, form: FormData) => {
    const operation = form.get("operation");
    if (operation !== "archive" && operation !== "complete" && operation !== "reopen") {
      return { error: "Choose a task action." };
    }
    return changeTask(operation, { date, id: task.id, completedAt: task.completed_at }, {}, form);
  }, {});
  const complete = task.status === "completed";

  return (
    <li className="glass workspace-card">
      <div className="workspace-task-meta">
        <span>{complete ? "Completed" : "Pending"}</span>
        <span>{task.priority} priority</span>
      </div>
      <h3>{task.title}</h3>
      {task.description && <p className="workspace-description">{task.description}</p>}
      {task.due_at && <p className="workspace-deadline">
        Due <time dateTime={task.due_at}>{workspaceDateTime(new Date(task.due_at)).replace("T", " · ")} IST</time>
      </p>}
      {editing ? <TaskEditor date={date} task={task} onClose={() => setEditing(false)} /> : (
        <form action={action} className="workspace-task-actions" aria-busy={pending}>
          <fieldset className="actions" disabled={pending}>
            <button className="button" name="operation" value={complete ? "reopen" : "complete"}>{complete ? "Reopen" : "Complete"}</button>
            <button className="button outline" type="button" onClick={() => setEditing(true)}>Edit</button>
            <button className="button outline" name="operation" value="archive">Archive</button>
          </fieldset>
          {pending && <p role="status">Updating task…</p>}
          {state.error && <p className="auth-error" role="alert">{state.error}</p>}
        </form>
      )}
    </li>
  );
}
