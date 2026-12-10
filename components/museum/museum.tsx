"use client";

import Link from "next/link";

import { useEffect, useEffectEvent, useRef, useState, type PointerEvent } from "react";
import { halls, roomHalf, rooms, type Exhibit, type RoomId } from "./layout";
import type { GuideResult, Tour, VisitState } from "./engine";
import type { CuratorPlan, CuratorTarget } from "@/lib/curator-contract";
import { curatedTours, knowledgeRoom, type CuratedTourId } from "@/lib/curator-exploration";
import { CuratorGlyph } from "./knowledge-map";
import { ProjectSearch, ProjectSearchEntry } from "./project-search-entry";
import { CuratorMind } from "./curator-mind";
import styles from "./museum.module.css";

const startingVisit = { hall: "grand", room: "entrance", walls: {}, marked: 0, x: 0, z: 3.4, facing: 0 } satisfies VisitState;
type Panel = "map" | "collection" | "controls" | "project-search" | Exhibit;

export function Museum({ name, exhibits, gallery, selected, guided, published, personalizedAvatar, premiumVoice }: {
  name: string;
  exhibits: Exhibit[];
  gallery?: RoomId;
  selected?: Exhibit;
  guided?: { exhibit: Exhibit; inspect: boolean; marks: string[] };
  published: boolean;
  personalizedAvatar: boolean;
  premiumVoice: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const curatorButton = useRef<HTMLButtonElement>(null);
  const tour = useRef<Tour | null>(null);
  const launchedGuide = useRef<string | undefined>(undefined);
  const queuedProjectVisit = useRef<{ ids: string[]; inspect: boolean } | undefined>(undefined);
  const hasLinkedGuide = Boolean(guided);
  const itinerary = useRef<{ timer?: number; cancel: () => void } | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const closing = useRef<Animation | null>(null);
  const joystickPointer = useRef<number | null>(null);
  const marker = useRef<HTMLElement>(null);
  const stickThumb = useRef<HTMLSpanElement>(null);
  const stickRect = useRef<DOMRect | null>(null);
  const lastVisit = useRef<VisitState>(startingVisit);
  const [visit, setVisit] = useState<VisitState>(startingVisit);
  const [panel, setPanel] = useState<Panel | undefined>(selected);
  const [status, setStatus] = useState<"loading" | "ready" | "unavailable" | "lightweight">("loading");
  const [detail, setDetail] = useState(false);
  const [curatorOpen, setCuratorOpen] = useState(false);
  const [guideStatus, setGuideStatus] = useState<{ active: boolean; message: string; room?: RoomId; highlighted?: number }>({ active: false, message: "" });
  const [projectFilter, setProjectFilter] = useState<CuratorPlan["filter"]>();
  const [pagingRoom, setPagingRoom] = useState<RoomId>();
  const [roomFilter, setRoomFilter] = useState<RoomId>(gallery ?? "entrance");
  const returnFocus = useRef<HTMLElement | null>(null);
  const current = halls.find((hall) => hall.id === visit.hall) ?? halls[0];
  const lightweight = status === "lightweight" || status === "unavailable";
  const currentExhibit = typeof panel === "object" ? exhibits.find(item => item.id === panel.id) : undefined;
  const visiblePanel = typeof panel === "object" ? currentExhibit : panel;
  const wallRoom = pagingRoom ?? visit.room;
  const activeWall = visit.walls[wallRoom];
  const scenic = status === "ready" && rooms.find((room) => room.id === currentExhibit?.room)?.hall === visit.hall;
  const visibleProjectFilter = roomFilter === "innovation" ? projectFilter : undefined;
  const filtered = exhibits.filter(exhibit => exhibit.room === roomFilter &&
    (!visibleProjectFilter || visibleProjectFilter.ids.includes(exhibit.id)));
  const nearest = exhibits.find(exhibit => exhibit.id === visit.nearby?.id && !exhibit.tool);
  const groups = Array.from(new Set(filtered.map((item) => item.group ?? "Exhibits")));

  useEffect(() => {
    let cancelled = false;
    let active: Tour | undefined;
    if (lightweight) return;
    const launch = window.setTimeout(() => {
      import("./engine").then(({ startTour }) => {
        if (cancelled || !canvas.current) return;
        try {
          active = startTour(canvas.current, exhibits, state => {
            if (marker.current) {
              marker.current.style.left = `${(state.x + roomHalf) / (roomHalf * 2) * 100}%`;
              marker.current.style.top = `${(state.z + roomHalf) / (roomHalf * 2) * 100}%`;
              marker.current.style.transform = `translate(-50%, -50%) rotate(${state.facing}rad)`;
            }
            const prior = lastVisit.current;
            lastVisit.current = state;
            if (prior.hall !== state.hall || prior.room !== state.room || prior.nearby !== state.nearby || prior.walls !== state.walls || prior.marked !== state.marked) setVisit(state);
          }, (id) => {
            const exhibit = exhibits.find((item) => item.id === id);
            if (exhibit) setPanel(exhibit);
          }, () => setStatus("unavailable"), () => {
            setStatus("ready");
            setGuideStatus({ active: false, message: "" });
          }, (x, y) => {
            if (!Number.isFinite(x) || !Number.isFinite(y) || x < 8 || x > 92 || y < 15 || y > 85) return;
            const button = curatorButton.current;
            if (button) {
              button.style.left = x + "%";
              button.style.top = y + "%";
            }
          }, () => { itinerary.current?.cancel(); setPagingRoom(undefined); }, personalizedAvatar);
          tour.current = active;
          const destination = rooms.find(({ id }) => id === new URLSearchParams(location.search).get("gallery")) ?? rooms.find(({ id }) => id === gallery);
          if (destination && !hasLinkedGuide) active.go(destination.id);
        } catch (error) {
          if (process.env.NODE_ENV === "development") console.error("Museum initialization failed", error);
          setStatus("unavailable");
        }
      }).catch(() => { if (!cancelled) setStatus("unavailable"); });
    }, 80);
    return () => {
      clearTimeout(launch);
      cancelled = true;
      clearTimeout(itinerary.current?.timer);
      itinerary.current = null;
      active?.dispose();
      tour.current = null;
    };
  }, [exhibits, gallery, lightweight, hasLinkedGuide, personalizedAvatar]);

  useEffect(() => {
    const modal = dialog.current;
    if (!modal) return;
    if (visiblePanel && !modal.open) {
      closing.current?.cancel();
      closing.current = null;
      returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      modal.showModal();
    }
    if (visiblePanel) {
      modal.scrollTop = 0;
      modal.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true });
    }
    if (!visiblePanel && modal.open) {
      modal.close();
      const target = returnFocus.current?.isConnected && returnFocus.current !== document.body ? returnFocus.current : canvas.current;
      if (status === "ready" || target !== canvas.current) target?.focus({ preventScroll: true });
    }
    tour.current?.pause(Boolean(visiblePanel), typeof visiblePanel === "object" ? visiblePanel.id : undefined);
  }, [visiblePanel, status]);

  useEffect(() => { tour.current?.setDetail(detail); }, [detail, status]);

  useEffect(() => {
    if (new URLSearchParams(location.search).get("curator") !== "1") return;
    const frame = requestAnimationFrame(() => setCuratorOpen(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!marker.current || status !== "ready") return;
    const state = lastVisit.current;
    marker.current.style.left = `${(state.x + roomHalf) / (roomHalf * 2) * 100}%`;
    marker.current.style.top = `${(state.z + roomHalf) / (roomHalf * 2) * 100}%`;
    marker.current.style.transform = `translate(-50%, -50%) rotate(${state.facing}rad)`;
  }, [status]);

  function closePanel() {
    if (closing.current) return;
    const modal = dialog.current;
    if (!modal?.open || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setPanel(undefined);
      return;
    }
    const animation = modal.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, easing: "ease-in", fill: "forwards" });
    closing.current = animation;
    animation.onfinish = () => {
      closing.current = null;
      setPanel(undefined);
      // Release the finished animation once React has closed the native dialog.
      requestAnimationFrame(() => animation.cancel());
    };
  }

  function stopGuidance() {
    itinerary.current?.cancel();
    tour.current?.stopGuide();
  }

  function startGuide(target: CuratorTarget, onComplete?: (result: GuideResult) => void, label?: string) {
    if (!onComplete) stopGuidance();
    setPagingRoom(undefined);
    const exhibit = "exhibitId" in target ? exhibits.find(item => item.id === target.exhibitId && !item.tool) : undefined;
    if ("exhibitId" in target && !exhibit) return false;
    const section = rooms.find(item => item.id === ("section" in target ? target.section : exhibit?.room));
    if (!section) return false;
    const title = exhibit?.title ?? section.name;
    const room = knowledgeRoom(section.id, exhibit?.id);
    const inspect = "inspect" in target && target.inspect;
    const started = status === "ready" && tour.current?.guide(target, result => {
      if (result === "arrived" && inspect && exhibit) setPanel(exhibit);
      if (onComplete) {
        onComplete(result);
      } else {
        setGuideStatus(previous => ({ ...previous, active: false, room: result === "arrived" ? room : undefined,
          message: result === "arrived" ? "Arrived at " + title + "."
            : result === "interrupted" ? "Guidance stopped." : "The avatar could not reach this exhibit." }));
      }
    });
    if (started) {
      setGuideStatus(previous => ({ ...previous, active: true, room,
        message: label ? label + " · Walking to " + title + "…" : "Walking to " + title + "…" }));
      return true;
    }
    if (onComplete) return false;
    if (exhibit) {
      setPanel(exhibit);
      setGuideStatus({ active: false, room, message: "Opened the exhibit in the collection." });
    } else {
      setRoomFilter(section.id);
      setPanel("collection");
      setGuideStatus({ active: false, room, message: "Opened the section in the collection." });
    }
    return false;
  }

  function markExhibits(ids: string[]) {
    const valid = ids.filter(id => exhibits.some(exhibit => exhibit.id === id && !exhibit.tool));
    const marked = tour.current?.highlight(valid) ?? 0;
    setGuideStatus(previous => ({ ...previous, highlighted: marked }));
    return marked;
  }

  function visitMatchEvidence(id: string) {
    markExhibits([id]);
    startGuide({ exhibitId: id, inspect: true });
  }

  function visitProjects(ids: string[], inspect: boolean) {
    const valid = ids.filter(id => exhibits.some(item => item.room === "innovation" && item.id === id));
    if (!valid.length) return;
    markExhibits(valid);
    startGuide({ exhibitId: valid[0], inspect });
  }

  function queueProjectVisit(ids: string[], inspect: boolean) {
    queuedProjectVisit.current = { ids, inspect };
    closePanel();
  }

  const visitQueuedProjects = useEffectEvent((ids: string[], inspect: boolean) => visitProjects(ids, inspect));
  const visitLinkedEvidence = useEffectEvent((target: NonNullable<typeof guided>) => {
    if (target.inspect) visitMatchEvidence(target.exhibit.id);
    else visitProjects([target.exhibit.id, ...target.marks.filter(id => id !== target.exhibit.id)], false);
  });
  useEffect(() => {
    if (!guided || status === "loading" || visiblePanel || launchedGuide.current === guided.exhibit.id) return;
    launchedGuide.current = guided.exhibit.id;
    visitLinkedEvidence(guided);
  }, [guided, status, visiblePanel]);
  useEffect(() => {
    const queued = queuedProjectVisit.current;
    if (visiblePanel || !queued) return;
    queuedProjectVisit.current = undefined;
    visitQueuedProjects(queued.ids, queued.inspect);
  }, [visiblePanel]);

  function markSection(room: RoomId) {
    const highlights = exhibits.filter(item => item.room === room && !item.tool).slice(0, 2);
    return markExhibits(highlights.map(item => item.id));
  }

  function startCuratedTour(id: CuratedTourId) {
    if (status !== "ready" || panel) return;
    stopGuidance();
    const selection = curatedTours[id];
    const stops = selection.rooms.filter(room => exhibits.some(item => item.room === room && !item.tool));
    if (!stops.length) return;
    const current = { timer: undefined as number | undefined,
      cancel() { finish("Tour stopped."); } };
    itinerary.current = current;

    function finish(message: string) {
      if (itinerary.current !== current) return;
      clearTimeout(current.timer);
      itinerary.current = null;
      setGuideStatus(previous => ({ ...previous, active: false, room: undefined, message }));
    }

    function step(index: number) {
      if (itinerary.current !== current) return;
      const room = stops[index];
      const title = rooms.find(section => section.id === room)?.name;
      const label = selection.title + " · " + (index + 1) + " of " + stops.length;
      markSection(room);
      const started = startGuide({ section: room }, result => {
        if (itinerary.current !== current) return;
        if (result !== "arrived") { finish(result === "interrupted" ? "Tour stopped." : "The next tour stop could not be reached."); return; }
        if (index + 1 === stops.length) { finish(selection.title + " complete."); return; }
        setGuideStatus(previous => ({ ...previous, active: true, room, message: label + " · " + title }));
        current.timer = window.setTimeout(() => step(index + 1), 1750);
      }, label);
      if (!started) finish("The next tour stop could not be reached.");
    }
    step(0);
  }

  function applyCuratorPlan(plan: CuratorPlan) {
    if (plan.filter) setProjectFilter(plan.filter);
    if (plan.destination || plan.highlights.length || plan.filter) {
      const marked = markExhibits([...plan.highlights, ...(plan.filter?.ids ?? [])]);
      if (plan.destination) startGuide(plan.destination);
      else if (marked && !guideStatus.active) setGuideStatus({ active: false, message: "Marked the matching exhibits.", highlighted: marked });
    } else if (!guideStatus.active) setGuideStatus(previous => ({ ...previous, message: "" }));
  }

  function go(room: RoomId) {
    stopGuidance();
    setPagingRoom(undefined);
    if (status !== "ready") {
      setRoomFilter(room);
      setPanel("collection");
      return;
    }
    tour.current?.go(room);
    const url = new URL(location.href);
    url.searchParams.set("gallery", room);
    url.searchParams.delete("exhibit");
    history.replaceState(null, "", url);
    returnFocus.current = canvas.current;
    setPanel(undefined);
  }

  function moveStick(event: PointerEvent<HTMLDivElement>) {
    if (event.type === "pointerdown") {
      if (joystickPointer.current !== null) return;
      joystickPointer.current = event.pointerId;
      stickRect.current = event.currentTarget.getBoundingClientRect();
      event.currentTarget.setPointerCapture(event.pointerId);
      canvas.current?.focus({ preventScroll: true });
    }
    if (joystickPointer.current !== event.pointerId) return;
    const rect = stickRect.current;
    if (!rect) return;
    const x = (event.clientX - rect.left - rect.width / 2) / (rect.width * 0.34);
    const y = (event.clientY - rect.top - rect.height / 2) / (rect.height * 0.34);
    const length = Math.max(1, Math.hypot(x, y));
    if (stickThumb.current) stickThumb.current.style.transform = `translate(${x / length * 28}px, ${y / length * 28}px)`;
    tour.current?.joystick(x / length, y / length);
  }

  function resetStick(event: PointerEvent<HTMLDivElement>) {
    if (joystickPointer.current !== event.pointerId) return;
    joystickPointer.current = null;
    stickRect.current = null;
    if (stickThumb.current) stickThumb.current.style.transform = "";
    tour.current?.joystick(0, 0);
  }

  return (
    <main className={styles.museum}>
      <canvas ref={canvas} className={styles.canvas} tabIndex={status === "ready" ? 0 : -1}
        aria-label="Playable 3D museum" aria-describedby="museum-movement" />
      <header className={styles.header}>
        <div className={styles.identity}><span aria-hidden="true" className={styles.seal}>M</span>
          <div><p>The portfolio museum</p><h1>{name}</h1></div>
        </div>
        <nav aria-label="Museum navigation">
          <button type="button" onClick={() => setPanel("map")}>Floor map</button>
          <button type="button" onClick={() => { if (status === "ready") setRoomFilter(lastVisit.current.room); setPanel("collection"); }}>Collection</button>
          <Link href="/quick" prefetch={false}>Quick portfolio</Link>
        </nav>
      </header>

      {status === "ready" ? (
        <>
          <button ref={curatorButton} type="button" className={styles.curatorSymbol} data-active={curatorOpen || guideStatus.active || undefined}
            aria-label="Open Curator’s Mind" aria-expanded={curatorOpen} aria-controls="curator-mind" onClick={() => setCuratorOpen(open => !open)}>
            <CuratorGlyph />
          </button>
          <div className={styles.roomName}><span aria-hidden="true" />{current.name}</div>
          <div className={styles.navigator} aria-label="Current floor position">
            <span className={styles.north}>N</span>
            <div className={styles.miniGrid}>{halls.map((hall) =>
              <span key={hall.id} className={hall.id === visit.hall ? styles.currentCell : undefined} />)}
              <i ref={marker} />
            </div>
            <button type="button" onClick={() => setPanel("map")} aria-label="Open floor map">Ground floor</button>
          </div>
          <div className={styles.prompt} aria-live="polite">
            {visit.nearby && <button type="button" onClick={() => tour.current?.interact()}><kbd>E</kbd>{visit.nearby.title}</button>}
            {activeWall && activeWall.pages > 1 && <nav className={styles.wallPager} aria-label="Wall pages">
              <button type="button" aria-label="Previous wall page" disabled={!activeWall.index}
                onClick={() => { stopGuidance(); setPagingRoom(wallRoom); tour.current?.showPage(wallRoom, activeWall.index - 1); }}>?</button>
              <span>Wall page {activeWall.index + 1} of {activeWall.pages} ? {activeWall.total} exhibits</span>
              <button type="button" aria-label="Next wall page" disabled={activeWall.index + 1 === activeWall.pages}
                onClick={() => { stopGuidance(); setPagingRoom(wallRoom); tour.current?.showPage(wallRoom, activeWall.index + 1); }}>?</button>
            </nav>}
            {visit.room === "innovation" && <button type="button" onClick={() => setPanel("project-search")}>Intelligent Project Search</button>}
            {visit.room === "achievement" && <button type="button" onClick={() => { setRoomFilter("achievement"); setPanel("collection"); }}>
              Browse all certifications
            </button>}
          </div>
          <div className={styles.joystick} aria-hidden="true" onPointerDown={moveStick} onPointerMove={moveStick}
            onPointerUp={resetStick} onPointerCancel={resetStick} onLostPointerCapture={resetStick}>
            <span ref={stickThumb} />
          </div>
        </>
      ) : (
        <section className={styles.start} aria-live="polite">
          <span aria-hidden="true" className={styles.seal}>M</span>
          <h2>{status === "loading" ? "Opening the museum" : status === "lightweight" ? "Museum directory" : "3D is unavailable on this device"}</h2>
          <p>{status === "loading" ? "Preparing the galleries and collection." : "Browse the museum’s exhibits and tools by gallery."}</p>
          <div>
            {status === "lightweight" && <button type="button" onClick={() => setStatus("loading")}>Enter 3D museum</button>}
            <button type="button" onClick={() => setPanel("collection")}>Browse the collection</button>
            <button type="button" onClick={() => setCuratorOpen(open => !open)}>Curator’s Mind</button>
            <Link href="/quick" prefetch={false}>Read the quick portfolio</Link>
          </div>
        </section>
      )}

      <footer className={styles.footer}>
        <p id="museum-movement" hidden={status !== "ready"}>
          <span className={styles.desktopHint}><kbd>W A S D</kbd> or arrows to walk <b>·</b> Drag to look <b>·</b> <kbd>E</kbd> to interact</span>
          <span className={styles.touchHint}>Joystick to walk <b>·</b> Drag to look <b>·</b> Tap to interact</span>
        </p>
        <div>{guideStatus.active && !curatorOpen && <button type="button" onClick={stopGuidance}>Stop guidance</button>}
          <button type="button" onClick={() => setPanel("controls")}>Controls</button>
          {status === "ready" && <button type="button" onClick={() => { stopGuidance(); setStatus("lightweight"); }}>Lightweight view</button>}</div>
      </footer>

      <CuratorMind open={curatorOpen} onClose={() => {
        setCuratorOpen(false);
        curatorButton.current?.focus({ preventScroll: true });
      }} location={{ room: visit.room, exhibitId: nearest?.id }} nearest={nearest}
        guideStatus={{ ...guideStatus, highlighted: visit.marked }} onStopGuide={stopGuidance}
        canTour={status === "ready" && !panel} onTour={startCuratedTour}
        onCategory={room => { stopGuidance(); markSection(room); startGuide({ section: room }); }}
        onPlan={applyCuratorPlan} onEvidence={id => startGuide({ exhibitId: id, inspect: true })}
        premiumVoice={premiumVoice} onMatchEvidence={visitMatchEvidence} onVisitProjects={visitProjects} exhibits={exhibits} published={published} />
      <dialog ref={dialog} className={styles.dialog} data-scenic={scenic || undefined} aria-labelledby="museum-dialog-title"
        onCancel={(event) => { event.preventDefault(); closePanel(); }}>
        <button type="button" className={styles.close} aria-label="Close dialog" onClick={closePanel}>×</button>
        {panel === "map" && <>
          <p className={styles.kicker}>Ground floor</p><h2 id="museum-dialog-title">Museum floor map</h2>
          <p>Choose a section on the exhibition floor.</p>
          <div className={styles.fullMap}>
            {rooms.map(room => (
              <button type="button" key={room.id} data-section={room.id} onClick={() => go(room.id)}
                aria-current={status === "ready" && room.id === visit.room ? "location" : undefined}>
                {room.name}
              </button>
            ))}
          </div>
        </>}
        {panel === "collection" && <>
          <p className={styles.kicker}>Exhibit directory</p><h2 id="museum-dialog-title">The collection</h2>
          <label className={styles.filter}>Gallery <select value={roomFilter} onChange={(event) => setRoomFilter(event.target.value as RoomId)}>
            {rooms.map((room) => <option key={room.id} value={room.id}>{room.name}</option>)}
          </select></label>
          {visibleProjectFilter && <p>
            Showing {visibleProjectFilter.technology} projects.{" "}
            <button type="button" onClick={() => setProjectFilter(undefined)}>Show all projects</button>
          </p>}
          {roomFilter === "innovation" && <ProjectSearchEntry exhibits={exhibits} published={published} onVisit={queueProjectVisit} />}
          {roomFilter === "achievement" && <p>{filtered.length} published credentials, grouped by issuer.</p>}
          {groups.map((group) => <section key={group} className={styles.group}><h3>{group}</h3>
            <ul>{filtered.filter((exhibit) => (exhibit.group ?? "Exhibits") === group).map((exhibit) =>
              <li key={exhibit.id}><button type="button" onClick={() => setPanel(exhibit)}>{exhibit.title}</button></li>)}
            </ul></section>)}
          {!filtered.length && <p>{visibleProjectFilter ? "No published projects match this technology." : "This gallery has no published exhibits yet."}</p>}
        </>}
        {panel === "project-search" && <>
          <h2 id="museum-dialog-title">Intelligent Project Search</h2>
          <ProjectSearch exhibits={exhibits} published={published} onVisit={queueProjectVisit} />
        </>}
        {panel === "controls" && <>
          <p className={styles.kicker}>Visitor guide</p><h2 id="museum-dialog-title">How to explore</h2>
          <ul className={styles.instructions}>
            <li>Walk with WASD, arrow keys, or the touch joystick.</li>
            <li>Drag the museum view to orbit the camera. Movement follows the camera direction.</li>
            <li>Approach an exhibit, then press E, click it, or tap the interaction prompt.</li>
            <li>Use the floor map to jump to a gallery and the collection to browse every exhibit by keyboard or touch.</li>
          </ul>
          <label className={styles.filter}>Render quality
            <select value={detail ? "detail" : "adaptive"} onChange={event => setDetail(event.target.value === "detail")}>
              <option value="adaptive">Adaptive</option>
              <option value="detail">Sharper detail</option>
            </select>
          </label>
        </>}
        {currentExhibit && <article key={currentExhibit.id} className={styles.inspection} data-gallery={currentExhibit.room}>
          <p className={styles.kicker}>{currentExhibit.group ?? current.name}</p>
          <h2 id="museum-dialog-title">{currentExhibit.title}</h2>
          {currentExhibit.image && /* CMS images come from configurable public hosts. */
            // eslint-disable-next-line @next/next/no-img-element
            <img className={styles.screenshot} src={currentExhibit.image} alt={currentExhibit.room === "achievement" ? "" : `${currentExhibit.title} project screenshot`} loading="lazy" referrerPolicy="no-referrer" />}
          {currentExhibit.credentialPreview &&
            // eslint-disable-next-line @next/next/no-img-element
            <img className={styles.credentialPreview} src={currentExhibit.credentialPreview} alt={`${currentExhibit.title} credential preview`} loading="lazy" referrerPolicy="no-referrer" />}
          {currentExhibit.summary && <p className={styles.summary}>{currentExhibit.summary}</p>}
          {currentExhibit.copy && <p className={styles.copy}>{currentExhibit.copy}</p>}
          {!!currentExhibit.facts?.some(Boolean) && <ul className={styles.instructions}>
            {currentExhibit.facts.filter(Boolean).map((item, index) => <li key={index}>{item}</li>)}
          </ul>}
          {currentExhibit.sections?.filter(({ items }) => items.length).map(({ title, items }) =>
            <section key={title} className={styles.detailSection}><h3>{title}</h3>
              <ul>{items.map((item, index) => <li key={index}>{item}</li>)}</ul>
            </section>)}
          {currentExhibit.related?.length ? <section className={styles.detailSection}><h3>Related projects</h3>
            <ul className={styles.related}>{currentExhibit.related.map(({ id, title }) =>
              <li key={id}><button type="button" onClick={() => setPanel(exhibits.find((item) => item.id === id))}>{title}</button></li>)}</ul>
          </section> : null}
          {!!currentExhibit.links?.length && <ul className={styles.exhibitLinks}>{currentExhibit.links.map(({ label, href }, index) =>
            <li key={index}><a href={href} target={href.startsWith("mailto:") ? undefined : "_blank"} rel="noopener noreferrer">{label} <span aria-hidden="true">↗</span></a></li>)}</ul>}
          <button type="button" onClick={() => { setRoomFilter(currentExhibit.room); setPanel("collection"); }}>Back to collection</button>
        </article>}
      </dialog>
    </main>
  );
}
