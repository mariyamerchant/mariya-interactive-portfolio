import type { Exhibit } from "@/components/museum/layout";

export const jobDescriptionLimit = 12_000;
const requirementLimit = 120;

const aliases: Record<string, string[]> = {
  ETL: ["extract transform load", "elt"],
  "Data pipelines": ["data pipeline", "data ingestion"],
  "Data modeling": ["data modelling", "schema design"],
  "Data warehousing": ["data warehouse", "data warehouses"],
  "Data quality": ["data validation", "data quality checks"],
  "Data governance": [],
  "Apache Airflow": ["airflow"],
  "Apache Spark": ["spark"],
  PySpark: ["py spark"],
  "Apache Kafka": ["kafka"],
  Databricks: [],
  Snowflake: [],
  BigQuery: ["big query"],
  Redshift: ["amazon redshift"],
  dbt: [],
  GCP: ["google cloud platform", "google cloud"],
  Azure: ["microsoft azure"],
  Java: [],
  Scala: [],
  JavaScript: ["js"],
  TypeScript: [],
  Spring: ["spring boot", "spring framework"],
  PostgreSQL: ["postgres"],
  MySQL: [],
  SQLite: [],
  MongoDB: [],
  NoSQL: [],
  Docker: [],
  Kubernetes: ["k8s"],
  Linux: [],
  Django: [],
  Flask: [],
  FastAPI: ["fast api"],
  pandas: [],
  NumPy: [],
  Tableau: [],
  TensorFlow: [],
  PyTorch: [],
  Statistics: ["statistical analysis"],
  "Deep learning": [],
  NLP: ["natural language processing"],
  "Feature engineering": [],
  "Model evaluation": ["evaluate models", "evaluate machine learning models"],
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
    ...(exhibit.sections?.filter(section => section.title === "Technologies" || section.title === "Features" || section.title === "Responsibilities")
      .flatMap(section => section.items) ?? [])].filter((value): value is string => Boolean(value?.trim())))];
}

const categories = ["Required skills", "Preferred skills", "Responsibilities", "Experience"] as const;
type Category = typeof categories[number];
const headings: [Category | "Ignore", RegExp][] = [
  ["Preferred skills", /^(?:nice to have|bonus|desirable|preferred(?: (?:skills|qualifications|requirements))?|good to have)$/i],
  ["Responsibilities", /^(?:(?:key |primary |job |role |main )?responsibilities|duties|what you(?:'ll| will) do)$/i],
  ["Required skills", /^(?:technical skills|required skills|required qualifications|minimum qualifications|basic qualifications|essential skills|(?:job |technical |minimum )?requirements|qualifications|what you(?:'ll| will) need|what you bring|must haves?|skills)$/i],
  ["Experience", /^(?:professional experience|work experience|experience)$/i],
  ["Ignore", /^(?:compensation(?: and benefits)?|employee benefits|benefits|perks|salary|about us|about the role|about the company|company overview|location|job title|employment type|job type|work arrangement|work location|schedule|how to apply|equal opportunity)$/i],
];

function requirements(description: string) {
  let category: Category | "Ignore" = "Required skills";
  return description.split(/\r?\n|[;•●▪]|[.!?](?=\s|$)/).flatMap(raw => {
    let text = raw.replace(/^\s*(?:[-*–—]+\s*|\d+[.)]\s+)/, "").trim();
    const heading = /^([^:]{1,60}):\s*(.*)$/.exec(text);
    const label = heading?.[1] ?? text;
    const section = headings.find(([, pattern]) => pattern.test(label));
    if (section) {
      if (section[0] === "Ignore") {
        if (!heading?.[2] || /^(?:benefits|perks|about|how to apply)/i.test(label)) category = "Ignore";
        return [];
      }
      category = section[0];
      text = heading?.[2] ?? "";
    }
    if (!text || category === "Ignore" || /^(?:salary|benefits?|location|insurance|medical|dental|vision|paid time off|paid leave|employment|job title|work authorization|full.time|part.time|remote|hybrid|apply|equal opportunity)\b/i.test(text)
      || /^(?:we(?:'re| are) (?:hiring|seeking|looking)|join our team|the ideal candidate will have a passion)\b/i.test(text)) return [];
    const preferred = /\b(?:preferred|nice to have|a plus|desirable|bonus)\b/i.test(text);
    return [{ text, category: preferred && category !== "Responsibilities" ? "Preferred skills" as const : category }];
  });
}

const experiencePattern = /\b(?:(\d+(?:\.\d+)?)\s*\+?\s*(?:[-–]\s*\d+\s*)?(?:years?|yrs?)|professional experience|industry experience|work experience|production experience|commercial experience)\b/i;
const levelPattern = /\b(expert(?:ise)?|advanced|senior|proficien(?:t|cy)|fluency|fluent|strong command)\b/i;
const action = /\b(build|develop|design|maintain|implement|create|deploy|manage|analy[sz]e|evaluate|monitor|optimi[sz]e|automate|test|train|clean|transform|document|write)(?:s|ed|ing)?\b/i;
const actionForms: Record<string, RegExp> = {
  build: /\b(build(?:s|ing)?|built)\b/i,
  write: /\b(writ(?:e|es|ing|ten)|wrote)\b/i,
  analyze: /\banaly[sz](?:e[sd]?|ing)\b/i,
};

function documentedDuration(exhibits: Exhibit[]) {
  const now = Date.now();
  const dates = exhibits.flatMap(({ experience }) => {
    if (!experience) return [];
    const start = Date.parse(experience.startedOn);
    const end = Math.min(now, experience.endedOn ? Date.parse(experience.endedOn) : now);
    return Number.isFinite(start) && end >= start ? [{ start, end }] : [];
  }).sort((a, b) => a.start - b.start);
  let total = 0, end = -Infinity;
  for (const entry of dates) {
    total += Math.max(0, entry.end - Math.max(end, entry.start));
    end = Math.max(end, entry.end);
  }
  return { count: dates.length, years: total / (365.2425 * 24 * 60 * 60 * 1000) };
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

  function checksIn(fragment: string) {
    const value = phrase(fragment);
    const matches = definitions.flatMap(([label, variants]) => {
      const form = [...variants].filter(variant => contains(value, variant)).sort((a, b) => b.length - a.length)[0];
      return form ? [{ label, variants: [...variants], form }] : [];
    });
    const known = matches.filter(item =>
      !matches.some(other => other.form !== item.form && contains(other.form, item.form)));
    const technical = fragment.match(/\b(?:[A-Z]{2,}[\w+#.]*|[A-Z][a-z]+[A-Z][\w+#.]*|[A-Za-z][+#]+(?!\w))/g)
      ?.filter(term => !/^(?:AND|OR|JD|HR|EOE|US|UK|INR|USD|PTO|PM|AM|CTC|IST|LPA|GPA|KPI|BA|BS|MS)$/i.test(term)
        && !matches.some(match => contains(match.form, phrase(term))));
    return [...known, ...[...new Set(technical)].map(label => ({ label, variants: [phrase(label)], form: phrase(label) }))];
  }

  type Check = ReturnType<typeof checksIn>[number];

  function splitOutsideParentheses(text: string, separator: RegExp) {
    const segments: string[] = [];
    let depth = 0, offset = 0;
    for (const token of text.matchAll(new RegExp("[()]|" + separator.source, "gi"))) {
      if (token[0] === "(") depth++;
      else if (token[0] === ")") depth = Math.max(0, depth - 1);
      else if (!depth) {
        segments.push(text.slice(offset, token.index));
        offset = token.index + token[0].length;
      }
    }
    return [...segments, text.slice(offset)];
  }

  function extractGroups(text: string): Check[][] {
    const and = /\s+and\s+(?!\/)/;
    const or = /\s+(?:and\/or|or)\s+|\s+\/\s+/;
    const value = text.trim().replace(/^either\s+/i, "");
    const pairs = [...value.matchAll(/[()]/g)];
    if (value.startsWith("(") && value.endsWith(")") && pairs.length === 2) return extractGroups(value.slice(1, -1));

    // A one-of marker binds its list more tightly than the surrounding conjunction.
    const oneOf = /\bone of\b/i.exec(value);
    if (oneOf && !value.slice(0, oneOf.index).includes("(")) {
      const prefix = value.slice(0, oneOf.index).replace(/(?:,|\band)\s*$/i, "");
      const [choices, ...rest] = splitOutsideParentheses(value.slice(oneOf.index + oneOf[0].length), and);
      const options = choices.split(/\s*,\s*|\s+or\s+|\s*\/\s*/i).flatMap(checksIn);
      return [...extractGroups(prefix), ...(options.length ? [options] : []), ...rest.flatMap(extractGroups)];
    }

    const disjunction = splitOutsideParentheses(value, or);
    if (disjunction.length > 1) {
      const options = disjunction.map(option => {
        // An Oxford comma ahead of "or" enumerates alternatives.
        if (!and.test(option) && !option.includes("(") && option.includes(",")) {
          const checks = option.split(",").flatMap(checksIn);
          return checks.length ? [checks] : [];
        }
        return extractGroups(option);
      }).filter(group => group.length);
      if (!options.length) return [];
      // Distribute OR over AND, keeping each required condition independently scoreable.
      return options.reduce((combined, option) => {
        if (combined.length * option.length > requirementLimit) throw new Error("Simplify the combined alternatives in this requirement.");
        return combined.flatMap(left => option.map(right => [...left, ...right]));
      });
    }
    const conjunction = splitOutsideParentheses(value, /\s*,\s*|\s+and\s+(?!\/)/);
    if (conjunction.length > 1) return conjunction.flatMap(extractGroups);
    return checksIn(value).map(check => [check]);
  }

  const requirementMap = new Map<string, {
    text: string; category: Category; status: "Documented" | "Partial" | "Unverified"; evidence: Evidence[]; unverified: string[];
  }>();
  function put(category: Category, label: string, evidence: Evidence[], full: boolean, missing: string[] = []) {
    const key = [category, phrase(label)].join("|");
    if (requirementMap.has(key)) return;
    requirementMap.set(key, { text: label, category, evidence,
      status: full ? "Documented" : evidence.length ? "Partial" : "Unverified", unverified: missing });
  }

  for (const { text, category } of clauses) {
    const experience = experiencePattern.exec(text);
    const level = levelPattern.exec(text);
    const verb = category === "Responsibilities" ? action.exec(text)?.[1]?.toLowerCase().replace("analyse", "analyze") : undefined;
    const recognized = extractGroups(text).map(checks =>
      [...new Map(checks.map(check => [phrase(check.label), check])).values()].map(check => ({
        ...check, evidence: evidenceFor(check.label, check.variants),
      })),
    );
    for (const terms of recognized) {
      const label = terms.map(check => check.label).sort().join(" or ");
      const evidence = terms.flatMap(check => check.evidence);
      if (category === "Responsibilities") {
        if (!verb) continue;
        const forms = actionForms[verb] ?? new RegExp("\\b" + verb.replace(/e$/, "") + "(?:e|es|ed|ing|s)?\\b", "i");
        const direct = documents.flatMap(({ exhibit, fields }) => {
          const match = fields.find(field => forms.test(field.text) && terms.some(term =>
            term.variants.some(variant => contains(field.normalized, variant))));
          return match ? [{ exhibit, excerpt: match.text, term: label }] : [];
        });
        put(category, verb[0].toUpperCase() + verb.slice(1) + " " + label, direct.length ? direct : evidence, direct.length > 0,
          direct.length ? [] : [label]);
      } else {
        const full = evidence.length > 0;
        put(category === "Experience" ? "Required skills" : category, label, evidence, full, full ? [] : [label]);
      }
    }

    if (experience || category === "Experience") {
      const qualified = recognized.map(terms => terms.flatMap(term => term.evidence.filter(entry => entry.exhibit.experience)));
      const allRoles = exhibits.filter(exhibit => exhibit.experience);
      const ranges = recognized.length
        ? recognized.map(terms => terms.map(term => documentedDuration(term.evidence.map(entry => entry.exhibit)))
          .reduce((best, current) => current.years > best.years || !best.count ? current : best))
        : [documentedDuration(allRoles)];
      const years = Number(experience?.[1] ?? 0);
      const minimum = ranges.every(range => range.count > 0 && range.years >= years);
      const specialScope = /\b(?:production|commercial|industry|leadership|senior|full.time|paid)\b/i.test(text)
        || !recognized.length && /\bexperience\s+(?:in|with|as|of)\b/i.test(text);
      const evidence = recognized.length ? qualified.flat()
        : allRoles.map(exhibit => ({ exhibit, excerpt: exhibit.facts?.filter(Boolean).join(" · ") ?? "", term: "" }));
      const subject = recognized.map(terms => terms.map(term => term.label).sort().join(" or ")).sort().join(" and ");
      const label = specialScope ? text : years ? years + "+ years of " + (subject || "professional experience")
        : subject ? "Professional experience with " + subject : "Professional experience";
      put("Experience", label, evidence, minimum && !specialScope);
    }
    if (level && recognized.length && category !== "Responsibilities") {
      for (const terms of recognized) {
        const levelLabel = /^(?:proficien|strong command)/i.test(level[1]) ? "Proficiency"
          : /^(?:expert|senior)/i.test(level[1]) ? "Expert level" : /^(?:fluen)/i.test(level[1]) ? "Fluency" : "Advanced level";
        const base = terms.map(term => term.label).sort().join(" or ");
        const evidence = terms.flatMap(term => term.evidence);
        const qualifier = levelLabel === "Proficiency" ? /\bproficien(?:t|cy)\b|\bstrong command\b/i
          : levelLabel === "Expert level" ? /\bexpert(?:ise)?\b/i
          : levelLabel === "Fluency" ? /\bfluen(?:t|cy)\b/i : /\badvanced\b/i;
        const explicit = evidence.filter(entry => qualifier.test(entry.excerpt));
        put(category === "Preferred skills" ? category : "Required skills", levelLabel + " in " + base,
          explicit.length ? explicit : evidence, explicit.length > 0, explicit.length ? [] : [levelLabel + " in " + base]);
      }
    }
  }
  const results = [...requirementMap.values()];

  const frequency = new Map<string, number>();
  for (const doc of documents) for (const term of new Set(doc.words)) frequency.set(term, (frequency.get(term) ?? 0) + 1);
  const idf = (term: string) => Math.log((1 + documents.length) / (1 + (frequency.get(term) ?? 0))) + 1;
  const query = weights(tokens(clauses.map(clause => clause.text).join(" ")).filter(term => !stop.has(term)), idf);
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
    requirements: results, documented, coverage: results.length ? documented / results.length : undefined,
    categories: categories.map(category => {
      const entries = results.filter(item => item.category === category);
      return { category, total: entries.length, documented: entries.filter(item => item.status === "Documented").length };
    }),
    missingSkills: [...new Set(results.filter(item => item.category === "Required skills" || item.category === "Preferred skills").flatMap(item => item.unverified))],
    matchedSkills: definitions.map(([label]) => label).filter(label => results.some(item => item.evidence.some(entry => entry.term === label))),
    relevant: similarities.filter(({ exhibit }) => supporting.has(exhibit.id)),
    similarities, supporting, documentCount: documents.length,
    terms: [...query].map(([term, entry]) => ({ term, ...entry, idf: idf(term), frequency: frequency.get(term) ?? 0 }))
      .sort((a, b) => b.weight - a.weight || a.term.localeCompare(b.term)),
  };
}
