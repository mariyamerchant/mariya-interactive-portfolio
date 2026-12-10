import { roomHalf, type Exhibit, type RoomId } from "./layout";

export type ExhibitPose = { x: number; z: number; y: number; angle: number; width: number; height: number };
export type WallPage = { index: number; pages: number; visible: number; total: number };
export type WallPages = Partial<Record<RoomId, WallPage>>;

const turn = Math.PI / 2;
const frameWidth = 1.48;
const wallSpan = roomHalf * 2 - 2.65;
const rowHeights = [2.12, 3.76];
const frameColumns = Math.floor(wallSpan / (frameWidth + 0.32));

export const wallCapacity: Record<RoomId, number> = {
  entrance: 1,
  achievement: rowHeights.length * frameColumns,
  biography: 6,
  technology: 16,
  innovation: 5,
  literature: 9,
  exit: 2,
};

export function wallRecords(exhibits: Exhibit[], room: RoomId) {
  const records = exhibits.filter(exhibit => exhibit.room === room);
  // Contiguous issuer groups follow the established catalogue order within each issuer.
  if (room === "achievement") records.sort((a, b) => (a.group ?? "").localeCompare(b.group ?? ""));
  return records;
}

export function wallPose(room: RoomId, i: number, count: number): ExhibitPose {
  switch (room) {
    case "entrance": return { x: 0, z: -6.59, y: 4.28, angle: 0, width: 2.55, height: 0.66 };
    case "achievement": {
      const rows = Math.ceil(count / frameColumns);
      const first = Math.ceil(count / rows);
      const row = Number(i >= first);
      const columns = row ? count - first : first;
      const index = row ? i - first : i;
      const spacing = Math.min(3.1, wallSpan / columns);
      return {
        x: 6.60, z: (index - (columns - 1) / 2) * spacing,
        y: rows === 1 ? 2.54 : rowHeights[row], angle: -turn, width: frameWidth, height: 0.98,
      };
    }
    case "biography":
      return { x: 1.5 + (i % 3) * 1.49, z: 6.60, y: i < 3 ? 2.06 : 3.23, angle: Math.PI, width: 1.31, height: 0.87 };
    case "technology":
      return { x: -5.25 + (i % 4) * 1.20, z: 6.60, y: 1.61 + Math.floor(i / 4) * 0.79, angle: Math.PI, width: 1.06, height: 0.63 };
    case "innovation":
      return { x: (i - (count - 1) / 2) * 2.32, z: -5.39, y: 0.82, angle: 0, width: 1.44, height: 0.53 };
    case "literature":
      return { x: -6.03, z: -2.55 + (i % 3) * 2.85, y: 1.42 + Math.floor(i / 3) * 0.49, angle: turn, width: 0.61, height: 0.42 };
    case "exit":
      return { x: 0.15, z: 6.59, y: 1.95 + i * 0.87, angle: Math.PI, width: 1.19, height: 0.63 };
  }
}
