import Link from "next/link";
import { loadCompletions, type WorkspaceClient } from "./data";
import { generateReportTasks, loadSavedReport } from "./report-data";
import { ReportEditor } from "./report-editor";
import { isTaskDate, workspaceDateTime } from "./tasks";

export type ActivityFilters = { from?: string; to?: string; q?: string };

export async function CompletionHistory({ supabase, userId, date, filters }: {
  supabase: WorkspaceClient;
  userId: string;
  date: string;
  filters: ActivityFilters;
}) {
  const from = isTaskDate(filters.from) ? filters.from : undefined;
  const to = isTaskDate(filters.to) ? filters.to : undefined;
  const search = typeof filters.q === "string" ? filters.q.trim().slice(0, 200) : "";
  const reversed = Boolean(from && to && from > to);
  const rows = reversed ? [] : await loadCompletions(supabase, userId, from, to);
  const term = search.toLowerCase();
  const matches = rows?.filter(({ task }) =>
    task.title.toLowerCase().includes(term) || task.description?.toLowerCase().includes(term))
    .sort((a, b) => b.completed_at.localeCompare(a.completed_at) || b.id.localeCompare(a.id));

  return (
    <section className="workspace-activity" aria-labelledby="history-heading">
      <h2 id="history-heading">Completion history</h2>
      <form className="workspace-date workspace-filters" method="get" action="/workspace">
        <input type="hidden" name="view" value="history" />
        <input type="hidden" name="date" value={date} />
        <label>From (IST)<input key={from ?? "from"} type="date" name="from" defaultValue={from} /></label>
        <label>Through (IST)<input key={to ?? "to"} type="date" name="to" defaultValue={to} /></label>
        <label>Search tasks<input key={search} type="search" name="q" maxLength={200} defaultValue={search} /></label>
        <button className="button">Apply filters</button>
        {(from || to || search) && <Link className="button outline" href={`/workspace?view=history&date=${date}`}>Clear</Link>}
      </form>
      {reversed ? <p className="auth-error" role="alert">The start date must be on or before the end date.</p>
        : !matches ? <p className="auth-error" role="alert">History could not be loaded. Apply the filters again to retry.</p>
        : !matches.length ? <p className="glass workspace-card">No task completions match these filters.</p>
        : (
          <ul className="workspace-tasks" aria-label="Completion records">
            {matches.map((attempt) => (
              <li key={attempt.id} className="glass workspace-card">
                <div className="workspace-task-meta">
                  <span>{attempt.task.priority} priority</span>
                  {attempt.reopened_at && <span>Reopened</span>}
                  {attempt.task.archived_at && <span>Task archived</span>}
                </div>
                <h3>{attempt.task.title}</h3>
                {attempt.task.description && <p className="workspace-description">{attempt.task.description}</p>}
                <p className="workspace-deadline">Completed <time dateTime={attempt.completed_at}>
                  {workspaceDateTime(new Date(attempt.completed_at)).replace("T", " · ")} IST
                </time></p>
              </li>
            ))}
          </ul>
        )}
    </section>
  );
}

export async function DailyReportView({ supabase, userId, date }: {
  supabase: WorkspaceClient;
  userId: string;
  date: string;
}) {
  const [result, generated] = await Promise.all([
    loadSavedReport(supabase, userId, date),
    generateReportTasks(supabase, userId, date),
  ]);

  return (
    <section aria-labelledby="report-heading">
      <div className="workspace-header workspace-list-header">
        <h2 id="report-heading">Daily work report</h2>
        <form className="workspace-date" method="get" action="/workspace">
          <input type="hidden" name="view" value="report" />
          <label className="sr-only" htmlFor="report-date">Report date (IST)</label>
          <input key={date} type="date" id="report-date" name="date" required defaultValue={date} />
          <button className="button outline">View report</button>
        </form>
      </div>
      {result.error ? <p role="alert" className="auth-error">The saved report could not be loaded. Select the date again to retry.</p>
        : <ReportEditor key={date} date={date} generated={generated} saved={result.saved} />}
    </section>
  );
}
