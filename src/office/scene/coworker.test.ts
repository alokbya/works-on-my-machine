// How a coworker moves, picture by picture, with the real figures.

import { readFileSync } from "node:fs";
import { MeshLambertMaterial, PlaneGeometry, Quaternion } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { PERSON_IDS, type PersonId } from "../../shared/people.ts";
import type { GameState } from "../../shared/state.ts";
import type { Whereabouts } from "../../shared/office.ts";
import { COFFEE_PACE } from "../../shared/time.ts";
import { COWORKER_SPOTS, distance, type Point, VISITOR } from "../layout.ts";
import { Coworker } from "./coworker.ts";
import { SmoothClock } from "./story-clock.ts";

const PICTURES_PER_SECOND = 60;
const FAR_AWAY: Point = { x: 1, z: 14 };

async function load(id: PersonId): Promise<Coworker> {
  const file = readFileSync(new URL(`../models/${id}.glb`, import.meta.url));
  const model = await new GLTFLoader().parseAsync(new Uint8Array(file).buffer, "");
  return new Coworker(id, model, new MeshLambertMaterial(), new PlaneGeometry(), new MeshLambertMaterial());
}

/** The office with one coworker in it, and a story clock that moves four times per second, as in the game. */
class Office {
  readonly #clock = new SmoothClock();
  readonly #person: Coworker;
  #seconds = 0;
  #whereabouts: Whereabouts;
  player: Point = FAR_AWAY;
  paused = false;
  /** A coffee slows the clock, but nobody walks slower because of it (BRK-4). */
  coffee = false;

  constructor(person: Coworker, place: Whereabouts["place"]) {
    this.#person = person;
    this.#whereabouts = { place, from: place, arrivesAt: 600 };
  }

  get minutes(): number {
    return 600 + (Math.floor(this.#seconds * 4) / 40) * (this.coffee ? COFFEE_PACE : 1);
  }

  goTo(place: Whereabouts["place"], minutes: number): void {
    this.#whereabouts = { place, from: this.#whereabouts.place, arrivesAt: this.minutes + minutes };
  }

  play(seconds: number, afterEach: () => void = () => {}): void {
    for (let picture = 0; picture < seconds * PICTURES_PER_SECOND; picture++) {
      const passed = 1 / PICTURES_PER_SECOND;
      this.#seconds += this.paused ? 0 : passed;
      const state = {
        clock: { minutes: this.minutes, paused: this.paused },
        player: { coffee: { cups: 1, helpsUntil: this.coffee ? 1000 : 0 } },
        story: { stage: "work" },
        people: { whereabouts: { [this.#person.id]: this.#whereabouts } },
      } as unknown as GameState;
      this.#person.update(state, this.#clock.update(state, passed), this.paused ? 0 : passed, this.player);
      afterEach();
    }
  }
}

/** How far the head is turned away from the chest, in radians. */
function headTurn(person: Coworker): number {
  person.root.updateMatrixWorld(true);
  const head = person.root.getObjectByName("Head")!;
  return head.quaternion.angleTo(new Quaternion());
}

beforeAll(() => {
  vi.stubGlobal("self", globalThis); // The loader asks for it.
  return () => vi.unstubAllGlobals();
});

describe.each(PERSON_IDS)("%s", (id) => {
  it("looks at a player who comes close, and the head never turns farther than a neck can", async () => {
    const person = await load(id);
    const office = new Office(person, "own-desk");
    office.play(1);
    const { x, z, yaw } = COWORKER_SPOTS[id]["own-desk"];
    const alone = headTurn(person);
    // Beside the chair, where the head has to turn as far as it can.
    office.player = { x: x + Math.cos(yaw) * 1.2, z: z - Math.sin(yaw) * 1.2 };
    let farthest = 0;
    office.play(20, () => (farthest = Math.max(farthest, headTurn(person))));
    expect(farthest).toBeGreaterThan(0.8);
    expect(farthest).toBeLessThan(alone + 1.6);

    office.paused = true;
    const before = headTurn(person);
    office.play(2);
    expect(headTurn(person)).toBeCloseTo(before, 5);
  });

  it.each([false, true])("leaves the player's desk at once, and walks evenly (after a coffee: %s)", async (coffee) => {
    const person = await load(id);
    const office = new Office(person, "player-desk");
    office.coffee = coffee;
    office.play(2);
    expect(distance(person.at, VISITOR)).toBeLessThan(0.01);
    office.goTo("own-desk", 1);
    const steps: number[] = [];
    let last = { ...person.at };
    let step = { x: 0, z: 0 };
    let turnedBack = 0;
    office.play(15, () => {
      const next = { x: person.at.x - last.x, z: person.at.z - last.z };
      turnedBack += next.x * step.x + next.z * step.z < 0 ? 1 : 0;
      steps.push(Math.hypot(next.x, next.z));
      [step, last] = [next, { ...person.at }];
    });
    expect(distance(person.at, COWORKER_SPOTS[id]["own-desk"])).toBeLessThan(0.01);
    expect(steps.slice(0, 30).reduce((sum, length) => sum + length, 0)).toBeGreaterThan(0.3); // In the first half second
    // Someone who jumps back and forth between two pictures looks blurred. A sharp corner on the way counts as one.
    expect(turnedBack).toBeLessThan(3);
    expect(Math.max(...steps)).toBeLessThan(0.025);
    const walking = steps.filter((length) => length > 0);
    expect(walking.reduce((sum, length) => sum + length, 0) / walking.length * PICTURES_PER_SECOND).toBeCloseTo(1.35, 1);
    expect(person.isOnTheWay).toBe(false);
  });
});
