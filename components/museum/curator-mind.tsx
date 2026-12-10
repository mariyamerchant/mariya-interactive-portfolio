"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { assistantLimits } from "@/lib/assistant-limits";
import type { CuratorEvent, CuratorLocation, CuratorPlan, CuratorReply, CuratorStage, CuratorTurn } from "@/lib/curator-contract";
import { curatedTours, knowledgeRoom, locationQuestions, type CuratedTourId } from "@/lib/curator-exploration";
import type { Exhibit, RoomId } from "./layout";
import { ProjectSearchEntry } from "./project-search-entry";
import { JobMatcherEntry } from "./job-matcher-entry";
import { CuratorVoice } from "./curator-voice";
import { KnowledgeMap } from "./knowledge-map";
import styles from "./museum.module.css";

const stageLabel: Record<CuratorStage, string> = {
  understanding: "Understanding the request?",
  retrieving: "Retrieving published portfolio information?",
  finding: "Finding matching exhibits?",
  presenting: "Presenting evidence",
};

async function readReply(response: Response, onStage: (event: Extract<CuratorEvent, { stage: CuratorStage }>) => void) {
  if (!response.headers.get("content-type")?.includes("application/x-ndjson") || !response.body) {
    return await response.json() as CuratorReply | { error: string };
  }
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let pending = "";
  let result: CuratorReply | { error: string } | undefined;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      pending += value;
      const lines = pending.split("\n");
      pending = lines.pop() ?? "";
      for (const line of lines) {
        if (!line) continue;
        const event: CuratorEvent = JSON.parse(line);
        if ("stage" in event) onStage(event);
        else result = "result" in event ? event.result : event;
      }
    }
  } finally {
    reader.releaseLock();
  }
  return result ?? { error: "The curator?s response was interrupted." };
}

export function CuratorMind({ open, onClose, location, nearest, guideStatus, canTour, onTour, onCategory, onStopGuide, onPlan, onEvidence, onMatchEvidence, onVisitProjects, exhibits, published, premiumVoice }: {
  open: boolean;
  onClose: () => void;
  location: CuratorLocation;
  nearest?: Exhibit;
  guideStatus: { active: boolean; message: string; room?: RoomId; highlighted?: number };
  canTour: boolean;
  onTour: (id: CuratedTourId) => void;
  onCategory: (room: RoomId) => void;
  onStopGuide: () => void;
  onPlan: (plan: CuratorPlan) => void;
  onEvidence: (id: string) => void;
  onMatchEvidence: (id: string) => void;
  onVisitProjects: (ids: string[], inspect: boolean) => void;
  exhibits: Exhibit[];
  published: boolean;
  premiumVoice: boolean;
}) {
  const [history, setHistory] = useState<(CuratorTurn & { filter?: CuratorPlan["filter"] })[]>([]);
  const [question, setQuestion] = useState("");
  const [pending, setPending] = useState(false);
  const [stage, setStage] = useState<CuratorStage>();
  const [categories, setCategories] = useState<RoomId[]>([]);
  const [error, setError] = useState("");
  const request = useRef<AbortController | null>(null);
  const drawer = useRef<HTMLElement>(null);
  const transcript = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (open) drawer.current?.focus({ preventScroll: true });
    return () => request.current?.abort();
  }, [open]);

  useEffect(() => {
    if (open && transcript.current) transcript.current.scrollTop = transcript.current.scrollHeight;
  }, [history, open]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = question.trim();
    if (!text || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    setStage("understanding");
    setError("");
    try {
      const response = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/x-ndjson" },
        body: JSON.stringify({
          question: text,
          history: history.slice(-1).map(({ question, answer }) => ({ question, answer })),
          priorIds: history.at(-1)?.evidence?.map(item => item.id),
          location,
        }),
        signal: controller.signal,
      });
      const result = await readReply(response, event => {
        if (controller.signal.aborted) return;
        setStage(event.stage);
        if (event.categories) setCategories(event.categories);
      });
      if (!response.ok || !("answer" in result) || typeof result.answer !== "string") {
        throw new Error("error" in result ? result.error : "Curator’s Mind could not answer.");
      }
      if (controller.signal.aborted) return;
      setCategories(result.categories ?? []);
      setHistory(turns => [...turns, {
        question: text, answer: result.answer, speechTicket: result.speechTicket, evidence: result.evidence, filter: result.plan.filter,
      }].slice(-12));
      setQuestion("");
      onPlan(result.plan);
    } catch (failure) {
      if (!controller.signal.aborted) {
        setError(failure instanceof Error && !(failure instanceof SyntaxError || failure instanceof TypeError)
          ? failure.message : "The connection was interrupted. Try again shortly.");
      }
    } finally {
      if (request.current === controller) {
        request.current = null;
        setPending(false);
      }
    }
  }

  const prompts = locationQuestions(location.room, nearest);

  return <aside ref={drawer} tabIndex={-1} className={styles.curatorPanel} id="curator-mind" hidden={!open} aria-labelledby="curator-title"
    onKeyDown={event => { if (event.key === "Escape") { event.stopPropagation(); onClose(); } }}>
    <button type="button" className={styles.close} aria-label="Close Curator’s Mind" onClick={onClose}>×</button>
    <p className={styles.kicker}>Mariya AI · Museum curator</p>
    <h2 id="curator-title">Curator’s Mind</h2>
    <div className={styles.curatorProgress}>
      <div role="status" className={styles.curatorStatus}>
        {pending && stage ? stageLabel[stage] : guideStatus.message || (stage === "presenting" ? "Evidence ready" : "")}
        {pending && guideStatus.active && <small>{guideStatus.message}</small>}
        {!!guideStatus.highlighted && <small>{guideStatus.highlighted} {guideStatus.highlighted === 1 ? "exhibit" : "exhibits"} marked in gold</small>}
      </div>
      {guideStatus.active && <button type="button" onClick={onStopGuide}>Stop guidance</button>}
    </div>
    <KnowledgeMap relevant={categories} current={knowledgeRoom(location.room, location.exhibitId)}
      destination={guideStatus.room} onNavigate={onCategory} />
    <JobMatcherEntry exhibits={exhibits} published={published} onEvidence={onMatchEvidence} />
    <ProjectSearchEntry exhibits={exhibits} published={published} onVisit={onVisitProjects} />
    <details className={styles.tourOptions}>
      <summary>Guided tours</summary>
      <div className={styles.suggestions}>{Object.entries(curatedTours).map(([id, tour]) =>
        <button type="button" key={id} disabled={!canTour} onClick={() => onTour(id as CuratedTourId)}>{tour.title}</button>)}</div>
    </details>
    <div ref={transcript} className={styles.transcript} role="log" aria-label="Conversation" aria-live="polite">
      {history.map((turn, index) => <div key={index}>
        <p><strong>You</strong>{turn.question}</p>
        <p><strong>Curator</strong>{turn.answer}</p>
        {!!turn.evidence?.length && <ul className={styles.evidence} aria-label="Supporting exhibits">
          {turn.evidence.map(item => <li key={item.id}>
            <button type="button" onClick={() => onEvidence(item.id)}>{item.title} <span aria-hidden="true">↗</span></button>
          </li>)}
        </ul>}
        {turn.filter && <p className={styles.filterResult}>{turn.filter.ids.length} matching {turn.filter.technology} {turn.filter.ids.length === 1 ? "project" : "projects"}</p>}
      </div>)}
    </div>
    <div className={styles.suggestions} aria-label="Questions for this section">
      {prompts.map(text => <button key={text} type="button" disabled={pending}
        onClick={() => { setQuestion(text); field.current?.focus({ preventScroll: true }); }}>{text}</button>)}
    </div>
    <form className={styles.tool} onSubmit={submit}>
      <label htmlFor="curator-question">Ask about the portfolio</label>
      <textarea ref={field} id="curator-question" rows={2} required maxLength={assistantLimits.question}
        value={question} disabled={pending} onChange={event => setQuestion(event.target.value)} />
      <div className={styles.suggestions}>
        <button type="submit" disabled={pending || !question.trim()}>Send question</button>
        {pending && <button type="button" onClick={() => request.current?.abort()}>Cancel request</button>}
      </div>
      {open && <CuratorVoice answer={history.at(-1)?.answer} ticket={history.at(-1)?.speechTicket} premium={premiumVoice} pending={pending} onDictate={text => {
        setQuestion(current => [current.trimEnd(), text].filter(Boolean).join(" ").slice(0, assistantLimits.question));
        field.current?.focus({ preventScroll: true });
      }} />}
      {error && <p role="alert">{error}</p>}
    </form>
  </aside>;
}
