"use client";

import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
import { inspectProjectQuestion, projectQuestionLimit, projectSearch, projectSelect, searchCatalogue, validateProjectFilter, type ProjectFilter } from "@/lib/project-search";
import type { Exhibit } from "./layout";
import styles from "./job-matcher.module.css";
import searchStyles from "./project-search.module.css";

export default function ProjectSearch({ exhibits, published, onVisit }: {
  exhibits: Exhibit[];
  published: boolean;
  onVisit?: (ids: string[], inspect: boolean) => void;
}) {
  const input = useId();
  const [question, setQuestion] = useState("");
  const [entry, setEntry] = useState<{ question: string; filter: ProjectFilter; usage: number }>();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [explain, setExplain] = useState(false);
  const request = useRef<AbortController | null>(null);
  const catalogue = useMemo(() => searchCatalogue(exhibits), [exhibits]);
  const result = useMemo(() => entry && published ? projectSearch(catalogue, entry.filter) : undefined, [entry, catalogue, published]);
  useEffect(() => () => request.current?.abort(), []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (request.current) return;
    setError("");
    setEntry(undefined);
    const parsed = inspectProjectQuestion(question, catalogue.terms);
    if (parsed.kind === "ready") {
      setEntry({ question, filter: parsed.filter, usage: 0 });
      return;
    }
    if (parsed.kind !== "interpret") {
      setError(parsed.message);
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    try {
      const response = await fetch("/api/assistant", { method: "POST", signal: controller.signal,
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode: "interpret-project-search", question }) });
      const body = await response.json();
      if (controller.signal.aborted) return;
      if (!response.ok || !validateProjectFilter(body.filter, catalogue.terms)) {
        setError(typeof body.error === "string" ? body.error : "Try naming the technologies or topics you want to search for.");
        return;
      }
      setEntry({ question, filter: body.filter, usage: body.usage?.requests === 1 ? 1 : 0 });
    } catch {
      if (!controller.signal.aborted) setError("Search interpretation is unavailable. Try naming a technology directly.");
    } finally {
      if (request.current === controller) {
        request.current = null;
        setPending(false);
      }
    }
  }

  function visit(ids: string[], inspect: boolean, label: string) {
    if (onVisit) return <button type="button" onClick={() => onVisit(ids, inspect)}>{label}</button>;
    const marks = ids.join(",");
    if (!inspect && marks.length > 1500) return null;
    return <Link prefetch={false} href={{ pathname: "/", query: { view: "3d", gallery: "innovation", exhibit: ids[0],
      guide: inspect ? "1" : "wall", ...(inspect ? {} : { marks }) } }}>{label}</Link>;
  }

  if (!published) return <p className={styles.unavailable} role="status">Published projects are temporarily unavailable.</p>;
  return <div className={styles.matcher}>
    <form onSubmit={submit}>
      <label htmlFor={input}>Ask about published projects</label>
      <textarea id={input} rows={2} value={question} disabled={pending} placeholder="Show me all Python projects"
        onChange={event => {
          setQuestion(event.target.value.slice(0, projectQuestionLimit + 1));
          setEntry(undefined);
          setError("");
        }} />
      <p>Search by technology or topic. Use AND to require all criteria or OR to match any.</p>
      <button type="submit" disabled={pending}>Search projects</button>
    </form>
    {pending && <p role="status">Interpreting the project question…</p>}
    {error && <p role="alert">{error}</p>}
    {entry && !result && <p role="status">The published catalogue changed. Submit your question again.</p>}
    {entry && result && <section className={styles.results} aria-label="Project search result">
      <p className={searchStyles.question}><strong>Question</strong> {entry.question}</p>
      <p role="status"><strong>{result.matches.length}</strong> matching {result.matches.length === 1 ? "project" : "projects"}</p>
      <p>{result.explanation}</p>
      <p>{entry.usage ? "AI interpreted this wording. Results were filtered in the browser." : "The browser interpreted and filtered this search locally."}</p>
      {result.matches.length > 0 ? <>
        {visit(result.matches.map(project => project.id), false, "Guide me to the matching projects")}
        <ul className={searchStyles.matches}>{result.matches.map(project => <li key={project.id}>
          {visit([project.id], true, project.title)}
          <p>{project.summary || project.copy}</p>
        </li>)}</ul>
      </> : <p>Try a different technology or use OR to broaden your search.</p>}
      <details onToggle={event => setExplain(event.currentTarget.open)}>
        <summary>View parameterized SQL</summary>
        {explain && <>
          <p>This PostgreSQL query describes the equivalent read-only filter. The browser searches published Supabase records already loaded for this page. The displayed SQL is never sent to the database.</p>
          <pre className={searchStyles.sql} tabIndex={0} aria-label="Read-only SQL example"><code>{projectSelect}</code></pre>
          <p>Bound parameters</p>
          <pre className={searchStyles.sql} tabIndex={0} aria-label="SQL parameter values"><code>{"$1 (filters) = " + JSON.stringify(result.bindings[0], null, 2) + "\n$2 (match all) = " + result.bindings[1]}</code></pre>
        </>}
      </details>
    </section>}
  </div>;
}
