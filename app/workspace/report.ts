export const reportFields = ["challenges", "learnings", "notes"] as const;
export const reportFieldLimit = 5000;
export type ReportText = Record<(typeof reportFields)[number], string>;
export type ReportTasks = { completed: string[]; pending: string[] };
export type DailyReport = ReportText & ReportTasks;
export type SavedReport = { version: string; report: DailyReport; legacy?: boolean };

export const emptyReportText: ReportText = { challenges: "", learnings: "", notes: "" };

const prefix = "workspace-report-v1\n";

export function decodeReport(summary: string): { report: DailyReport; legacy: boolean } {
  if (summary.startsWith(prefix)) {
    try {
      const value = JSON.parse(summary.slice(prefix.length));
      if (value && reportFields.every((field) => typeof value[field] === "string") &&
          Array.isArray(value.completed) && value.completed.every((item: unknown) => typeof item === "string") &&
          Array.isArray(value.pending) && value.pending.every((item: unknown) => typeof item === "string")) {
        return { report: value, legacy: false };
      }
    } catch {
      // Preserve existing text even if it resembles a structured report.
    }
  }
  return { report: { ...emptyReportText, notes: summary, completed: [], pending: [] }, legacy: true };
}

export function encodeReport(report: DailyReport) {
  return prefix + JSON.stringify(report);
}

export function formatReport(report: DailyReport) {
  const list = (tasks: string[], empty: string) => tasks.length ? tasks.map((task) => `- ${task}`).join("\n") : empty;
  return [
    "1. Tasks Completed\n" + list(report.completed, "No completed tasks recorded."),
    "2. Challenges Faced\n" + report.challenges,
    "3. Learnings\n" + report.learnings,
    "4. Ongoing/Upcoming Tasks\n" + list(report.pending, "No pending tasks scheduled for this day."),
    "5. Notes\n" + report.notes,
  ].join("\n\n");
}
