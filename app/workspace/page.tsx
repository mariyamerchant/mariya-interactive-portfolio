import Link from "next/link";
import { Suspense } from "react";
import { requireSession } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { LogoutForm } from "../auth/forms";
import { CompletionHistory, DailyReportView, type ActivityFilters } from "./activity";
import { loadTasks, type WorkspaceClient } from "./data";
import { TaskCard, TaskEditor } from "./task-forms";
import { isTaskDate, workspaceDateTime } from "./tasks";

export const metadata = { title: "Workspace | Mariya Merchant" };

type WorkspaceProps = { searchParams: Promise<ActivityFilters & { date?: string; notice?: string; view?: string }> };
const workspaceViews = { tasks: "Daily To-Do List", history: "Completion history", report: "Daily work report" } as const;

async function WorkspaceContent({ searchParams }: WorkspaceProps) {
  const [session, params] = await Promise.all([requireSession(), searchParams]);
  const { date, notice } = params;
  const today = workspaceDateTime(new Date()).slice(0, 10);
  const selectedDate = isTaskDate(date) ? date : today;
  const view = params.view === "history" || params.view === "report" ? params.view : "tasks";
  const supabase = await createSupabaseServerClient();

  return (
    <>
      <header className="workspace-header">
        <div>
          <p className="eyebrow">Mariya Merchant</p>
          <h1>Daily Work Management</h1>
        </div>
        <nav className="workspace-nav" aria-label="Workspace">
          <Link className="button outline" href="/">Back to portfolio</Link>
          {session.role === "admin" && <Link className="button outline" href="/admin">Portfolio Studio</Link>}
          <LogoutForm />
        </nav>
      </header>
      {notice === "admin-required" && session.role !== "admin" && (
        <p role="alert">This account does not have access to portfolio administration.</p>
      )}
      <nav className="workspace-nav workspace-sections" aria-label="Workspace sections">
        {Object.entries(workspaceViews).map(([key, label]) => (
          <Link key={key} className={key === view ? "button" : "button outline"} aria-current={key === view ? "page" : undefined}
            href={`/workspace?view=${key}&date=${selectedDate}`}>{label}</Link>
        ))}
      </nav>
      {view === "history" && <CompletionHistory supabase={supabase} userId={session.userId} date={selectedDate} filters={params} />}
      {view === "report" && <DailyReportView supabase={supabase} userId={session.userId} date={selectedDate} />}
      {view === "tasks" && <DailyTasks supabase={supabase} userId={session.userId} selectedDate={selectedDate} today={today} />}
    </>
  );
}

async function DailyTasks({ supabase, userId, selectedDate, today }: {
  supabase: WorkspaceClient;
  userId: string;
  selectedDate: string;
  today: string;
}) {
  const tasks = await loadTasks(supabase, userId, selectedDate);
  const completed = tasks?.filter((task) => task.status === "completed").length ?? 0;
  return (
    <section aria-labelledby="todo-heading">
      <div className="workspace-header workspace-list-header">
        <h2 id="todo-heading">Daily To-Do List</h2>
        <form className="workspace-date" method="get" action="/workspace">
          <label className="sr-only" htmlFor="task-date">Task date (IST)</label>
          <input key={selectedDate} type="date" id="task-date" name="date" defaultValue={selectedDate} required />
          <button className="button outline">View day</button>
          {selectedDate !== today && <Link className="button outline" href="/workspace">Today</Link>}
        </form>
      </div>
      {tasks ? (
        <>
          <dl className="workspace-stats">
            <div className="glass"><dt>Total</dt><dd>{tasks.length}</dd></div>
            <div className="glass"><dt>Pending</dt><dd>{tasks.length - completed}</dd></div>
            <div className="glass"><dt>Completed</dt><dd>{completed}</dd></div>
          </dl>
          <div className="workspace-grid">
            <section className="glass workspace-card workspace-add" aria-labelledby="add-task-heading">
              <h3 id="add-task-heading">New task</h3>
              <TaskEditor key={selectedDate} date={selectedDate} />
            </section>
            {tasks.length ? (
              <ul className="workspace-tasks" aria-label="Tasks">
                {tasks.map((task) => <TaskCard key={task.id} date={selectedDate} task={task} />)}
              </ul>
            ) : <p className="glass workspace-card">No active tasks for this day.</p>}
          </div>
        </>
      ) : (
        <div className="glass workspace-card">
          <p className="auth-error" role="alert">Tasks could not be loaded. Please try again.</p>
          <a className="auth-link" href={`/workspace?date=${selectedDate}`}>Retry</a>
        </div>
      )}
    </section>
  );
}

export default function WorkspacePage({ searchParams }: WorkspaceProps) {
  return (
    <main className="login-page workspace-page">
      <div className="glass login-panel workspace-panel">
        <Suspense fallback={<p role="status" aria-busy="true">Loading workspace…</p>}>
          <WorkspaceContent searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}
