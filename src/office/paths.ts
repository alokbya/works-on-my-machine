// Finds a way across the floor for a coworker: around walls and furniture, with as few turns as possible.

import { type Block, BLOCKS, distance, FLOOR, type Point } from "./layout.ts";

const CELL = 0.2;
const COLUMNS = Math.round(FLOOR.width / CELL);
const ROWS = Math.round(FLOOR.depth / CELL);
/** How close the middle of a person may come to a wall. */
const ROOM = 0.24;

const center = (cell: number): Point => ({ x: ((cell % COLUMNS) + 0.5) * CELL, z: (Math.floor(cell / COLUMNS) + 0.5) * CELL });

/** One entry per cell: 1 where nobody can stand. */
export function blockedCells(blocks: readonly Block[] = BLOCKS, room = ROOM): Uint8Array {
  const cells = new Uint8Array(COLUMNS * ROWS);
  for (let cell = 0; cell < cells.length; cell++) {
    const { x, z } = center(cell);
    cells[cell] = blocks.some((block) => x > block.x0 - room && x < block.x1 + room && z > block.z0 - room && z < block.z1 + room) ? 1 : 0;
  }
  return cells;
}

let floor: Uint8Array | undefined;

function nearestFree(point: Point, blocked: Uint8Array): number {
  let best = -1;
  let shortest = Infinity;
  for (let cell = 0; cell < blocked.length; cell++) {
    const away = blocked[cell] ? Infinity : distance(center(cell), point);
    if (away < shortest) {
      shortest = away;
      best = cell;
    }
  }
  return best;
}

function neighbors(cell: number, blocked: Uint8Array): { cell: number; step: number }[] {
  const column = cell % COLUMNS;
  const row = Math.floor(cell / COLUMNS);
  const free = (c: number, r: number) => c >= 0 && c < COLUMNS && r >= 0 && r < ROWS && !blocked[r * COLUMNS + c];
  const found: { cell: number; step: number }[] = [];
  for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
    // A diagonal step needs both sides free, so nobody cuts through a corner.
    if (free(column + dc, row + dr) && free(column + dc, row) && free(column, row + dr)) {
      found.push({ cell: (row + dr) * COLUMNS + column + dc, step: Math.hypot(dc, dr) * CELL });
    }
  }
  return found;
}

/** Every free cell that can be reached from a point. */
export function reachableCells(from: Point, blocked: Uint8Array): Set<number> {
  const seen = new Set([nearestFree(from, blocked)]);
  for (const cell of seen) {
    for (const next of neighbors(cell, blocked)) {
      seen.add(next.cell);
    }
  }
  return seen;
}

function canWalkStraight(a: Point, b: Point, blocked: Uint8Array): boolean {
  const steps = Math.ceil(distance(a, b) / (CELL / 2));
  for (let step = 0; step <= steps; step++) {
    const x = a.x + ((b.x - a.x) * step) / steps;
    const z = a.z + ((b.z - a.z) * step) / steps;
    if (blocked[Math.floor(z / CELL) * COLUMNS + Math.floor(x / CELL)]) {
      return false;
    }
  }
  return true;
}

/** The corners of a short way from one point to another, including both. */
export function findPath(from: Point, to: Point): Point[] {
  const blocked = (floor ??= blockedCells());
  const start = nearestFree(from, blocked);
  const goal = nearestFree(to, blocked);
  const target = center(goal);
  const cost = new Map([[start, 0]]);
  const cameFrom = new Map<number, number>();
  const open = new Map([[start, distance(center(start), target)]]);
  while (open.size > 0) {
    let current = -1;
    let least = Infinity;
    for (const [cell, estimate] of open) {
      if (estimate < least) {
        least = estimate;
        current = cell;
      }
    }
    open.delete(current);
    if (current === goal) {
      break;
    }
    for (const { cell, step } of neighbors(current, blocked)) {
      const next = cost.get(current)! + step;
      if (next < (cost.get(cell) ?? Infinity)) {
        cost.set(cell, next);
        cameFrom.set(cell, current);
        open.set(cell, next + distance(center(cell), target));
      }
    }
  }
  const cells: Point[] = [];
  for (let cell: number | undefined = goal; cell !== undefined; cell = cameFrom.get(cell)) {
    cells.unshift(center(cell));
  }

  // Keep only the corners that are needed to get around something.
  const corners: Point[] = [cells[0]!];
  for (let at = 0; at < cells.length - 1;) {
    let next = cells.length - 1;
    while (next > at + 1 && !canWalkStraight(cells[at]!, cells[next]!, blocked)) {
      next--;
    }
    corners.push(cells[next]!);
    at = next;
  }
  return [from, ...corners, to].filter((point, index, all) => index === 0 || distance(point, all[index - 1]!) > 0.01);
}

export const pathLength = (path: readonly Point[]): number => path.reduce((sum, point, index) => sum + (index > 0 ? distance(path[index - 1]!, point) : 0), 0);

/** Where someone is after walking a part of a path, and which way they walk. */
export function alongPath(path: readonly Point[], walked: number): { at: Point; from: Point; to: Point } {
  let left = Math.max(0, walked);
  for (let index = 1; index < path.length; index++) {
    const from = path[index - 1]!;
    const to = path[index]!;
    const length = distance(from, to);
    if (left < length) {
      const part = left / length;
      return { at: { x: from.x + (to.x - from.x) * part, z: from.z + (to.z - from.z) * part }, from, to };
    }
    left -= length;
  }
  const to = path.at(-1)!;
  return { at: to, from: path.at(-2) ?? to, to };
}
