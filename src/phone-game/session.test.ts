import { describe, expect, it, vi } from "vitest";
import { type Flight, STEP_MS } from "./flight.ts";
import { COUNT_MS, CRASH_MS, createSession, type Session } from "./session.ts";
import { createPilot } from "./test-pilot.ts";

const SEED = 2015;

function start(saved: Flight | null = null) {
  let seed = SEED;
  const onEnd = vi.fn<(flight: Flight) => void>();
  return { session: createSession({ saved, newSeed: () => seed++, onEnd }), onEnd };
}

function pass(session: Session, milliseconds: number, frame = 16): void {
  for (let passed = 0; passed < milliseconds; passed += frame) {
    session.frame(Math.min(frame, milliseconds - passed));
  }
}

/** Takes off and leaves the pigeon in the air. */
function takeOff(session: Session): void {
  session.press();
  pass(session, 320);
  expect(session.flight().perched).toBe(false);
}

/** Never flaps again. The pigeon may land on the first wires, so it takes off until it misses one. */
function crash(session: Session): void {
  for (let frame = 0; frame < 5000 && !session.flight().ending; frame++) {
    if (session.flight().perched) {
      session.press();
    }
    session.frame(16);
  }
  expect(session.flight().ending).not.toBeNull();
}

describe("the speed of the game", () => {
  /** Presses at the same moments, but with a different time between two frames. */
  function flyWithFrames(frames: readonly number[]): Flight {
    const { session } = start();
    const presses = [0, 480, 1200, 1680, 2160, 2640];
    let now = 0;
    for (let index = 0; now < 3120; index++) {
      if (presses.includes(now)) {
        session.press();
      }
      // Every frame ends at a press at the latest, so that each run presses at exactly the same moments.
      const nextPress = presses.find((press) => press > now) ?? 3120;
      const frame = Math.min(frames[index % frames.length]!, nextPress - now);
      session.frame(frame);
      now += frame;
    }
    return session.flight();
  }

  it("does not depend on the frame rate", () => {
    const at60 = flyWithFrames([16, 17, 17]);
    expect(at60.distance).toBeGreaterThan(100);
    expect(flyWithFrames([33, 34])).toEqual(at60); // 30 frames per second
    expect(flyWithFrames([7])).toEqual(at60); // 144
    expect(flyWithFrames([4])).toEqual(at60); // 240
    expect(flyWithFrames([5, 41, 12, 80, 3])).toEqual(at60); // a busy computer
  });

  it("slows down instead of jumping when the browser was busy for long", () => {
    const { session } = start();
    takeOff(session);
    const before = session.flight().distance;
    session.frame(5000);
    expect(session.flight().distance - before).toBeLessThan(20);
  });
});

describe("a break", () => {
  it("stops the flight at once, and presses do nothing", () => {
    const { session } = start();
    takeOff(session);
    const before = session.flight();
    session.setStill(true);
    session.press();
    pass(session, 5000);
    expect(session.flight()).toBe(before);
  });

  it("goes on after a countdown, from exactly the same moment", () => {
    const { session } = start();
    takeOff(session);
    const before = session.flight();
    session.setStill(true);
    session.setStill(false);
    const counts: number[] = [];
    for (let index = 0; index < 3; index++) {
      counts.push(session.count());
      session.press(); // Too early, so it does not count.
      pass(session, COUNT_MS);
      expect(session.flight()).toBe(before);
    }
    expect(counts).toEqual([3, 2, 1]);
    expect(session.count()).toBe(0);
    pass(session, 16);
    expect(session.flight().distance).toBeGreaterThan(before.distance);
    expect(session.flight().velocity).toBeGreaterThan(before.velocity); // No flap was left over.
  });

  it("needs no countdown on a wire, because nothing moves there", () => {
    const { session } = start();
    takeOff(session);
    const pilot = createPilot();
    for (let index = 0; index < 1000 && !session.flight().perched; index++) {
      if (pilot(session.flight())) {
        session.press();
      }
      session.frame(STEP_MS);
    }
    expect(session.flight()).toMatchObject({ perched: true, stop: 1 });
    session.setStill(true);
    session.setStill(false);
    expect(session.count()).toBe(0);
  });

  it("can last until the phone comes out again", () => {
    const first = start().session;
    takeOff(first);
    const saved = JSON.parse(JSON.stringify(first.toSave())) as Flight;
    const { session } = start(saved);
    expect([session.screen(), session.count()]).toEqual(["flying", 3]);
    expect(session.flight()).toEqual(first.flight());
  });
});

describe("a round", () => {
  it("starts with one press, ends once, and starts again with one press", () => {
    const { session, onEnd } = start();
    expect(session.screen()).toBe("start");
    pass(session, 1000);
    expect(session.flight().perched).toBe(true);
    expect(session.toSave()).toBeNull();

    crash(session);
    expect(onEnd).toHaveBeenCalledOnce();
    expect(onEnd.mock.calls[0]![0].score).toBe(session.flight().score);
    expect(session.toSave()).toBeNull();
    pass(session, CRASH_MS + 500);
    expect(session.screen()).toBe("result");
    pass(session, 5000);
    expect(onEnd).toHaveBeenCalledOnce();

    session.press();
    pass(session, 16);
    expect(session.screen()).toBe("flying");
    expect(session.flight()).toMatchObject({ score: 0, bag: 0, ending: null, perched: false });
  });

  it("ignores the presses that come just after the crash", () => {
    const { session } = start();
    crash(session);
    const over = session.flight();
    for (let index = 0; index < 8; index++) {
      session.press();
      pass(session, 100);
    }
    expect(session.flight()).toBe(over);
  });
});
