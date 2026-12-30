// The state that every folder may read. Only events change it. It is saved with the game, so it holds plain data only.

import { newDesk, type DeskState } from "./desk.ts";
import type { CommitId, ToolId } from "./computer.ts";
import type { CoworkerRequestProgress } from "./coworker-requests.ts";
import { FIRST_MISSIONS, MISSION_IDS, type MissionId, type MissionProgress } from "./missions.ts";
import type { HandheldItem, PhoneApp, Place, View, Whereabouts } from "./office.ts";
import { PERSON_IDS, type PersonId, type Pronouns, THEY } from "./people.ts";
import type { Introduction, Score, Stage, Update } from "./story.ts";
import { COFFEE_PACE, type Day, RESTART_LASTS, type StoryMinutes, WORKDAY_START } from "./time.ts";

/**
 * The one crash of a day. It is planned when the day starts, and then waits for a moment when the player looks at the
 * monitor and nobody visits. "ready": the computer works again, and the player has not seen that yet.
 */
export interface Crash {
  readonly phase: "planned" | "blue" | "restarting" | "ready" | "over";
  /** When this phase began. For a planned crash: the earliest moment for it. */
  readonly since: StoryMinutes;
}

/** PC-9: what the player did with the computer's power. "ready": it is on again, and the player has not seen that yet. */
export interface Power {
  readonly phase: "asleep" | "off" | "restarting" | "ready";
  readonly since: StoryMinutes;
}

export interface GameState {
  readonly desk: DeskState;
  readonly clock: {
    readonly day: Day;
    readonly minutes: StoryMinutes;
    readonly paused: boolean;
  };
  readonly story: {
    readonly stage: Stage;
    readonly introduction: Introduction | null;
    readonly stayedLate: boolean;
    readonly update: Update | null;
    readonly score: Score | null;
  };
  readonly player: {
    /** What coworkers call the player. Empty until the player creates the email signature (DAY-3). */
    readonly name: string;
    /** For the signature, commits and tickets. Empty for as long as `name` is. */
    readonly fullName: string;
    readonly pronouns: Pronouns;
    readonly place: Place;
    readonly view: View;
    readonly holding: HandheldItem | null;
    /** OFF-9: the headphones are on the player's head, and not on the desk. Missing until the player puts them on. */
    readonly headphones?: boolean;
    /** BRK-4: how many cups the player has had today, and until when they help. */
    readonly coffee: { readonly cups: number; readonly helpsUntil: StoryMinutes };
  };
  /** The tickets of this day, in the order in which they arrive. */
  readonly today: readonly MissionId[];
  readonly missions: Readonly<Record<MissionId, MissionProgress>>;
  /** PC-14: the coworkers' pull requests of this day, in the order in which they open. Missing on days from an earlier version. */
  readonly coworkerRequests?: readonly CoworkerRequestProgress[];
  readonly people: {
    /** The team's hidden opinion of the player, from 0 to 100. */
    readonly opinion: number;
    readonly unreadMessages: number;
    readonly whereabouts: Readonly<Record<PersonId, Whereabouts>>;
    /** Someone who is walking to the player's desk or waiting there. */
    readonly visitor: { readonly person: PersonId; readonly arrived: boolean } | null;
    /** Someone and the player talk in person right now. Missing while nobody does. */
    readonly talking?: true;
  };
  readonly computer: {
    readonly openTool: ToolId | null;
    readonly showBuild?: number;
    readonly browserAddress: string;
    /** The commit that the test site runs. */
    readonly deployed: CommitId | null;
    /** PC-6: missing on nine days out of ten, and on days from an earlier version. */
    readonly crash?: Crash;
    /** PC-9: missing while the computer is simply on. */
    readonly power?: Power;
  };
  readonly phone: {
    readonly bestScore: number;
    /** What the phone shows when the player takes it out. Missing or null: its start screen. */
    readonly app?: PhoneApp | null;
  };
}

/**
 * The ticket that the player works on. Since PC-11, the next ticket arrives while the last one is in review, so more than
 * one can be open. The oldest one that still needs the player comes first.
 */
export function currentMission({ today, missions }: Pick<GameState, "today" | "missions">): MissionId | undefined {
  const open = today.filter((id) => missions[id].status === "open");
  const isWaiting = (id: MissionId) => missions[id].inReview === true || missions[id].closedEarly === true;
  return open.find((id) => !isWaiting(id) && !missions[id].solved) ?? open.find((id) => !isWaiting(id)) ?? open.at(-1);
}

/** The invented search engine's start page. */
export const BROWSER_HOME = "lookabout.example";

/** The bank's test site. The Browser window shows the bank's app here and on LOCAL_SITE, and the invented web elsewhere. */
export const TEST_SITE = "test.thirdprairie.example";

/** PC-11: pull requests, and the server for Git. Developer tools draws the pages. */
export const REQUESTS_SITE = "git.thirdprairie.example";

/** The bank's app on the player's own computer in the story: the code in the editor, before anybody else has it. */
export const LOCAL_SITE = "localhost:5000";

function forEach<Key extends string, Value>(keys: readonly Key[], value: Value): Record<Key, Value> {
  return Object.fromEntries(keys.map((key) => [key, value])) as Record<Key, Value>;
}

export const NEW_MISSION: MissionProgress = { status: "waiting", problemSeen: false, hintsGiven: 0, solved: false };

export const NO_COFFEE: GameState["player"]["coffee"] = { cups: 0, helpsUntil: 0 };

/**
 * `crashAt`: the earliest moment for a crash (PC-6). Left out: the computer behaves today. `coworkerRequests`: the pull
 * requests that coworkers open today (PC-14).
 */
export function newGameState(today: readonly MissionId[] = FIRST_MISSIONS, crashAt?: StoryMinutes, coworkerRequests: readonly string[] = []): GameState {
  return {
    desk: newDesk(),
    clock: { day: "tuesday", minutes: WORKDAY_START, paused: false },
    story: { stage: "commute", introduction: null, stayedLate: false, update: null, score: null },
    player: { name: "", fullName: "", pronouns: THEY, place: "outside", view: "room", holding: null, coffee: NO_COFFEE },
    today,
    missions: forEach(MISSION_IDS, NEW_MISSION),
    coworkerRequests: coworkerRequests.map((id) => ({ id, status: "planned", comments: [] })),
    people: {
      opinion: 50,
      unreadMessages: 0,
      whereabouts: forEach(PERSON_IDS, { place: "own-desk", from: "own-desk", arrivesAt: WORKDAY_START }),
      visitor: null,
    },
    computer: {
      openTool: null, browserAddress: BROWSER_HOME, deployed: null,
      ...crashAt !== undefined && { crash: { phase: "planned", since: crashAt } },
    },
    phone: { bestScore: 0 },
  };
}

/** Whether a coffee helps right now, so that the clock runs slower (BRK-4). */
export const coffeeHelps = ({ clock, player }: GameState): boolean => clock.minutes < player.coffee.helpsUntil;

/**
 * How fast the story's clock runs, compared with a time without coffee. Short waits, such as for a coworker's next
 * sentence or for Build Mule, are measured in story minutes too. Multiply them by this, so that a coffee does not make
 * the player wait longer.
 */
export const clockPace = (state: GameState): number => coffeeHelps(state) ? COFFEE_PACE : 1;

/** What is special about the computer right now, because of a crash (PC-6) or because of the player (PC-9). */
export type ComputerPhase = Power["phase"] | "blue";

/** Undefined: the computer works, and the player knows that. */
export const computerPhase = ({ computer: { crash, power } }: GameState): ComputerPhase | undefined =>
  power?.phase ?? (crash?.phase === "planned" || crash?.phase === "over" ? undefined : crash?.phase);

/** Whether the computer is of no use right now. */
export const isComputerDown = (state: GameState): boolean => ![undefined, "ready"].includes(computerPhase(state));

/** Whether that is the computer's own fault (PC-6). */
export const hasCrashed = (state: GameState): boolean => isComputerDown(state) && !state.computer.power;

/**
 * Whether this is a good moment for a planned crash (PC-6): at work, in front of the player's eyes, and not during a
 * visit. Nobody should come back to an empty desktop and wonder.
 */
export const canCrash = ({ computer, people, player, story }: GameState): boolean => computer.crash?.phase === "planned" && !computer.power
  && story.stage === "work" && player.view === "monitor" && !player.holding && !people.visitor;

/** How much of the restart is done, from 0 to 1, in steps of one story minute. */
export function restartDone({ clock, computer: { crash, power } }: GameState): number {
  const start = [power, crash].find((one) => one?.phase === "restarting");
  return start ? Math.min(1, Math.floor(clock.minutes - start.since) / RESTART_LASTS) : 0;
}

/**
 * Whether the player can go home now: at 5 pm, while staying late (DAY-8), or when every ticket is closed (DAY-10). A ticket
 * that was closed before the merge is enough, because Marcus merges its pull request early on Wednesday (PC-11).
 */
export function canLeaveOffice(state: GameState): boolean {
  switch (state.story.stage) {
    case "five-pm":
    case "late":
      return true;
    case "work":
      return state.today.every((id) => state.missions[id].status === "closed" || state.missions[id].closedEarly);
    default:
      return false;
  }
}

export function subject(state: GameState): MissionId | undefined {
  const id = state.desk.focus;
  return id && state.missions[id].status === "open" ? id : currentMission(state);
}
