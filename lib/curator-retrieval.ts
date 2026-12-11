import "server-only";
import { rooms, type Exhibit, type RoomId } from "@/components/museum/layout";
import type { CuratorLocation, CuratorPlan } from "./curator-contract";

const stop = new Set("a an and are about can could did do for give has have her how i in is it mariya merchant me of on open please show take tell that the their them these they this to use was what where which with would you".split(" "));
const experienceQuery = /\b(professional journey|work experience|employment|internships?|worked|responsibilities)\b/i;
const categories: Partial<Record<RoomId, RegExp>> = {
  innovation: /\b(projects?|built|case studies|demos?)\b/i,
  technology: /\b(skills?|tools?|technologies|technology|stack)\b/i,
  achievement: /\b(certificates?|certifications?|certified|credentials?)\b/i,
  literature: /\b(research|blogs?|articles?|writ(?:e|es|ing))\b/i,
  biography: /\b(education|degrees?|stud(?:y|ied|ies)|background|profile)\b/i,
  exit: /\b(contact|socials?|resume|linkedin|github|email)\b/i,
};

function normalized(text: string) {
  return text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase()
    .replace(/[^a-z0-9+#.]+/g, " ").replace(/\.+(?=\s|$)/g, "").trim();
}

function words(text: string) {
  return new Set(normalized(text).split(/\s+/).filter(word => word.length > 1 && !stop.has(word)));
}

export function technologies(exhibit: Exhibit) {
  return exhibit.sections?.find(section => section.title === "Technologies")?.items ?? [];
}

export function needsContext(question: string) {
  return /\b(it|this|that|those|they|them|more|first|second|one|here|nearby|previous|earlier)\b/i.test(question);
}

export function retrieve(exhibits: Exhibit[], question: string, previous: string, location?: CuratorLocation, priorIds: string[] = []) {
  const query = words(question);
  const history = words(previous);
  const followup = needsContext(question);
  const normalizedQuery = normalized(question);
  return exhibits.map(exhibit => {
    const title = words(exhibit.title);
    const tags = words([exhibit.group, ...technologies(exhibit), ...(exhibit.facts ?? [])].filter(Boolean).join(" "));
    const body = words([exhibit.copy, exhibit.summary, ...(exhibit.sections?.find(section => section.title === "Responsibilities")?.items ?? [])].filter(Boolean).join(" "));
    let score = exhibit.experience ? (experienceQuery.test(normalizedQuery) ? 9 : 0)
      : (categories[exhibit.room]?.test(normalizedQuery) ? 5 : 0);
    for (const word of query) score += title.has(word) ? 9 : tags.has(word) ? 6 : body.has(word) ? 2 : 0;
    if (followup || score === 0) {
      for (const word of history) score += title.has(word) ? 2 : tags.has(word) ? 1 : 0;
      if (priorIds.includes(exhibit.id)) score += 5;
    }
    if (location?.exhibitId === exhibit.id) score += 6;
    if (location?.room === exhibit.room) score += 0.4;
    return { exhibit, score };
  }).filter(entry => entry.score >= 1).sort((a, b) => b.score - a.score)
    .slice(0, 4).map(entry => entry.exhibit);
}

export function brief(exhibit: Exhibit) {
  const tools = technologies(exhibit);
  return {
    id: exhibit.id, title: exhibit.title, kind: exhibit.group?.slice(0, 70),
    summary: (exhibit.copy || exhibit.summary)?.slice(0, 185), facts: exhibit.facts?.filter(Boolean).slice(0, 3).map(fact => fact.slice(0, 110)),
    ...(exhibit.experience && { organization: exhibit.summary, responsibilities: exhibit.sections?.find(section => section.title === "Responsibilities")?.items.slice(0, 3).map(item => item.slice(0, 110)) }),
    technologies: tools.length ? tools.slice(0, 10) : undefined, related: exhibit.related?.slice(0, 3).map(item => item.title),
  };
}

function tool(name: string, description: string, argument: string, property: object) {
  return {
    type: "function", name, description, strict: true,
    parameters: { type: "object", properties: { [argument]: property }, required: [argument], additionalProperties: false },
  };
}

const id = { type: "string", description: "Exact ID from the retrieved exhibit records" };
export const curatorTools = [
  tool("navigate_to_section", "Walk to a section.", "section",
    { type: "string", enum: rooms.map(room => room.id) }),
  tool("navigate_to_exhibit", "Walk to an exhibit.", "exhibit_id", id),
  tool("filter_projects", "Show and guide to projects with this exact technology.", "technology", { type: "string" }),
  tool("highlight_exhibits", "Mark exhibits in 3D.", "exhibit_ids", { type: "array", items: id }),
  tool("open_exhibit", "Walk to and open an exhibit.", "exhibit_id", id),
];

export function runCuratorTools(
  calls: { name: string; arguments: string; call_id: string }[], exhibits: Exhibit[], relevant: Exhibit[],
) {
  const known = new Map(relevant.map(exhibit => [exhibit.id, exhibit]));
  const plan: CuratorPlan = { highlights: [] };
  let priority = 0;
  function destination(value: NonNullable<CuratorPlan["destination"]>, rank: number) {
    if (rank > priority) { plan.destination = value; priority = rank; }
  }
  function highlight(ids: string[]) {
    plan.highlights = [...new Set([...plan.highlights, ...ids])].slice(0, 8);
  }
  const outputs = calls.map(call => {
    let result: object = { error: "Unknown action or invalid arguments." };
    try {
      const args: unknown = JSON.parse(call.arguments);
      if (args && typeof args === "object" && Object.keys(args).length === 1) {
        if (call.name === "navigate_to_section" && "section" in args) {
          const room = rooms.find(item => item.id === args.section);
          if (room) {
            destination({ section: room.id }, 2);
            result = { queued: room.name };
          }
        } else if ((call.name === "navigate_to_exhibit" || call.name === "open_exhibit") && "exhibit_id" in args && typeof args.exhibit_id === "string") {
          const exhibit = known.get(args.exhibit_id);
          if (exhibit) {
            const inspect = call.name === "open_exhibit";
            destination({ exhibitId: exhibit.id, inspect }, inspect ? 4 : 3);
            highlight([exhibit.id]);
            result = { queued: exhibit.title };
          }
        } else if (call.name === "highlight_exhibits" && "exhibit_ids" in args && Array.isArray(args.exhibit_ids)
          && args.exhibit_ids.length <= 8 && args.exhibit_ids.every(value => typeof value === "string" && known.has(value))) {
          highlight(args.exhibit_ids);
          result = { queued: args.exhibit_ids };
        } else if (call.name === "filter_projects" && "technology" in args && typeof args.technology === "string"
          && args.technology.length <= 80 && normalized(args.technology)) {
          const technology = normalized(args.technology);
          const projects = exhibits.filter(item => item.room === "innovation" && !item.experience && technologies(item).some(tag => normalized(tag) === technology));
          const ids = projects.map(item => item.id);
          const displayed = projects.slice(0, 6);
          for (const project of displayed) known.set(project.id, project);
          plan.filter = { technology: args.technology.trim(), ids };
          if (ids.length) {
            highlight(ids);
            destination({ section: "innovation" }, 1);
          }
          result = { matches: displayed.map(brief), count: projects.length };
        }
      }
    } catch {
      // Malformed arguments produce a tool error without changing the plan.
    }
    return { type: "function_call_output", call_id: call.call_id, output: JSON.stringify(result) };
  });
  return { plan, known, outputs };
}
