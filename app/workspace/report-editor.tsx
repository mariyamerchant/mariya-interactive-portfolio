"use client";

import { useActionState, useState } from "react";
import { saveReport } from "./report-actions";
import { emptyReportText, formatReport, reportFieldLimit, type ReportTasks, type SavedReport } from "./report";

function ReportList({ heading, tasks, empty }: { heading: string; tasks: string[]; empty: string }) {
  return (
    <section>
      <h3>{heading}</h3>
      {tasks.length ? <ul>{tasks.map((task, index) => <li key={index}>{task}</li>)}</ul> : <p>{empty}</p>}
    </section>
  );
}

export function ReportEditor({ date, saved, generated }: {
  date: string;
  saved: SavedReport | null;
  generated: ReportTasks | null;
}) {
  const [text, setText] = useState(() => ({
    challenges: saved?.report.challenges ?? emptyReportText.challenges,
    learnings: saved?.report.learnings ?? emptyReportText.learnings,
    notes: saved?.report.notes ?? emptyReportText.notes,
  }));
  const [regenerate, setRegenerate] = useState(false);
  const [copyStatus, setCopyStatus] = useState<"copied" | "manual" | null>(null);
  const [state, action, pending] = useActionState<{ saved?: SavedReport; error?: string }, FormData>(async (previous, form) => {
    const result = await saveReport(date, (previous.saved ?? saved)?.version ?? null, regenerate, form);
    if (result.saved) setRegenerate(false);
    return { saved: result.saved ?? previous.saved, error: result.error };
  }, {});

  const current = state.saved ?? saved;
  const useGenerated = !current || current.legacy || regenerate;
  const facts = useGenerated ? generated : current.report;
  const copyText = facts ? formatReport({ ...facts, ...text }) : "";

  async function copy() {
    try {
      await navigator.clipboard.writeText(copyText);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("manual");
    }
  }

  return (
    <div className="glass workspace-card">
      <form action={action} className="auth-form workspace-form report-form" aria-busy={pending}>
        <fieldset disabled={pending}>
          {current && !current.legacy && (
            <label className="report-refresh">
              <input type="checkbox" checked={regenerate} disabled={!generated}
                onChange={(event) => { setRegenerate(event.target.checked); setCopyStatus(null); }} />
              Refresh task sections from current records
            </label>
          )}
          {!generated && <p className="auth-error" role="alert">Current task records could not be loaded. Reload to retry.</p>}
          {facts && <ReportList heading="1. Tasks Completed" tasks={facts.completed} empty="No completed tasks recorded." />}
          <label>
            2. Challenges Faced
            <textarea name="challenges" rows={3} maxLength={reportFieldLimit} value={text.challenges}
              onChange={(event) => { setText({ ...text, challenges: event.target.value }); setCopyStatus(null); }} />
          </label>
          <label>
            3. Learnings
            <textarea name="learnings" rows={3} maxLength={reportFieldLimit} value={text.learnings}
              onChange={(event) => { setText({ ...text, learnings: event.target.value }); setCopyStatus(null); }} />
          </label>
          {facts && <ReportList heading="4. Ongoing/Upcoming Tasks" tasks={facts.pending} empty="No pending tasks scheduled for this day." />}
          <label>
            5. Notes
            <textarea name="notes" rows={3} maxLength={reportFieldLimit} value={text.notes}
              onChange={(event) => { setText({ ...text, notes: event.target.value }); setCopyStatus(null); }} />
          </label>
          <div className="actions">
            <button className="button" disabled={!facts}>{pending ? "Saving…" : current ? "Save changes" : "Save report"}</button>
            <button className="button outline" type="button" disabled={!facts} onClick={copy}>Copy report</button>
          </div>
        </fieldset>
        {state.error && <p className="auth-error" role="alert">{state.error}</p>}
        {!pending && !state.error && state.saved && <p role="status">Report saved.</p>}
        {copyStatus === "copied" && <p role="status">Report copied.</p>}
        {copyStatus === "manual" && (
          <label>
            Select and copy the report text
            <textarea readOnly rows={8} value={copyText} onFocus={(event) => event.target.select()} />
          </label>
        )}
      </form>
    </div>
  );
}
