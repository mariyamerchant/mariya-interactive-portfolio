import type { Exhibit } from "@/components/museum/layout";

export const jobDescriptionLimit = 12_000;
const requirementLimit = 120;

const aliases: Record<string, string[]> = {
  Python: ["python 3", "python3"],
  SQL: ["structured query language"],
  "Power BI": ["powerbi"],
  Excel: ["microsoft excel", "ms excel"],
  "Data analysis": ["data analytics", "analyze data", "analysing data"],
  "Exploratory data analysis": ["eda"],
  "Data visualization": ["data visualisation", "visualize data", "visualise data"],
  Dashboards: ["dashboard", "dashboard development", "build dashboards"],
  "Machine learning": ["ml"],
  "Artificial intelligence": ["ai"],
  "Generative AI": ["genai", "generative artificial intelligence"],
  "Large language models": ["llm", "llms", "large language model"],
  RAG: ["retrieval augmented generation"],
  "REST APIs": ["rest api", "restful api", "restful apis"],
  "Scikit-learn": ["scikit learn", "sklearn"],
  "A/B testing": ["ab testing", "a b tests"],
  "Software testing": ["software tests"],
  Git: ["git version control"],
  AWS: ["amazon web services"],
  "CI/CD": ["ci cd", "continuous integration continuous delivery"],
};
const stop = new Set("a an and are as at be by for from in is it of on or our that the their this to we will with you your role team work looking required preferred must should ability knowledge familiarity experience proficient proficiency strong excellent solid hands using use".split(" "));
const requirementFiller = new Set([...stop, "demonstrated", "practical", "working", "skills", "skill", "tools", "tool", "including", "such"]);

function tokens(value: string) {
  return (value.normalize("NFKD").toLowerCase().replace(/\p{M}/gu, "")
    .match(/[a-z0-9]+(?:[+#]+|(?:\.[a-z0-9]+)+)?/g) ?? []);
}

function phrase(value: string) {
  return tokens(value).join(" ");
}

function contains(value: string, term: string) {
  return (" " + value + " ").includes(" " + term + " ");
}

function documentFields(exhibit: Exhibit) {
  return [...new Set([exhibit.title, exhibit.summary, exhibit.copy,
    ...(exhibit.sections?.filter(section => section.title === "Technologies" || section.title === "Features")
      .flatMap(section => section.items) ?? [])].filter((value): value is string => Boolean(value?.trim())))];
}

function requirements(description: string) {
  // Preserve alternatives and compound requirements so they can be explained together.
  const seen = new Set<string>();
  return description.split(/\r?\n|[;•]|[.!?](?=\s|$)/)
    .map(line => line.replace(/^\s*(?:[-*–—]+\s*|\d+[.)]\s+)/, "").trim())
    .map(line => line.replace(/^(?:(?:job |key |technical )?requirements|qualifications|(?:key )?responsibilities|preferred|nice to have|required skills)\s*:\s*/i, ""))
    .filter(line => {
      const key = phrase(line);
      if (!key || seen.has(key) || !tokens(line).some(term => !stop.has(term))
        || /^(?:job title|role|about us|about the role|location|salary|benefits)\s*:/i.test(line)
        || /^(?:(?:we are|we re) (?:hiring|seeking|looking)|apply |equal opportunity)/.test(key)
        || /^(?:(?:key |job |technical )?requirements|qualifications|responsibilities|nice to have|preferred skills)$/.test(key)) return false;
      seen.add(key);
      return true;
    });
}

function weights(words: string[], idf: (term: string) => number) {
  const counts = new Map<string, number>();
  for (const word of words) counts.set(word, (counts.get(word) ?? 0) + 1);
  return new Map([...counts].map(([term, count]) => [term, { count, weight: (1 + Math.log(count)) * idf(term) }]));
}

type Evidence = { exhibit: Exhibit; excerpt: string; term: string };

export function matchJob(description: string, exhibits: Exhibit[]) {
  if (description.length > jobDescriptionLimit) throw new Error("The job description exceeds the length limit.");
  const clauses = requirements(description);
  if (clauses.length > requirementLimit) throw new Error("Include up to 120 requirement lines or sentences.");
  const documents = exhibits.filter(item => !item.tool && item.room !== "entrance" && item.room !== "exit"
    && item.id !== "biography").map(exhibit => {
    const fields = documentFields(exhibit).flatMap(text => text.split(/\r?\n|(?<=[.!?])\s+/).filter(Boolean))
      .map(text => ({ text, normalized: phrase(text) }));
    return { exhibit, fields, words: fields.flatMap(({ normalized }) => normalized.split(" ").filter(term => term && !stop.has(term))) };
  });
  const terms = new Map<string, Set<string>>();
  const labels = new Map<string, string>();
  const addTerm = (label: string, forms: string[]) => {
    if (!label.trim()) return;
    const key = phrase(label);
    if (!key || stop.has(key)) return;
    const knownLabel = labels.get(key) ?? label;
    const known = terms.get(knownLabel) ?? new Set<string>();
    for (const form of [label, ...forms]) {
      const value = phrase(form);
      if (value) {
        known.add(value);
        labels.set(value, knownLabel);
      }
    }
    terms.set(knownLabel, known);
  };
  for (const [label, forms] of Object.entries(aliases)) addTerm(label, forms);
  for (const { exhibit } of documents) {
    if (exhibit.room === "technology") addTerm(exhibit.title, []);
    for (const section of exhibit.sections ?? []) {
      if (section.title === "Technologies") for (const item of section.items) addTerm(item, []);
    }
  }
  const definitions = [...terms];
  const evidenceCache = new Map<string, Evidence[]>();
  function evidenceFor(label: string, variants: string[]) {
    const cached = evidenceCache.get(label);
    if (cached) return cached;
    const evidence = documents.flatMap(({ exhibit, fields }) => {
      const match = fields.find(field => variants.some(term => contains(field.normalized, term)));
      return match ? [{ exhibit, excerpt: match.text, term: label }] : [];
    });
    evidenceCache.set(label, evidence);
    return evidence;
  }

  const results = clauses.map(text => {
    const fragments = text.split(/,\s*|\s+and\s+/i);
    const alternatives = fragments.length === 1 && /\bor\b/i.test(text);
    const parts = alternatives ? text.split(/\s+or\s+/i) : fragments;
    const groups = parts.map(fragment => {
      const value = phrase(fragment);
      const found = definitions.flatMap(([label, variants]) => {
        const form = [...variants].filter(variant => contains(value, variant)).sort((a, b) => b.length - a.length)[0];
        return form ? [{ label, variants: [...variants], form }] : [];
      }).filter((entry, _, matches) => !matches.some(other => other.form !== entry.form && contains(other.form, entry.form)));
      if (found.length) {
        let remainder = value;
        const forms = found.flatMap(item => item.variants).sort((a, b) => b.length - a.length);
        for (const form of forms) remainder = (" " + remainder + " ").replaceAll(" " + form + " ", " ").trim();
        const extra = remainder.split(" ").filter(term => term && !requirementFiller.has(term)).join(" ");
        return extra ? [...found, { label: extra, variants: [extra], form: extra }] : found;
      }
      const reduced = value.replace(/^(?:(?:minimum of |at least )?\d+\s*(?:years?|yrs?)\s*(?:of )?)?(?:(?:demonstrated |hands on |professional |practical |prior |proven )?(?:experience|knowledge|familiarity|proficiency) (?:in|with|of) |ability to )/, "");
      if (!reduced || !reduced.split(" ").some(term => !stop.has(term))) return [];
      return [{ label: reduced, variants: [reduced], form: reduced }];
    });
    const unique = [...new Map(groups.flat().map(check => [check.label, check])).values()];
    const evidence = unique.flatMap(check => evidenceFor(check.label, check.variants));
    // A mention alone cannot establish tenure, level, accreditation or production experience.
    const qualification = /\b(?:(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|several|multiple)\s*\+?\s*(?:years?|yrs?)|senior|expert|advanced|enterprise|production|professional experience|certified|certification|accreditation|leadership|fluent|native)\b/i.test(text);
    const supported = new Set(evidence.map(item => item.term));
    // Mixed AND/OR clauses remain partial unless all extracted terms have evidence.
    const all = unique.length > 0 && (alternatives
      ? groups.some(group => group.length && group.every(check => supported.has(check.label))) : supported.size === unique.length);
    const status = all && !qualification ? "Documented" : evidence.length ? "Partial" : "Unverified";
    return { text, status, evidence, unverified: alternatives && all ? [] : unique.filter(item => !supported.has(item.label)).map(item => item.label),
      qualification };
  });

  const frequency = new Map<string, number>();
  for (const doc of documents) for (const term of new Set(doc.words)) frequency.set(term, (frequency.get(term) ?? 0) + 1);
  const idf = (term: string) => Math.log((1 + documents.length) / (1 + (frequency.get(term) ?? 0))) + 1;
  const query = weights(tokens(clauses.join(" ")).filter(term => !stop.has(term)), idf);
  const norm = (vector: ReturnType<typeof weights>) => Math.sqrt([...vector.values()].reduce((sum, entry) => sum + entry.weight ** 2, 0));
  const queryNorm = norm(query);
  const similarities = documents.map(({ exhibit, words }) => {
    const doc = weights(words, idf);
    const shared = [...query].flatMap(([term, entry]) => {
      const match = doc.get(term);
      return match ? [{ term, weight: match.weight, product: entry.weight * match.weight }] : [];
    }).sort((a, b) => b.product - a.product);
    const dot = shared.reduce((sum, match) => sum + match.product, 0);
    const denominator = queryNorm * norm(doc);
    return { exhibit, cosine: denominator ? Math.min(1, dot / denominator) : 0, shared };
  }).sort((a, b) => b.cosine - a.cosine || a.exhibit.title.localeCompare(b.exhibit.title));
  const documented = results.filter(item => item.status === "Documented").length;
  const supporting = new Map(results.flatMap(item => item.evidence.map(entry => [entry.exhibit.id, entry] as const)));
  return {
    requirements: results, documented, coverage: results.length ? documented / results.length : 0,
    matchedSkills: definitions.map(([label]) => label).filter(label => results.some(item => item.evidence.some(entry => entry.term === label))),
    relevant: similarities.filter(({ exhibit }) => supporting.has(exhibit.id) && (exhibit.room === "innovation" || exhibit.room === "achievement")),
    similarities, supporting, documentCount: documents.length,
    terms: [...query].map(([term, entry]) => ({ term, ...entry, idf: idf(term), frequency: frequency.get(term) ?? 0 }))
      .sort((a, b) => b.weight - a.weight || a.term.localeCompare(b.term)),
  };
}
