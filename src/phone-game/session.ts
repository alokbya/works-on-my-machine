// What the phone shows: the start screen, a flight, or its result. Also when a flight stands still, and how it goes on.
// It hears about time and key presses only through its functions, so the tests can play it without a browser.

import { type Flight, newFlight, step, STEP_MS } from "./flight.ts";

export type Screen = "start" | "flying" | "result";

/** After a break in mid-air, the player sees 3, 2, 1 before the pigeon moves again. */
export const COUNT_MS = 600;
const COUNT_FROM = 3;
/** The crash stays visible for a moment. Presses do nothing until the result is there, so a late flap skips nothing. */
export const CRASH_MS = 900;
const RESULT_REST_MS = 250;
/** After a longer gap between two frames the game slows down instead of jumping ahead. */
const LONGEST_FRAME_MS = 100;

interface Options {
  /** A flight that the player interrupted, or null. */
  readonly saved: Flight | null;
  readonly newSeed: () => number;
  /** Called once for each flight, at the moment of the crash. */
  readonly onEnd: (flight: Flight) => void;
  /** Called after each step, for drawings that need to know what just happened. */
  readonly onStep?: (before: Flight, after: Flight, flapped: boolean) => void;
}

export function createSession({ saved, newSeed, onEnd, onStep }: Options) {
  let screen: Screen = saved ? "flying" : "start";
  let flight = saved ?? newFlight(newSeed());
  let still = false;
  let countdown = 0;
  let presses = 0;
  let leftover = 0;
  /** Time since the crash. */
  let sinceEnd = 0;

  const isInAir = () => screen === "flying" && !flight.perched && !flight.ending;
  const startCountdown = () => {
    countdown = isInAir() ? COUNT_FROM * COUNT_MS : 0;
    presses = 0;
    leftover = 0;
  };
  startCountdown();

  return {
    /** The one button. */
    press(): void {
      if (still || countdown > 0 || (screen === "flying" && flight.ending)) {
        return;
      }
      if (screen === "result") {
        if (sinceEnd < CRASH_MS + RESULT_REST_MS) {
          return;
        }
        flight = newFlight(newSeed());
        leftover = 0;
      }
      screen = "flying";
      presses++;
    },

    /** Stops everything at once, or lets it go on. In mid-air it goes on after a countdown. */
    setStill(next: boolean): void {
      if (next !== still) {
        still = next;
        startCountdown();
      }
    },

    /** Real time passed. */
    frame(milliseconds: number): void {
      if (still) {
        return;
      }
      const passed = Math.min(milliseconds, LONGEST_FRAME_MS);
      if (countdown > 0) {
        countdown = Math.max(0, countdown - passed);
        return;
      }
      if (flight.ending) {
        sinceEnd += passed;
        if (sinceEnd >= CRASH_MS) {
          screen = "result";
        }
        return;
      }
      if (screen !== "flying") {
        return;
      }
      leftover += passed;
      while (leftover >= STEP_MS && !flight.ending) {
        leftover -= STEP_MS;
        const flap = presses > 0;
        presses = Math.max(0, presses - 1);
        const before = flight;
        flight = step(before, flap);
        onStep?.(before, flight, flap);
      }
      if (flight.ending) {
        leftover = 0;
        presses = 0;
        sinceEnd = 0;
        onEnd(flight);
      }
    },

    screen: () => screen,
    flight: () => flight,
    /** Seconds since the last step, so that a drawing can show the exact moment between two steps. */
    ahead: () => (isInAir() ? leftover / 1000 : 0),
    /** 3, 2, 1, or 0 when the game runs. */
    count: () => Math.ceil(countdown / COUNT_MS),
    /** The flight to continue later, or null if there is nothing to continue. */
    toSave: (): Flight | null => (screen === "flying" && !flight.ending ? flight : null),
  };
}

export type Session = ReturnType<typeof createSession>;
