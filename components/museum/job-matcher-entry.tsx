"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import type { Exhibit } from "./layout";
import styles from "./job-matcher.module.css";

const Matcher = dynamic(() => import("./job-matcher"), {
  loading: () => <p role="status">Loading the matcher…</p>,
});

export function JobMatcherEntry({ exhibits, published, onEvidence }: {
  exhibits: Exhibit[];
  published: boolean;
  onEvidence?: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return <details className={styles.entry} ref={element => { if (element?.open && !open) setOpen(true); }}
    onToggle={event => { if (event.currentTarget.open) setOpen(true); }}>
    <summary>Match My Job Description</summary>
    {open && (published ? <Matcher exhibits={exhibits} onEvidence={onEvidence} />
      : <p className={styles.unavailable} role="status">Published portfolio records are temporarily unavailable. Reload the page to try again.</p>)}
  </details>;
}
