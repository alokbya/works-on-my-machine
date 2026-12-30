// Explaining a problem to the rubber duck (OFF-8). The player writes it in their own words, sentence by sentence. The
// duck says nothing. After the last sentence, the character may notice a step of the work that they skipped.
//
// The game does not understand what the player writes, and does not pretend to. What the character notices comes from
// what the player has done since the ticket arrived.

import { subject } from "../shared/state.ts";
import type { GameEvent } from "../shared/events.ts";
import { LATEST } from "../shared/time.ts";
import { plan } from "./messages.ts";
import { change, type Desk, type DuckLine, isFree, now, once, openMission, pickText, type PeopleState, wait, type Work } from "./state.ts";
import { DUCK_SILENCE, DUCK_THOUGHT } from "./timing.ts";
import { reactions } from "./words/chatter.ts";
import * as words from "./words/duck.ts";

/** Longer sentences are not explanations anymore. */
export const LONGEST_SENTENCE = 400;

export type Duck = NonNullable<PeopleState["duck"]>;

/** Moments near midnight, where the clock stops, still come. */
const later = (desk: Desk, minutes: number): number => Math.min(now(desk) + wait(desk, minutes), LATEST);

function begin(desk: Desk): void {
  const text = once(desk, "duck/met") ? words.firstMeeting : pickText(desk, "duck-meeting", words.meetings);
  const questions = openMission(desk) ? words.questions : words.questionsWithoutTicket;
  change(desk, { duck: { topic:subject(desk.game.getState()), lines: [{ who: "story", text, at: now(desk) }], questions } });
}

/** Whether the duck has finished saying nothing. */
export const isReady = ({ lines }: Duck, minutes: number): boolean => lines.every(({ at }) => at <= minutes);

/** The player says one sentence. Returns false if that is not possible now. */
export function explain(desk: Desk, sentence: string): boolean {
  const { duck } = desk.own.getState();
  if (!duck || duck.questions.length === 0 || !isFree(desk) || desk.game.getState().clock.paused || !isReady(duck, now(desk))) {
    return false;
  }
  const text = sentence.trim().slice(0, LONGEST_SENTENCE);
  const answer = text ? pickText(desk, "duck-silence", words.silences) : pickText(desk, "duck-nothing-said", words.nothingSaid);
  const questions = text ? duck.questions.slice(1) : duck.questions;
  const lines: DuckLine[] = [
    ...text ? [{ who: "player" as const, text, at: now(desk) }] : [],
    { who: "story", text: answer, at: later(desk, DUCK_SILENCE) },
  ];
  if (questions.length === 0) {
    lines.push({ who: "thought", text: notice(desk), at: later(desk, DUCK_SILENCE + DUCK_THOUGHT) });
    if (desk.game.getState().story.stage === "work" && once(desk, "reaction/duck")) {
      plan(desk, { kind: "reaction", ...reactions.duck, due: now(desk) + 3 });
    }
  }
  change(desk, { duck: { topic:duck.topic, lines: [...duck.lines, ...lines], questions } });
  return true;
}

const ABOUT_CODE = {
  "untouched": null,
  "did not compile": "didNotCompile",
  "tests failed": "testsFailed",
  "stopped": "stopped",
  "passed": "passed",
  "committed": "committed",
  "on a branch": "onABranch",
  "pushed": "pushed",
  "build failed": "buildFailed",
  "on the test site": "stillWrong",
} as const satisfies Record<Work["code"], keyof typeof words.noticed | null>;

/** What is true right now, from the most to the least useful. */
const duckTopic = (desk: Desk) => desk.own.getState().duck?.topic ?? subject(desk.game.getState());
function possibleNotices(desk: Desk): (keyof typeof words.noticed)[] {
  const mission = duckTopic(desk);
  if (!mission) {
    return ["noTicket"];
  }
  const { problemSeen, solved } = desk.game.getState().missions[mission];
  if (solved) {
    return ["solved"];
  }
  if (!problemSeen) {
    return ["notSeen"];
  }
  const { work } = desk.own.getState();
  if (!work || mission !== openMission(desk)) {
    return []; // The ticket arrived in a version of the game without the duck.
  }
  const aboutCode = ABOUT_CODE[work.code];
  return [
    ...aboutCode ? [aboutCode] : [],
    ...work.lookedAtData ? [] : ["noDatabase" as const],
    ...work.searched ? [] : ["noSearch" as const],
    ...aboutCode ? [] : ["nothingTried" as const],
  ];
}

function notice(desk: Desk): string {
  const mission = duckTopic(desk);
  const found = possibleNotices(desk).find((name) => once(desk, `duck/${mission ?? "no ticket"}/${name}`));
  return found ? words.noticed[found] : pickText(desk, "duck-nothing-noticed", words.nothingNoticed);
}

// What the player has done for the open ticket

const isShared = (code: Work["code"]): boolean => ["committed", "on a branch", "pushed", "build failed", "on the test site"].includes(code);

function remember(desk: Desk, part: Partial<Work>): void {
  const { work } = desk.own.getState();
  if (work) {
    change(desk, { work: { ...work, ...part } });
  }
}

/** What is left of the player's work when a ticket comes back (PC-11). */
const CAME_BACK = { "build": "build failed", "master": "build failed", "closed": "committed", "not merged": "on a branch", "not solved": "on the test site", "no test": "on the test site" } as const satisfies Record<string, Work["code"]>;

/** Runs after everything else that this folder does with an event, so that Diane still sees whom she interrupts. */
export function onEventForDuck(desk: Desk, event: GameEvent): void {
  const { duck, work } = desk.own.getState();
  if (/^(code|build-mule)\//.test(event.type) && "mission" in event && event.mission !== openMission(desk)) {
    return; // PC-11: it belongs to a ticket that is in review.
  }
  switch (event.type) {
    case "player/picked-up":
      return event.item === "duck" ? begin(desk) : undefined;
    case "player/put-down":
    case "player/moved-to":
    case "visit/arrived":
    case "story/stage-entered":
      return duck ? change(desk, { duck: null }) : undefined;
    case "mission/started":
      // Rowkeeper may still be in front from the ticket before.
      return change(desk, { work: { lookedAtData: desk.game.getState().computer.openTool === "rowkeeper", searched: false, code: "untouched" } });
    case "mission/needs-work":
      return event.mission === openMission(desk) ? remember(desk, { code: CAME_BACK[event.because] }) : undefined;
    case "computer/tool-opened":
      return event.tool === "rowkeeper" ? remember(desk, { lookedAtData: true }) : undefined;
    case "database/queried":
      return remember(desk, { lookedAtData: true });
    case "web/searched":
      return remember(desk, { searched: true });
    case "code/built":
      if (event.outcome === "passed" && event.partial) {
        return undefined; // One test that passes says nothing about the others.
      }
      if (event.outcome === "passed" && event.unchanged) {
        // Nothing new works. After a commit, the commit is still the last thing that happened.
        return remember(desk, { code: work && isShared(work.code) ? work.code : "untouched" });
      }
      return remember(desk, { code: event.outcome });
    case "code/committed":
      return remember(desk, { code: "committed" });
    case "code/branch-pushed":
      return remember(desk, { code: "on a branch" });
    case "code/pushed":
      return remember(desk, { code: "pushed" });
    case "build-mule/finished":
      // Coworkers push too. And after another build at the desk, the older one is old news.
      if (event.branch) {
        return work?.code === "on a branch" && event.outcome !== "passed" ? remember(desk, { code: "build failed" }) : undefined;
      }
      return work?.code === "pushed" ? remember(desk, { code: event.outcome === "passed" ? "on the test site" : "build failed" }) : undefined;
  }
}
