import { describe, expect, it } from "vitest";
import { bagValue, FEET, flapSpeed, type Flight, newFlight, PIGEON_RADIUS, PIGEON_X, step, STEP_MS } from "./flight.ts";
import { createPilot } from "./test-pilot.ts";
import { type Hazard, HAZARD_SIZE, type HazardKind, hazardPosition, STREET, type Wire, wireHeight } from "./world.ts";

const SEED = 2015;

/** A pigeon in the air, in a city with nothing in it except what the test puts there. */
function inAir(changes: Partial<Flight> = {}): Flight {
  return {
    ...newFlight(SEED), wires: [], crumbs: [], hazards: [], builtUntil: 1e9, y: 120, perched: false, ...changes,
  };
}

function fly(flight: Flight, seconds: number, flap: (flight: Flight) => boolean = () => false): Flight {
  let next = flight;
  for (let count = Math.round((seconds * 1000) / STEP_MS); count > 0; count--) {
    next = step(next, flap(next));
  }
  return next;
}

const wireBelow: Wire = { x: 50, width: 400, y: 160, stop: 4 };
const crumbsAhead = (count: number) => Array.from({ length: count }, (_, index) => ({ x: PIGEON_X + 3 + index, y: 125 }));
const hazardAt = (kind: HazardKind, x: number, y: number): Hazard => ({ kind, x, y, age: 0 });

describe("the button", () => {
  it("makes the pigeon rise, and gravity brings it down again", () => {
    const risen = fly(step(inAir(), true), 0.3);
    expect(risen.y).toBeLessThan(100);
    expect(fly(risen, 0.5).y).toBeGreaterThan(risen.y);
  });

  it("does less with every crumb in the bag", () => {
    const heights = [0, 3, 6, 12].map((bag) => fly(step(inAir({ bag }), true), 0.16).y);
    expect(heights).toEqual([...heights].sort((one, other) => one - other));
    expect(new Set(heights).size).toBe(heights.length);
    // Even a very full bag can be carried by someone who presses often enough.
    let sinceFlap = 0;
    const heavy = fly(inAir({ bag: 20 }), 3, () => ++sinceFlap % 20 === 0);
    expect(heavy.ending).toBeNull();
    expect(heavy.y).toBeLessThan(120);
    expect(flapSpeed(20)).toBeLessThan(flapSpeed(0) / 2);
  });

  it("never lets the pigeon leave through the top", () => {
    let sinceFlap = 0;
    const high = fly(inAir(), 5, () => ++sinceFlap % 20 === 0);
    expect(high.y).toBeGreaterThan(0);
    expect(high.ending).toBeNull();
  });
});

describe("the score", () => {
  it("counts crumbs only after a landing, and each one more than the last", () => {
    expect([0, 1, 2, 3, 4, 5].map(bagValue)).toEqual([0, 1, 3, 6, 10, 15]);
    const carrying = fly(inAir({ wires: [wireBelow], crumbs: crumbsAhead(4), score: 7 }), 0.1);
    expect([carrying.bag, carrying.score]).toEqual([4, 7]);
    const landed = fly(carrying, 1);
    expect(landed).toMatchObject({ perched: true, bag: 0, score: 17, stop: 4, ending: null });
  });

  it("loses the crumbs in the bag when the flight ends", () => {
    const over = fly(inAir({ crumbs: crumbsAhead(4), score: 7 }), 3);
    expect(over).toMatchObject({ ending: "street", bag: 4, score: 7 });
  });
});

describe("a wire", () => {
  it("carries the pigeon, and the city waits until the next flap", () => {
    const landed = fly(inAir({ wires: [wireBelow] }), 1);
    expect(landed.y).toBeCloseTo(wireHeight(wireBelow, landed.distance + PIGEON_X) - FEET, 5);
    const later = fly(landed, 60);
    expect([later.distance, later.y, later.perched]).toEqual([landed.distance, landed.y, true]);
    const off = fly(step(later, true), 0.2);
    expect(off.perched).toBe(false);
    expect(off.distance).toBeGreaterThan(landed.distance);
    expect(off.y).toBeLessThan(landed.y);
  });

  it("lets the pigeon through from below", () => {
    const below = inAir({ wires: [wireBelow], y: 172 });
    const through = fly(step(below, true), 0.3);
    expect(through.perched).toBe(false);
    expect(through.y + FEET).toBeLessThan(wireBelow.y);
    expect(fly(through, 1).perched).toBe(true);
  });

  it("keeps a resting pigeon safe while the traffic goes on", () => {
    const landed = fly(inAir({ wires: [wireBelow] }), 1);
    const goose = hazardAt("goose", landed.distance + PIGEON_X + 60, landed.y);
    const after = fly({ ...landed, hazards: [goose] }, 2);
    expect(after.ending).toBeNull();
    expect(hazardPosition(after.hazards[0]!).x).toBeLessThan(landed.distance + PIGEON_X);
  });
});

describe("what ends a flight", () => {
  it("is the street", () => {
    const over = fly(inAir(), 3);
    expect(over.ending).toBe("street");
    expect(over.y).toBeLessThan(STREET);
    expect(step(over, true)).toBe(over);
  });

  it.each(["truck", "drone", "goose", "umbrella"] as const)("is touching the %s, but not a near miss", (kind) => {
    const { width, height } = HAZARD_SIZE[kind];
    const ahead = PIGEON_X + width / 2 + PIGEON_RADIUS;
    expect(fly(inAir({ hazards: [hazardAt(kind, ahead + 4, 120)] }), 0.1).ending).toBe(kind);
    // Just above the pigeon, which is falling.
    const above = 120 - height / 2 - PIGEON_RADIUS - 6;
    expect(fly(inAir({ hazards: [hazardAt(kind, ahead + 4, above)], velocity: 60 }), 0.4).ending).toBeNull();
  });
});

describe("the same seed", () => {
  function record(seed: number, seconds: number): Flight {
    const pilot = createPilot();
    return fly(newFlight(seed), seconds, pilot);
  }

  it("always gives the same city and, with the same presses, the same flight", () => {
    expect(record(SEED, 12)).toEqual(record(SEED, 12));
    expect(newFlight(SEED).crumbs).toEqual(newFlight(SEED).crumbs);
    expect(newFlight(SEED).hazards).not.toEqual(newFlight(SEED + 1).hazards);
  });

  it("goes on in the same way after it was saved as plain data", () => {
    const halfway = record(SEED, 5);
    const restored = JSON.parse(JSON.stringify(halfway)) as Flight;
    expect(restored).toEqual(halfway);
    expect(fly(restored, 5, createPilot())).toEqual(fly(halfway, 5, createPilot()));
  });
});

it("builds cities that a careful player can survive", () => {
  for (const seed of [1, 22, 333]) {
    const pilot = createPilot();
    const flight = fly(newFlight(seed), 45, pilot);
    expect(flight.ending, `seed ${seed}`).toBeNull();
    expect(flight.stop, `seed ${seed}`).toBeGreaterThan(6);
    expect(flight.score, `seed ${seed}`).toBeGreaterThan(40);
  }
}, 60_000);
