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
      <p role="status" className={styles.coverage}>
        <strong>{currentResult.coverage === undefined ? "N/A" : Math.round(currentResult.coverage * 100) + "%"}</strong>
        {" "}documented coverage ({currentResult.documented}/{currentResult.requirements.length})
      </p>
      <ul aria-label="Coverage by category">
        {currentResult.categories.map(({ category, documented, total }) => <li key={category}>
          {category} <strong>{total ? Math.round(documented / total * 100) + "%" : "N/A"}</strong> {total ? "(" + documented + "/" + total + ")" : ""}
        </li>)}
      </ul>
      <h3>Matched skills</h3>
      <p>{currentResult.matchedSkills.join(" · ") || "None documented."}</p>
      <h3>Missing or unverified skills</h3>
      <p>{currentResult.missingSkills.join(" · ") || "None listed."}</p>
      {(["Experience", "Responsibilities"] as const).map(category => {
        const gaps = currentResult.requirements.filter(row => row.category === category && row.status !== "Documented");
        return gaps.length > 0 && <section key={category}>
          <h3>{category === "Experience" ? "Experience gaps" : "Responsibilities to verify"}</h3>
          <ul>{gaps.map(row => <li key={row.text}>{row.text}{row.status === "Partial" ? " (partial evidence)" : ""}</li>)}</ul>
        </section>;
      })}
      <h3>Relevant exhibit evidence</h3>
      {currentResult.relevant.length ? <ul className={styles.requirements}>{currentResult.relevant.map(({ exhibit }) =>
        <li key={exhibit.id}>{exhibitLink(exhibit)} <q>{currentResult.supporting.get(exhibit.id)?.excerpt}</q></li>)}</ul>
        : <p>No supporting exhibits found.</p>}
      <details onToggle={event => setExplain(event.currentTarget.open)}>
        <summary>Advanced Analysis</summary>
        {explain && <>
          <p>Coverage counts fully documented requirements. Qualifying experience and proficiency require separate evidence.</p>
          <p>Text similarity ranks published exhibits from 0 to 1 using cosine similarity. It measures word overlap and carries no hiring probability.
            Evidence above comes from public exhibit text and technology fields.</p>
          <p>TF-IDF across {currentResult.documentCount} exhibits, IDF = ln((1 + exhibits) / (1 + exhibits containing the term)) + 1.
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
