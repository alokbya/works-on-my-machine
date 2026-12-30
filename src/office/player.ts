// What the player does in the office: walking from place to place, coffee, the window loop, the stall and the notebook.
// The 3D scene and the plain buttons both use this file, so the story hears the same events from both. It needs no
// browser and no 3D, so the tests can play it.

import type { GameEvent } from "../shared/events.ts";
import type { Place } from "../shared/office.ts";
import type { Game, OwnData } from "../shared/parts.ts";
import type { PersonId } from "../shared/people.ts";
import { clockPace, type GameState } from "../shared/state.ts";
import { STAGES } from "../shared/story.ts";
import { LATEST, type StoryMinutes } from "../shared/time.ts";
import { distance, LOOP, LOOP_REACH, placeAt, placeOf, type Pose, STAND_UP, START } from "./layout.ts";

/** The office's private data, saved with the game. Raise `stateVersion` in index.tsx when its shape changes. */
export interface OfficeState {
  /** Null while the player is outside. */
  readonly pose: Pose | null;
  /** The points of the window loop that the player has passed since the last whole loop, or since sitting down. */
  readonly loop: readonly number[];
  /** When the coffee is ready, or null if the machine is not working on one. */
  readonly coffeeReadyAt: StoryMinutes | null;
  /** Where the player's own cup is. */
  readonly cup: "none" | "hand" | "desk";
  /** How far the player has walked, in meters. The keys are explained until the player knows them. */
  readonly walked: number;
}

export const newOfficeState = (): OfficeState => ({ pose: null, loop: [], coffeeReadyAt: null, cup: "none", walked: 0 });

/** Five real seconds. */
const BREWING_MINUTES = 0.5;

export type Own = OwnData<OfficeState>;

const change = (own: Own, part: Partial<OfficeState>): void => own.setState({ ...own.getState(), ...part });

/** Whether the player may walk around and use things. False during both standups and the choice at 5 pm (DAY-5). */
export const isFree = (state: GameState): boolean => STAGES[state.story.stage].free;

/** Whether the player talks to the rubber duck (OFF-8). */
export const atDuck = ({ player }: GameState): boolean => player.holding === "duck";

/** Whether the player looks at the monitor from the chair. After a talk with the duck, the view goes back to it. */
export const atMonitor = (state: GameState): boolean =>
  state.player.place === "desk" && state.player.view === "monitor" && !atDuck(state);

/**
 * Whether the office has the player's attention. Only then may it listen to keys, because the phone game, the code
 * editor and every text field use the same ones.
 */
export const hasAttention = (state: GameState): boolean =>
  isFree(state) && !state.desk.section && !state.clock.paused && !state.player.holding && state.player.place !== "outside" && !atMonitor(state);

/**
 * Puts the player where the story says. Another folder may have moved the player, and a stage may start somewhere else.
 * Runs once per game, from the part's `start`.
 */
export function followTheStory(game: Game, own: Own): void {
  const follow = () => {
    const { place } = game.getState().player;
    const { pose } = own.getState();
    if (place === "outside") {
      if (pose) {
        change(own, { pose: null });
      }
    } else if (!pose || placeOf(pose) !== place) {
      change(own, { pose: START[place] });
    }
  };
  follow();
  game.listen(({ type }) => {
    if (type === "player/moved-to" || type === "story/stage-entered") {
      follow();
    }
  });
}

/** Tells the story that the player is somewhere else now. Returns false if that is not possible at the moment. */
function goTo(game: Game, own: Own, place: Place, pose: Pose): boolean {
  if (game.getState().player.place === place) {
    change(own, { pose });
    return true;
  }
  const before = own.getState();
  change(own, { pose }); // First, so that followTheStory finds the player already there.
  if (game.send({ type: "player/moved-to", place })) {
    return true;
  }
  own.setState(before);
  return false;
}

/** Remembers the spot for a reload. */
export function rememberPose(own: Own, pose: Pose, walked = 0): void {
  change(own, { pose, walked: own.getState().walked + walked });
}

/** The player's feet moved. Tells the story about new places, and counts the points of the window loop. */
export function walkedTo(game: Game, own: Own, pose: Pose): void {
  const place = placeAt(pose);
  if (place !== game.getState().player.place) {
    goTo(game, own, place, pose);
  }
  const { loop } = own.getState();
  const passed = LOOP.findIndex((point, index) => !loop.includes(index) && distance(point, pose) < LOOP_REACH);
  if (passed >= 0) {
    if (loop.length + 1 < LOOP.length) {
      change(own, { loop: [...loop, passed], pose });
    } else {
      change(own, { loop: [], pose });
      game.send({ type: "break/finished", kind: "window-loop" });
    }
  }
}

export function sitDown(game: Game, own: Own, seat: NonNullable<Pose["seat"]>): boolean {
  const seated = goTo(game, own, seat, START[seat]);
  if (seated) {
    const { cup } = own.getState();
    change(own, { loop: [], cup: seat === "desk" && cup === "hand" ? "desk" : cup });
  }
  return seated;
}

export function standUp(game: Game, own: Own, yaw?: number): boolean {
  const { pose } = own.getState();
  if (!pose?.seat) {
    return false;
  }
  const { seat } = pose;
  const next: Pose = { ...STAND_UP[seat], yaw: yaw ?? pose.yaw, pitch: 0, seat: null };
  if (!goTo(game, own, placeAt(next), next)) {
    return false;
  }
  if (seat === "bathroom-stall") {
    game.send({ type: "break/finished", kind: "bathroom" });
  }
  return true;
}

export type CoffeeStep = "start" | "wait" | "take";

export function coffeeStep(own: OfficeState, minutes: StoryMinutes): CoffeeStep {
  if (own.coffeeReadyAt === null) {
    return "start";
  }
  // The clock stops just before midnight. The coffee machine does not.
  return minutes >= Math.min(own.coffeeReadyAt, LATEST) ? "take" : "wait";
}

export function useCoffeeMachine(game: Game, own: Own): void {
  const { minutes } = game.getState().clock;
  switch (coffeeStep(own.getState(), minutes)) {
    case "start":
      change(own, { coffeeReadyAt: minutes + BREWING_MINUTES * clockPace(game.getState()) });
      break;
    case "take":
      change(own, { coffeeReadyAt: null, cup: "hand" });
      game.send({ type: "break/finished", kind: "coffee" });
      break;
    case "wait":
      break;
  }
}

export const look = (game: Game, view: "monitor" | "room"): boolean => game.send({ type: "player/looked-at", view });
export const approach = (game: Game, person: PersonId): boolean => game.send({ type: "player/approached", person });
/** OFF-9. Possible at the desk only, where the headphones have their place. */
export const useHeadphones = (game: Game): boolean => game.send({ type: game.getState().player.headphones ? "headphones/taken-off" : "headphones/put-on" });
export const HEADPHONES_LABEL = { on: "Take off your headphones", off: "Put on your headphones" } as const;
export const takeOut = (game: Game, item: Extract<GameEvent, { type: "player/picked-up" }>["item"]): boolean => game.send({ type: "player/picked-up", item });
