// The city that the pigeon flies through: its size, wires, crumbs, and everything that is in the way.
// Lengths are in units of a screen that is 480 wide and 270 high, and y grows downwards.

export const VIEW = { width: 480, height: 270 } as const;
/** The roofs of the cars. */
export const STREET = 238;
const WIRE_SAG = 7;

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Wire {
  /** The left pole. */
  readonly x: number;
  readonly width: number;
  /** The height at the poles. The wire hangs a little lower in the middle. */
  readonly y: number;
  /** The wire where the flight starts is stop 0. */
  readonly stop: number;
}

export type HazardKind = "truck" | "drone" | "goose" | "umbrella";

export interface Hazard {
  readonly kind: HazardKind;
  /** Where it was when it came into view. */
  readonly x: number;
  readonly y: number;
  /** Seconds since it came into view. */
  readonly age: number;
}

/** What the pigeon can be hit by. The drawings are slightly larger. */
export const HAZARD_SIZE: Readonly<Record<HazardKind, { readonly width: number; readonly height: number }>> = {
  truck: { width: 84, height: 56 },
  drone: { width: 32, height: 12 },
  goose: { width: 34, height: 11 },
  umbrella: { width: 28, height: 22 },
};

/** The part of the city that exists now. */
export interface City {
  /** The state of the random numbers that build the city. */
  readonly random: number;
  /** The city exists up to here. */
  readonly builtUntil: number;
  readonly nextStop: number;
  readonly wires: readonly Wire[];
  readonly crumbs: readonly Point[];
  readonly hazards: readonly Hazard[];
}

/** The city passes a little faster the further the pigeon gets. */
export const speedAt = (distance: number): number => Math.min(165, 108 + distance / 220);

export function wireHeight(wire: Wire, x: number): number {
  const along = Math.min(1, Math.max(0, (x - wire.x) / wire.width));
  return wire.y + WIRE_SAG * 4 * along * (1 - along);
}

export function hazardPosition({ kind, x, y, age }: Hazard): Point {
  switch (kind) {
    case "truck":
      return { x: x - 25 * age, y };
    case "drone":
      return { x, y: y + 20 * Math.sin(age * 1.7) };
    case "goose":
      return { x: x - 45 * age, y: y + 3 * Math.sin(age * 3) };
    case "umbrella":
      return { x: x - 16 * age + 8 * Math.sin(age * 1.3), y: y - 14 * age + 6 * Math.sin(age * 2.1) };
  }
}
