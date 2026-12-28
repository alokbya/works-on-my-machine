// Everything that can happen in the game. Folders never call each other: they send these events and listen for them.
//
// An event is a fact in the past tense. The rules in src/core/rules.ts update the shared state first, and then every
// folder hears the event. An event that is not possible right now, such as walking away during the first standup
// (DAY-5), is dropped: nothing changes and nobody hears it.

import type { BuildOutcome, CommitId, ReviewRemark, ToolId } from "./computer.ts";
import type { MissionId } from "./missions.ts";
import type { BreakKind, HandheldItem, PersonPlace, Place, View } from "./office.ts";
import type { PersonId, Pronouns } from "./people.ts";
import type { Introduction, Score, Stage, Update } from "./story.ts";
import type { StoryMinutes } from "./time.ts";

export interface GameEvents {
  // Clock. Only src/core sends the last two.
  "clock/paused": object;
  "clock/resumed": object;
  "clock/minute-passed": { minutes: StoryMinutes };
  "clock/five-pm-reached": object;

  // Story. Only src/core sends "stage-entered", after any event that changes the stage.
  "story/stage-entered": { stage: Stage };
  "story/commute-finished": object;
  /** `name` is what coworkers say. Without a full name, the player has only this one. */
  "story/signature-created": { name: string; fullName?: string; pronouns: Pronouns };
  /** The player chose other names later, in Mail. */
  "story/names-changed": { name: string; fullName: string };
  "story/introduction-chosen": { introduction: Introduction };
  "story/stayed-late": object;
  /** Possible at 5 pm, while staying late, and before 5 pm when every ticket is closed (DAY-10). */
  "story/left-office": object;
  "story/update-given": { update: Update };
  "story/score-given": { score: Score };

  // Missions
  "mission/started": { mission: MissionId };
  "mission/problem-seen": { mission: MissionId };
  "mission/hint-given": { mission: MissionId };
  /** Possible only when the code on the test site solves the mission, and not during the choice at 5 pm. */
  "mission/ticket-closed": { mission: MissionId };

  // The player in the office
  "player/moved-to": { place: Place };
  "player/looked-at": { view: View };
  "player/picked-up": { item: HandheldItem };
  "player/put-down": object;
  /** The player walked up to a coworker or clicked on one. */
  "player/approached": { person: PersonId };
  /** The player and a coworker who talked are too far apart now, whoever of the two walked. */
  "player/walked-away": { person: PersonId };
  "break/finished": { kind: BreakKind };

  // Coworkers and opinion
  "chat/message-received": { id: string; from: PersonId; text: string };
  "chat/replied": { id: string; reply: string };
  /** The player looked at the chat window. */
  "chat/read": object;
  /** A coworker starts walking to the player's desk (PPL-2). */
  "visit/started": { person: PersonId; arrivesAt: StoryMinutes };
  /** The player has to look away from the monitor until the visit ends. */
  "visit/arrived": { person: PersonId };
  "visit/ended": { person: PersonId };
  "person/went-to": { person: PersonId; place: PersonPlace; arrivesAt: StoryMinutes };
  "opinion/changed": { by: number; reason: string };

  // The computer
  "computer/tool-opened": { tool: ToolId };
  "computer/tool-closed": object;
  /** PC-6: the screen turns blue and every window is gone. Two minutes later the computer starts again. */
  "computer/crashed": object;
  "computer/restarting": object;
  "computer/ready": object;
  /** PC-9. The windows stay while the computer is asleep. */
  "power/asleep": object;
  "power/awake": object;
  "power/off": object;
  /** After "off", or instead of it when the player chose "Restart". It takes as long as after a crash. */
  "power/starting": object;
  "power/on": object;
  /** The player opened a file or a folder in Files, on the desktop, or in Rash. src/shared/disk.ts says which program gets it. */
  "disk/opened": { path: string };
  "browser/navigated": { address: string };
  "web/searched": { query: string };
  /** Sent every time a page of the bank's app opens, also when it is the same page again. */
  "site/page-opened": { path: string; crashed: boolean };
  "database/queried": { sql: string };
  /** Sent every time a file comes into view in the code editor, also when its tab was already open. */
  "code/file-opened": { path: string };
  /** The player's own computer builds or runs tests now. "code/built" follows, unless the compiler itself fails. */
  "code/build-started": object;
  /** `unchanged`: the code is exactly the last commit, so the result says nothing about new work. */
  "code/built": { outcome: BuildOutcome; unchanged?: boolean };
  "code/committed": { commit: CommitId };
  /** The player's commits are on the server's master: after a pull request (PC-11), or after a push on days from before it. */
  "code/pushed": { commit: CommitId };
  /** PC-11: the player's commits are on a branch of the server, which is not master. */
  "code/branch-pushed": { branch: string; commit: CommitId };
  "code/pulled": { conflicts: boolean };
  /** `branch`: missing for master, the only one that goes to the test site. */
  "build-mule/started": { commit: CommitId; branch?: string };
  "build-mule/finished": { commit: CommitId; outcome: BuildOutcome; branch?: string };
  /**
   * The commit is now on the test site. `solved` lists every mission whose hidden checks pass with that commit.
   * Build Mule sends this after a build that passes, and Developer tools once for the starting code.
   */
  "site/deployed": { commit: CommitId; solved: readonly MissionId[] };

  /**
   * The change that solved a mission has been compared with the code before it, for Marcus (PPL-7). `remarks` begins with
   * the most important one. `again`: something else is on the test site now, and these are the ones that are still true.
   */
  "code/reviewed": { mission: MissionId; remarks: readonly ReviewRemark[]; again: boolean };

  // Pull requests (PC-11). On days that have them, "pull-request/reviewed" takes the place of "code/reviewed".
  "pull-request/opened": { number: number };
  /**
   * The newest version of a pull request has been compared with the code before it, for Marcus. Nobody knows yet whether it
   * solves anything. Without an open ticket `mission` is null. `remarks` is null when nobody could compare them.
   */
  "pull-request/reviewed": { number: number; mission: MissionId | null; remarks: readonly ReviewRemark[] | null };
  "pull-request/commented": { number: number; from: PersonId; text: string; approves?: boolean; replies?: readonly string[] };
  "pull-request/replied": { number: number; reply: string };
  /** "code/pushed" follows with the same commit. */
  "pull-request/merged": { number: number; commit: CommitId };

  // Phone game
  "phone/game-finished": { score: number };
}

export type GameEventType = keyof GameEvents;
export type GameEventOf<Type extends GameEventType> = { readonly type: Type } & Readonly<GameEvents[Type]>;
export type GameEvent = { [Type in GameEventType]: GameEventOf<Type> }[GameEventType];
