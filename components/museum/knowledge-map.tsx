import type { RoomId } from "./layout";
import { knowledgeNodes } from "@/lib/curator-exploration";
import styles from "./museum.module.css";

export function CuratorGlyph() {
  return <svg aria-hidden="true" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="1.15">
    <path d="M14 5v18M14 7 8 5 4 10l2 5-1 4 5 4 4-3 4 3 5-4-1-4 2-5-4-5-6 2M8 5l2 5-4 5m4-5 4 3m6-8-2 5 4 5m-4-5-4 3m-8 2 4 3v5m12-8-4 3v5" />
    <g fill="currentColor" stroke="none">
      <circle cx="14" cy="13" r="1.55" /><circle cx="8" cy="5" r="1.1" />
      <circle cx="20" cy="5" r="1.1" /><circle cx="10" cy="18" r=".95" /><circle cx="18" cy="18" r=".95" />
    </g>
  </svg>;
}

export function KnowledgeMap({ relevant, current, destination, onNavigate }: {
  relevant: RoomId[];
  current: RoomId;
  destination?: RoomId;
  onNavigate: (room: RoomId) => void;
}) {
  return <details className={styles.knowledge} open>
    <summary>Neural knowledge map</summary>
    <div className={styles.neuralGrid}>
      <svg className={styles.neuralWires} aria-hidden="true" viewBox="0 0 320 132" preserveAspectRatio="none">
        {knowledgeNodes.map(({ room }, index) => <path key={room}
          data-lit={relevant.includes(room) || destination === room || undefined}
          d={"M160 66 " + (index % 2 ? "Q181 66 207 " : "Q139 66 113 ") + (22 + Math.floor(index / 2) * 44)} />)}
      </svg>
      <span className={styles.neuralHub}><CuratorGlyph /></span>
      {knowledgeNodes.map(({ room, title }, index) =>
        <button type="button" key={room} className={styles.neuralNode}
          style={{ gridRow: Math.floor(index / 2) + 1, gridColumn: index % 2 ? 3 : 1 }}
          aria-current={current === room ? "location" : undefined}
          aria-label={"Guide to " + title}
          aria-describedby={destination === room || relevant.includes(room) ? "knowledge-" + room : undefined}
          data-evidence={relevant.includes(room) || undefined} data-destination={destination === room || undefined}
          onClick={() => onNavigate(room)}>
          <span aria-hidden="true" />{title}
          {(destination === room || relevant.includes(room)) && <i hidden id={"knowledge-" + room}>
            {destination === room ? "Guidance destination" : "Relevant portfolio evidence"}
          </i>}
        </button>)}
    </div>
  </details>;
}
