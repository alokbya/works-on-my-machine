// Small helpers for the scenes. Every scene is a drawing of one moment: the same time always gives the same picture.
// So pausing is only a clock that stops, and a reload continues in the middle of a movement.

export type Point = readonly [x: number, y: number];

export const clamp = (value: number, low = 0, high = 1): number => Math.min(high, Math.max(low, value));
/** From 0 to 1 between two moments, slow at both ends. */
export function ease(time: number, from: number, to: number): number {
  const part = clamp((time - from) / (to - from));
  return part * part * (3 - 2 * part);
}
/** From 0 to 1 between two moments, at one speed. */
export const steady = (time: number, from: number, to: number): number => clamp((time - from) / (to - from));
export const mix = (from: number, to: number, part: number): number => from + (to - from) * part;

export const points = (...list: readonly Point[]): string => list.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");

/** Where the knee or the elbow is, for a limb of two pieces. `side` is 1 or -1: the way it bends. */
export function joint([x1, y1]: Point, [x2, y2]: Point, upper: number, lower: number, side: 1 | -1): Point {
  const distance = Math.min(Math.hypot(x2 - x1, y2 - y1), upper + lower - 0.1);
  const along = (upper * upper - lower * lower + distance * distance) / (2 * distance);
  const out = Math.sqrt(Math.max(0, upper * upper - along * along)) * side;
  const angle = Math.atan2(y2 - y1, x2 - x1);
  return [
    x1 + along * Math.cos(angle) - out * Math.sin(angle),
    y1 + along * Math.sin(angle) + out * Math.cos(angle),
  ];
}
