export const priorities = ["low", "normal", "high"] as const;
export type Priority = (typeof priorities)[number];

export type Task = {
  id: string;
  title: string;
  description: string | null;
  priority: Priority;
  due_at: string | null;
  created_at: string;
  completed_at: string | null;
  status: "open" | "completed";
};

export type TaskActionState = { error?: string; saved?: boolean };

const timeZone = "Asia/Kolkata";
const workspaceClock = new Intl.DateTimeFormat("sv-SE", {
  timeZone, year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});

export function workspaceDateTime(value: Date) {
  return workspaceClock.format(value).replace(" ", "T");
}

export function isTaskDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function parseDeadline(value: FormDataEntryValue | null) {
  if (value === "") return null;
  if (typeof value !== "string" || !isTaskDate(value.slice(0, 10)) ||
      !/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) return undefined;
  return new Date(value + ":00+05:30").toISOString();
}
