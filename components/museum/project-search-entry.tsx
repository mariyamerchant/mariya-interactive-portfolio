"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import type { Exhibit } from "./layout";
import styles from "./job-matcher.module.css";

export const ProjectSearch = dynamic(() => import("./project-search"), {
  loading: () => <p role="status">Loading project search…</p>,
});

export function ProjectSearchEntry({ exhibits, published, onVisit }: {
  exhibits: Exhibit[];
  published: boolean;
  onVisit?: (ids: string[], inspect: boolean) => void;
}) {
  const [opened, setOpened] = useState(false);
  return <details className={styles.entry} ref={element => { if (element?.open && !opened) setOpened(true); }}
    onToggle={event => { if (event.currentTarget.open) setOpened(true); }}>
    <summary>Intelligent Project Search</summary>
    {opened && <ProjectSearch exhibits={exhibits} published={published} onVisit={onVisit} />}
  </details>;
}
