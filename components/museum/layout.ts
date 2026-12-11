export const halls = [
  { id: "grand", name: "The Grand Gallery", z: 0, entry: "entrance" },
] as const;

export const rooms = [
  { id: "entrance", name: "Welcome", hall: "grand", x: 0, z: 3.4, yaw: 0 },
  { id: "biography", name: "Biography & Education", hall: "grand", x: 2.8, z: 3.8, yaw: Math.PI },
  { id: "technology", name: "Skills & Technology", hall: "grand", x: -3.4, z: 4.55, yaw: Math.PI },
  { id: "innovation", name: "Projects", hall: "grand", x: 0, z: -2.65, yaw: 0 },
  { id: "achievement", name: "Certifications", hall: "grand", x: 4.82, z: -3.3, yaw: -Math.PI / 2 },
  { id: "literature", name: "Research & Writing", hall: "grand", x: -3.9, z: 0, yaw: Math.PI / 2 },
  { id: "exit", name: "Contact & Résumé", hall: "grand", x: 0.15, z: 4.55, yaw: Math.PI },
] as const;

export type HallId = (typeof halls)[number]["id"];
export type Room = typeof rooms[number];
export type RoomId = Room["id"];
export type Exhibit = {
  id: string;
  room: RoomId;
  title: string;
  group?: string;
  copy?: string;
  image?: string;
  credentialPreview?: string;
  summary?: string;
  sections?: { title: string; items: string[] }[];
  related?: { id: string; title: string }[];
  facts?: string[];
  links?: { label: string; href: string }[];
  experience?: { startedOn: string; endedOn?: string };
  projectSearch?: { tags: string[]; text: string[] };
  tool?: "matcher";
};

export type Rect = { x: number; z: number; w: number; d: number };
export type Hotspot = {
  id: string;
  title: string;
  x: number;
  z: number;
  room: RoomId;
  focus?: { x: number; y: number; z: number; angle: number };
};

export const roomHalf = 7;

export const playerRadius = 0.31;

export function walkable(x: number, z: number, blocks: Rect[], radius = playerRadius) {
  return blocks.every((block) => {
    const dx = Math.max(0, Math.abs(x - block.x) - block.w / 2);
    const dz = Math.max(0, Math.abs(z - block.z) - block.d / 2);
    return dx * dx + dz * dz >= radius * radius;
  });
}

export function visibleBetween(x: number, z: number, tx: number, tz: number, blocks: Rect[]) {
  const steps = Math.ceil(Math.hypot(tx - x, tz - z) / 0.12);
  for (let step = 1; step < steps; step++) {
    const t = step / steps;
    if (!walkable(x + (tx - x) * t, z + (tz - z) * t, blocks, 0.08)) return false;
  }
  return true;
}
