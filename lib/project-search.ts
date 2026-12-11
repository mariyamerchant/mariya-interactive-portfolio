import type { Exhibit } from "@/components/museum/layout";

export const projectQuestionLimit = 300;

type Term = { id: string; label: string; aliases: string[]; field: "tags" | "topic" };
const known: Term[] = [
  { id: "python", label: "Python", aliases: ["python", "python3", "python 3"], field: "tags" },
  { id: "power-bi", label: "Power BI", aliases: ["power bi", "powerbi", "microsoft power bi"], field: "tags" },
  { id: "sql", label: "SQL", aliases: ["sql", "structured query language"], field: "tags" },
  { id: "postgresql", label: "PostgreSQL", aliases: ["postgresql", "postgres", "postgre sql"], field: "tags" },
  { id: "tableau", label: "Tableau", aliases: ["tableau"], field: "tags" },
  { id: "databases", label: "Databases", aliases: ["database", "databases", "dbms", "database management", "sql", "sqlite", "postgresql", "postgres", "mysql", "mongodb", "supabase"], field: "topic" },
  { id: "analytics", label: "Data analytics", aliases: ["data analytics", "data analysis", "analytics", "exploratory data analysis", "eda", "business intelligence", "power bi", "powerbi", "dashboard", "dashboards"], field: "topic" },
  { id: "machine-learning", label: "Machine learning", aliases: ["machine learning", "ml", "artificial intelligence", "ai"], field: "topic" },
];

export type ProjectFilter = { ids: string[]; mode: "all" | "any" };

function normalize(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9+#]+/g, " ").trim();
}

function includesPhrase(text: string, phrase: string) {
  return (" " + text + " ").includes(" " + phrase + " ");
}

export function searchCatalogue(exhibits: Exhibit[]) {
  const projects = exhibits.filter(item => item.room === "innovation" && !item.tool && !item.experience);
  const terms = [...known];
  const claimed = new Set(known.filter(term => term.field === "tags").flatMap(term => term.aliases));
  for (const project of projects) for (const tag of project.projectSearch?.tags ?? []) {
    const value = normalize(tag);
    if (!value || value.length > 65 || claimed.has(value)) continue;
    claimed.add(value);
    terms.push({ id: "tag:" + value, label: tag, aliases: [value], field: "tags" });
  }
  return { projects, terms };
}

const blocked = /\b(?:drop|insert|update|delete|truncate|alter|create|grant|revoke|execute|copy|merge|vacuum)\b|\b(?:select\b[\s\S]+\bfrom|union\s+(?:all\s+)?select|private|workspace|auth|admins?|administrative|passwords?|drafts?|unpublished|credentials?|tokens?)\b|(?:;|--|\/\*|\*\/|\b(?:pg_catalog|information_schema|auth|storage)\s*\.)/i;
const projectIntent = /\b(?:projects?|portfolio|work|built|builds|demos?)\b/i;
const filler = new Set("a an the all any both me mariya merchant her some please could can you what which show find list give get see look search filter display for tell about do does did have has projects project portfolio work built build builds demos demo by with in of based on that those they she uses use using used involving involve involves related to featuring feature features include includes including is are matching technology technologies tool tools published".split(" "));

export function inspectProjectQuestion(question: string, terms: Term[]) {
  if (!question.trim()) return { kind: "invalid", message: "Enter a question about published projects." } as const;
  if (question.length > projectQuestionLimit) return { kind: "invalid", message: "Use 300 characters or fewer." } as const;
  if (blocked.test(question)) return { kind: "blocked", message: "Search accepts read-only questions about published projects." } as const;
  if (/\b(?:not|without|except|exclude|excluding|before|after|latest|oldest|first|last|top|sort|between|only|since)\b/i.test(question)) {
    return { kind: "invalid", message: "Search supports technology and topic filters. Rephrase without exclusions, ranking or dates." } as const;
  }
  const text = normalize(question).replace(/\bmariya s\b/g, "mariya");
  if (/\b(?:research|certificates?|certifications?|education|blogs?|articles?|profile|contacts?|users?)\b/.test(text)) {
    return { kind: "invalid", message: "This search covers published projects. Try a project technology or topic." } as const;
  }
  if (/\band\b/.test(text) && /\bor\b/.test(text)) {
    return { kind: "invalid", message: "Use either AND for all criteria or OR for any criteria in one search." } as const;
  }
  // Topic synonyms can match records without changing what the visitor asked for.
  const queryTerms = (term: Term) => term.id === "databases" ? term.aliases.slice(0, 4)
    : term.id === "analytics" ? term.aliases.slice(0, 6) : term.aliases;
  const matches = terms.flatMap(term => queryTerms(term).filter(alias => includesPhrase(text, alias))
    .map(alias => ({ term, alias }))).sort((a, b) => b.alias.length - a.alias.length);
  let remainder = text;
  const ids = new Set<string>();
  for (const { term, alias } of matches) {
    if (!includesPhrase(remainder, alias)) continue;
    ids.add(term.id);
    remainder = (" " + remainder + " ").replaceAll(" " + alias + " ", " ").trim();
  }
  const residual = remainder.split(" ").filter(word => word && word !== "and" && word !== "or" && !filler.has(word));
  if (ids.size > 5) return { kind: "invalid", message: "Search for up to five technologies or topics at once." } as const;
  if (/\b(?:and|or)\s*$/i.test(text) || (residual.length && ids.size)) {
    return { kind: "invalid", message: "Part of the request is unclear. Try explicit technologies such as Python and SQLite." } as const;
  }
  if (!residual.length && (ids.size || projectIntent.test(text))) {
    return { kind: "ready", filter: { ids: [...ids], mode: /\bor\b/.test(text) ? "any" : "all" } as ProjectFilter } as const;
  }
  if (projectIntent.test(text) && residual.length >= 3) return { kind: "interpret" } as const;
  return { kind: "invalid", message: "Try a published project topic such as databases, data analytics, or a named technology." } as const;
}

export function validateProjectFilter(value: unknown, terms: Term[]): value is ProjectFilter {
  if (!value || typeof value !== "object" || Object.keys(value).length !== 2 || !("ids" in value) || !("mode" in value)) return false;
  return (value.mode === "all" || value.mode === "any") && Array.isArray(value.ids) && value.ids.length <= 5
    && new Set(value.ids).size === value.ids.length
    && value.ids.every(id => typeof id === "string" && terms.some(term => term.id === id));
}

function executeFilter(projects: Exhibit[], filters: Term[], mode: ProjectFilter["mode"]) {
  return projects.filter(project => {
    const tags = (project.projectSearch?.tags ?? []).map(normalize);
    const text = normalize((project.projectSearch?.text ?? []).join(" "));
    const matches = (term: Term) => term.aliases.some(alias => tags.includes(alias) || (term.field === "topic" && includesPhrase(text, alias)));
    return !filters.length || (mode === "all" ? filters.every(matches) : filters.some(matches));
  });
}

// Fixed PostgreSQL template. Bindings carry normalized aliases and condition types.
export const projectSelect = `WITH filters AS (
  SELECT f.field, f.aliases
  FROM jsonb_to_recordset($1::jsonb) AS f(field text, aliases jsonb)
), published_projects AS (
  SELECT p.*,
    ARRAY(
      SELECT trim(regexp_replace(lower(tag), '[^a-z0-9+#]+', ' ', 'g'))
      FROM unnest(coalesce(p.technology_stack, ARRAY[]::text[]) ||
        ARRAY(
          SELECT linked.tag
          FROM public.project_skills ps
          JOIN public.skills s ON s.profile_id = ps.profile_id AND s.id = ps.skill_id
          CROSS JOIN LATERAL (VALUES (s.name), (s.slug)) AS linked(tag)
          WHERE ps.profile_id = p.profile_id AND ps.project_id = p.id
            AND s.published_at <= now()
        )) AS tags(tag)
    ) AS tags,
    ' ' || trim(regexp_replace(lower(concat_ws(' ', p.title, p.summary, p.description)),
      '[^a-z0-9+#]+', ' ', 'g')) || ' ' AS searchable_text
  FROM public.projects p
  JOIN public.portfolio_site site ON site.profile_id = p.profile_id
  JOIN public.profiles profile ON profile.id = p.profile_id
  WHERE site.singleton AND p.published_at <= now() AND profile.published_at <= now()
)
SELECT p.slug, p.title, p.summary, p.technology_stack
FROM published_projects p
WHERE NOT EXISTS (SELECT 1 FROM filters)
   OR (SELECT count(*) FILTER (WHERE EXISTS (
         SELECT 1 FROM jsonb_array_elements_text(f.aliases) AS alias(value)
         WHERE alias.value = ANY(p.tags)
            OR (f.field = 'topic' AND strpos(p.searchable_text, ' ' || alias.value || ' ') > 0)
       )) >= CASE WHEN $2::boolean THEN count(*) ELSE 1 END
       FROM filters f)
ORDER BY p.sort_order, p.id;`;

export function projectSearch(catalogue: ReturnType<typeof searchCatalogue>, filter: ProjectFilter) {
  if (!validateProjectFilter(filter, catalogue.terms)) return;
  const filters = filter.ids.flatMap(id => catalogue.terms.filter(term => term.id === id));
  return {
    matches: executeFilter(catalogue.projects, filters, filter.mode),
    bindings: [filters.map(({ field, aliases }) => ({ field, aliases })), filter.mode === "all"] as const,
    explanation: filters.length
      ? "Finds published projects matching " + (filters.length > 1 ? (filter.mode === "all" ? "all of " : "any of ") : "")
        + filters.map(term => term.label).join(", ") + ". Technologies use project tags and linked skills. Topics can also match project descriptions."
      : "Lists all published projects in the public portfolio.",
  };
}
