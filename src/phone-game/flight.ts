// The rules of Pigeon Commute: the pigeon, its bag of crumbs, the wires where it lands, and what ends a flight.
//
// A flight is plain data, so it can be saved. `step` returns the flight 8 ms later. Nothing here draws, reads the time or
// needs a browser.

import { buildCity } from "./city.ts";
import {
  type City, type Hazard, HAZARD_SIZE, type HazardKind, hazardPosition, speedAt, STREET, VIEW, type Wire, wireHeight,
} from "./world.ts";

/** Every step is equally long, so the game runs at the same speed on every screen. */
export const STEP_MS = 8;
const STEP_SECONDS = STEP_MS / 1000;

/** The pigeon stays here on the screen, and the city moves past it. */
export const PIGEON_X = 110;
/** Smaller than the drawing, so that a near miss is a miss. */
export const PIGEON_RADIUS = 7;
/** From the pigeon's middle down to its feet. */
export const FEET = 9;
const CEILING = 14;

const GRAVITY = 520;
const FASTEST_FALL = 280;
const FLAP_SPEED = 185;
/** How much weaker each crumb in the bag makes a flap. */
const CRUMB_WEIGHT = 0.07;
const CRUMB_REACH = 17;

export type Ending = "street" | HazardKind;

export interface Flight extends City {
  /** How far the city has moved to the left. */
  readonly distance: number;
  readonly y: number;
  readonly velocity: number;
  /** On a wire the pigeon is safe, and the city stands still until the next flap. */
  readonly perched: boolean;
  /** The last wire where the pigeon landed. */
  readonly stop: number;
  /** Crumbs that the pigeon carries. They count only after it lands. */
  readonly bag: number;
  readonly score: number;
  readonly ending: Ending | null;
}

/** Each crumb in the bag is worth one more than the one before: 1, 3, 6, 10, 15 … */
export const bagValue = (bag: number): number => (bag * (bag + 1)) / 2;

export const flapSpeed = (bag: number): number => FLAP_SPEED / (1 + bag * CRUMB_WEIGHT);

export function newFlight(seed: number): Flight {
  const start: Wire = { x: PIGEON_X - 62, width: 130, y: 128, stop: 0 };
  return withCity({
    random: seed,
    builtUntil: start.x + start.width,
    nextStop: 1,
    wires: [start],
    crumbs: [],
    hazards: [],
    distance: 0,
    y: wireHeight(start, PIGEON_X) - FEET,
    velocity: 0,
    perched: true,
    stop: 0,
    bag: 0,
    score: 0,
    ending: null,
  });
}

/** Builds the city ahead, and forgets what has left the screen. */
function withCity(flight: Flight): Flight {
  let city: City = flight;
  while (city.builtUntil < flight.distance + 2 * VIEW.width) {
    city = buildCity(city);
  }
  const gone = flight.distance - 80;
  return {
    ...flight,
    ...city,
    wires: city.wires.filter((wire) => wire.x + wire.width > gone),
    crumbs: city.crumbs.filter((crumb) => crumb.x > gone),
    hazards: city.hazards.filter((hazard) => hazardPosition(hazard).x > gone),
  };
}

function touches(hazard: Hazard, x: number, y: number): boolean {
  const { width, height } = HAZARD_SIZE[hazard.kind];
  const position = hazardPosition(hazard);
  const dx = Math.max(0, Math.abs(x - position.x) - width / 2);
  const dy = Math.max(0, Math.abs(y - position.y) - height / 2);
  return dx * dx + dy * dy < PIGEON_RADIUS * PIGEON_RADIUS;
}

/** The flight one step later. `flap` is true if the player pressed the button. */
export function step(flight: Flight, flap: boolean): Flight {
  if (flight.ending) {
    return flight;
  }
  // Traffic goes on while the pigeon rests, so waiting for a goose to pass is allowed.
  const hazards = flight.hazards.map((hazard) => hazard.x < flight.distance + VIEW.width + 50
    ? { ...hazard, age: hazard.age + STEP_SECONDS }
    : hazard);
  if (flight.perched && !flap) {
    return { ...flight, hazards };
  }

  const start = flap ? -flapSpeed(flight.bag) : flight.velocity;
  const falling = Math.min(FASTEST_FALL, start + GRAVITY * STEP_SECONDS);
  const y = Math.max(CEILING, flight.y + falling * STEP_SECONDS);
  const velocity = y === CEILING ? Math.max(0, falling) : falling;
  const distance = flight.distance + speedAt(flight.distance) * STEP_SECONDS;
  const x = distance + PIGEON_X;

  const crumbs = flight.crumbs.filter((crumb) => Math.hypot(crumb.x - x, crumb.y - y) > CRUMB_REACH);
  const bag = flight.bag + flight.crumbs.length - crumbs.length;
  const next: Flight = { ...flight, hazards, crumbs, bag, distance, y, velocity, perched: false };

  // Only from above. On the way up, the pigeon passes through a wire.
  const wire = velocity < 0 ? undefined : flight.wires.find((each) =>
    x >= each.x && x <= each.x + each.width
    && flight.y + FEET <= wireHeight(each, x - (distance - flight.distance)) + 0.01
    && y + FEET >= wireHeight(each, x));
  if (wire) {
    return withCity({
      ...next,
      y: wireHeight(wire, x) - FEET,
      velocity: 0,
      perched: true,
      stop: wire.stop,
      bag: 0,
      score: flight.score + bagValue(bag),
    });
  }

  const hit = hazards.find((hazard) => touches(hazard, x, y));
  const ending = hit?.kind ?? (y + PIGEON_RADIUS >= STREET ? "street" : null);
  return ending ? { ...next, ending } : withCity(next);
}
