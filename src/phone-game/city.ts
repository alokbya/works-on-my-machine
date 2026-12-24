// Builds the city from random numbers, one stop at a time: what is in the way, crumbs, and then a wire to land on.
// The same seed always builds the same city.

import { type City, type Hazard, HAZARD_SIZE, type HazardKind, type Point, speedAt, STREET, type Wire } from "./world.ts";

/** The first stop where each kind can appear. It always appears there, so the player meets them one at a time. */
const FIRST_STOP: Readonly<Record<HazardKind, number>> = { truck: 2, drone: 3, goose: 5, umbrella: 7 };

/** Time to react between two things in the way, at any speed. */
const SECONDS_BETWEEN = 1.1;
const HIGHEST = 48;
const LOWEST = 205;

/** Mulberry32, a small public domain generator. */
function createRandom(seed: number) {
  let state = seed | 0;
  function next(): number {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  }
  return {
    between: (low: number, high: number) => low + next() * (high - low),
    pick: <Item>(items: readonly Item[]): Item => items[Math.floor(next() * items.length)]!,
    state: () => state,
  };
}
type Random = ReturnType<typeof createRandom>;

const within = (y: number) => Math.min(LOWEST, Math.max(HIGHEST, y));

function placeHazard(random: Random, kind: HazardKind, x: number, wireY: number): Hazard {
  switch (kind) {
    case "truck":
      return { kind, x: x + 40, y: STREET - HAZARD_SIZE.truck.height / 2, age: 0 };
    case "drone":
      return { kind, x, y: random.between(75, 180), age: 0 };
    case "goose": {
      // It may fly past a resting pigeon, so it keeps away from the height of the last wire.
      const y = random.between(55, 185);
      const tooClose = Math.abs(y - wireY) < 34;
      return { kind, x: x + 70, y: tooClose ? wireY + (wireY > 120 ? -48 : 48) : y, age: 0 };
    }
    case "umbrella":
      return { kind, x: x + 30, y: random.between(170, 215), age: 0 };
  }
}

export function buildCity(city: City): City {
  const random = createRandom(city.random);
  const stop = city.nextStop;
  const start = city.builtUntil;
  const lastWireY = city.wires.at(-1)?.y ?? 128;
  const spacing = speedAt(start) * SECONDS_BETWEEN;
  const crumbs: Point[] = [];
  const hazards: Hazard[] = [];
  let x = start;

  if (stop === 1) {
    // Nothing in the way yet. The first flap from the wire already catches the first crumb.
    crumbs.push({ x: start - 30, y: 88 }, { x: start + 50, y: 108 }, { x: start + 125, y: 122 });
    x += 170;
  } else {
    const known = (Object.keys(FIRST_STOP) as HazardKind[]).filter((kind) => FIRST_STOP[kind] <= stop);
    const count = Math.min(4, 1 + Math.floor(stop / 3));
    crumbs.push({ x: x + 45, y: within(lastWireY + random.between(-45, 25)) });
    x += 0.9 * spacing;
    for (let index = 0; index < count; index++) {
      const fresh = index === 0 ? known.find((kind) => FIRST_STOP[kind] === stop) : undefined;
      const hazard = placeHazard(random, fresh ?? random.pick(known), x, lastWireY);
      hazards.push(hazard);
      // One crumb close to the trouble, on the side with more room, and one where it is quiet.
      const above = hazard.y > 125;
      const gap = HAZARD_SIZE[hazard.kind].height / 2 + random.between(30, 50);
      crumbs.push({ x: x + random.between(-15, 15), y: within(hazard.y + (above ? -gap : gap)) });
      if (index % 2 === 0) {
        crumbs.push({ x: x + spacing / 2, y: random.between(75, 185) });
      }
      x += spacing;
    }
    x += 0.4 * spacing;
  }

  const wire: Wire = {
    x,
    width: random.between(130, 165),
    y: stop === 1 ? 150 : random.between(95, 165),
    stop,
  };
  return {
    ...city,
    random: random.state(),
    builtUntil: wire.x + wire.width,
    nextStop: stop + 1,
    wires: [...city.wires, wire],
    crumbs: [...city.crumbs, ...crumbs],
    hazards: [...city.hazards, ...hazards],
  };
}
