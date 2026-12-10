import { playerRadius, roomHalf, walkable, type Rect } from "./layout";

export type FloorPoint = { x: number; z: number };

export function guidePath(start: FloorPoint, end: FloorPoint, blocks: Rect[]): FloorPoint[] | undefined {
  function clear(a: FloorPoint, b: FloorPoint) {
    const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.12));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      if (!walkable(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, blocks, playerRadius + 0.035)) return false;
    }
    return true;
  }

  if (clear(start, end)) return [end];
  const cell = 0.54;
  const half = roomHalf - 0.52;
  const width = Math.floor(2 * half / cell) + 1;
  const points = Array.from({ length: width * width }, (_, index) =>
    ({ x: (index % width) * cell - half, z: Math.floor(index / width) * cell - half }));
  const parents = new Int16Array(points.length).fill(-2);
  const queue: number[] = [];
  for (const [index, point] of points.entries()) {
    if (Math.hypot(point.x - start.x, point.z - start.z) <= 1.2 && clear(start, point)) {
      parents[index] = -1;
      queue.push(index);
    }
  }
  for (let cursor = 0; cursor < queue.length; cursor++) {
    const index = queue[cursor];
    const point = points[index];
    if (clear(point, end)) {
      const path = [end];
      for (let node = index; node >= 0; node = parents[node]) path.push(points[node]);
      path.reverse();
      const route: FloorPoint[] = [];
      let previous = start;
      for (let i = 0; i < path.length;) {
        let next = path.length - 1;
        while (next > i && !clear(previous, path[next])) next--;
        route.push(path[next]);
        previous = path[next];
        i = next + 1;
      }
      return route;
    }
    for (const next of [
      index % width ? index - 1 : -1,
      index % width < width - 1 ? index + 1 : -1,
      index - width, index + width,
    ]) {
      if (parents[next] !== -2 || !clear(point, points[next])) continue;
      parents[next] = index;
      queue.push(next);
    }
  }
}
