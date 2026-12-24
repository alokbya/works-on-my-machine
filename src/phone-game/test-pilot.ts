// Only for the checks: a pilot that looks two seconds ahead, to prove that a flight can be survived.

import { bagValue, type Flight, step } from "./flight.ts";
import { STREET } from "./world.ts";

const LOOK_AHEAD_STEPS = 260;
const HEIGHTS = [40, 60, 80, 100, 120, 140, 160, 180, 200, 215];
/** A person does not press faster than this. */
const STEPS_BETWEEN_FLAPS = 18;

/** Flaps whenever the pigeon falls below the height. */
const wantsFlap = (flight: Flight, height: number, sinceFlap: number): boolean =>
  sinceFlap >= STEPS_BETWEEN_FLAPS && flight.velocity >= 0 && (flight.y > height || flight.y > STREET - 25);

function judge(flight: Flight, height: number, sinceFlap: number): number {
  let next = flight;
  let since = sinceFlap;
  for (let index = 0; index < LOOK_AHEAD_STEPS; index++) {
    const flap = wantsFlap(next, height, since);
    since = flap ? 0 : since + 1;
    next = step(next, flap);
    if (next.ending) {
      return index - 10_000;
    }
    if (next.perched) {
      return 1000 + next.score - index / 10;
    }
  }
  return bagValue(next.bag);
}

/** Returns a function that says, for each step, whether to flap. */
export function createPilot(): (flight: Flight) => boolean {
  let height = 100;
  let sinceFlap = STEPS_BETWEEN_FLAPS;
  let sincePlan = Infinity;
  return (flight) => {
    if (flight.perched) {
      sinceFlap = 0;
      sincePlan = Infinity;
      return true;
    }
    if (sincePlan >= 12) {
      const scores = HEIGHTS.map((each) => judge(flight, each, sinceFlap));
      height = HEIGHTS[scores.indexOf(Math.max(...scores))]!;
      sincePlan = 0;
    }
    sincePlan++;
    const flap = wantsFlap(flight, height, sinceFlap);
    sinceFlap = flap ? 0 : sinceFlap + 1;
    return flap;
  };
}
