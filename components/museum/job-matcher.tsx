"use client";

import Link from "next/link";
import { useId, useState, type FormEvent } from "react";
import { jobDescriptionLimit, matchJob } from "@/lib/job-matcher";
import type { Exhibit } from "./layout";
import styles from "./job-matcher.module.css";

export default function JobMatcher({ exhibits, onEvidence }: { exhibits: Exhibit[]; onEvidence?: (id: string) => void }) {
  const id = useId();
  const [description, setDescription] = useState("");
  const [submitted, setSubmitted] = useState<Exhibit[]>();
  const [result, setResult] = useState<ReturnType<typeof matchJob>>();
  const [error, setError] = useState("");
  const [explain, setExplain] = useState(false);
  const currentResult = submitted === exhibits ? result : undefined;

  function analyze(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setResult(undefined);
    if (!description.trim()) {
      setError("Paste a job description to compare it with the portfolio.");
      return;
    }
    if (description.length > jobDescriptionLimit) {
      setError("Shorten the job description to 12,000 characters or fewer.");
      return;
    }
    let match: ReturnType<typeof matchJob>;
    try {
      match = matchJob(description, exhibits);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "The job description could not be analyzed.");
      return;
    }
    if (!match.requirements.length) {
      setError("Include specific skills, responsibilities, or qualifications to compare.");
      return;
    }
    setSubmitted(exhibits);
    setResult(match);
  }

  function exhibitLink(exhibit: Exhibit) {
    return onEvidence
      ? <button type="button" onClick={() => onEvidence(exhibit.id)}>{exhibit.title} <span aria-hidden="true">↗</span></button>
      : <Link prefetch={false} href={{ pathname: "/", query: {
        view: "3d", gallery: exhibit.room, exhibit: exhibit.id, guide: "1",
      } }}>{exhibit.title} <span aria-hidden="true">↗</span></Link>;
  }

  return <div className={styles.matcher}>
    <form onSubmit={analyze}>
      <label htmlFor={id}>Job description</label>
      <textarea id={id} rows={6} value={description} aria-describedby={id + "-limit"} onChange={event => {
        const value = event.target.value;
        setDescription(value.length > jobDescriptionLimit ? value.slice(0, jobDescriptionLimit + 1) : value);
        setResult(undefined);
        setError("");
      }} placeholder="Paste the requirements and responsibilities here." />
      <p id={id + "-limit"}>Up to 12,000 characters. Your text stays in this browser.</p>
      <button type="submit">Analyze requirements</button>
    </form>
    {error && <p role="alert">{error}</p>}
    {result && !currentResult && <p role="status">Portfolio records changed. Analyze again for updated evidence.</p>}
    {currentResult && <section className={styles.results} aria-label="Job description match">
      <p role="status" className={styles.coverage}><strong>{Math.round(currentResult.coverage * 100)}%</strong> documented requirement coverage</p>
      <p>{currentResult.documented} of {currentResult.requirements.length} extracted requirements have full portfolio evidence.
        Partial matches earn no coverage credit.</p>
      <h3>Matched skills</h3>
      <p>{currentResult.matchedSkills.join(" · ") || "No skills found in the published evidence."}</p>
      <h3>Relevant projects and certifications</h3>
      {currentResult.relevant.length ? <ul>{currentResult.relevant.map(({ exhibit, cosine }) =>
        <li key={exhibit.id}>{exhibitLink(exhibit)} <small>{exhibit.room === "achievement" ? "Certification" : "Project"} · cosine {cosine.toFixed(3)}</small></li>)}</ul>
        : <p>No projects or certifications support the extracted requirements.</p>}
      {(["Documented", "Partial", "Unverified"] as const).map(status => {
        const rows = currentResult.requirements.filter(item => item.status === status);
        return <section key={status}>
          <h3>{status === "Partial" ? "Partially matched requirements" : status === "Unverified" ? "Missing or unverified requirements" : "Documented requirements"} ({rows.length})</h3>
          {!!rows.length && <ul className={styles.requirements}>{rows.map(row => <li key={row.text}>
            <strong>{row.text}</strong>
            {!!row.unverified.length && <p>Unverified terms: {row.unverified.join(", ")}</p>}
            {row.qualification && <p>Requested level, scope, or eligibility needs separate verification.</p>}
            {row.evidence.length ? <ul>{[...new Map(row.evidence.map(entry => [
              entry.exhibit.id + "\0" + entry.excerpt, entry,
            ])).values()].map(entry => <li key={entry.exhibit.id + entry.excerpt}>
              {exhibitLink(entry.exhibit)} <q>{entry.excerpt}</q>
            </li>)}</ul> : <p>No direct evidence in the published portfolio.</p>}
          </li>)}</ul>}
        </section>;
      })}
      <details onToggle={event => setExplain(event.currentTarget.open)}>
        <summary>Why this score?</summary>
        {explain && <>
          <p>Coverage counts fully evidenced clauses after splitting the pasted text into requirements.
            Adjacent concepts and qualifying experience can require separate evidence.</p>
          <p>Text similarity ranks published exhibits from 0 to 1 using cosine similarity. It measures word overlap and carries no hiring probability.
            Evidence above comes from public exhibit text and technology fields.</p>
          <p>Across {currentResult.documentCount} exhibits, IDF = ln((1 + exhibits) / (1 + exhibits containing the term)) + 1.
            Weight = (1 + ln(term count)) × IDF. Cosine = dot product ÷ product of vector lengths.</p>
          <h4>Extracted terms and job description weights</h4>
          <div className={styles.table} tabIndex={0} role="region" aria-label="Term weights">
            <table><thead><tr><th scope="col">Term</th><th scope="col">Count</th><th scope="col">Exhibits</th><th scope="col">IDF</th><th scope="col">Weight</th></tr></thead>
              <tbody>{currentResult.terms.map(({ term, count, frequency, idf, weight }) =>
                <tr key={term}><th scope="row">{term}</th><td>{count}</td><td>{frequency}</td><td>{idf.toFixed(3)}</td><td>{weight.toFixed(3)}</td></tr>)}</tbody>
            </table>
          </div>
          <h4>Cosine similarity by exhibit</h4>
          <ul>{currentResult.similarities.map(({ exhibit, cosine, shared }) => {
            const evidence = currentResult.supporting.get(exhibit.id);
            return <li key={exhibit.id}>
              {exhibit.title} <strong>{cosine.toFixed(3)}</strong>
              {(shared.length > 0 || evidence) && <details><summary>Shared terms and exhibit evidence</summary>
                {!!shared.length && <p>{shared.map(({ term, weight }) => term + " " + weight.toFixed(3)).join(" · ")}</p>}
                {evidence && <p>{exhibitLink(exhibit)} <q>{evidence.excerpt}</q></p>}
              </details>}
            </li>;
          })}</ul>
        </>}
      </details>
    </section>}
  </div>;
}
