// Talking in person: Diane's visits (PPL-2, PPL-3), other visitors, and coworkers that the player walks up to.
//
// Every line has the moment when it appears. The screen only compares those moments with the clock, so a pause stops the
// talk, and a reload continues it.

import type { PersonId } from "../shared/people.ts";
import { hasCrashed, subject } from "../shared/state.ts";
import type { StoryMinutes } from "../shared/time.ts";
import { commandInPerson } from "./commands.ts";
import { clueInPerson, closeQuestion, hasFreshClue, planClue } from "./messages.ts";
import {
  change, type Desk, fill, isFree, type Line, needsHelp, now, once, openMission, pickText, pickUnused, roll, type Talk, wait,
} from "./state.ts";
import {
  BETWEEN_TALKS, BETWEEN_UPDATES, LONG_WAIT, OPINION, PATIENCE, QUIET_AFTER_DIANE, timeToSay, WALK_TO_DESK,
} from "./timing.ts";
import { ask as askForCommand } from "./words/commands.ts";
import { crashChoice, crashOpening, crashTopic, whileDown } from "./words/crash.ts";
import { darkOpenings, darkTopic } from "./words/power.ts";
import { noMoreClues, tryItFirst } from "./words/marcus.ts";
import * as words from "./words/talks.ts";
import type { Choice, Round } from "./words/types.ts";
import { dropIns, duringDuck, givesUp, onHerWay, openings, topics, waited, waitedLong } from "./words/visits.ts";

/** What the player says to Marcus for the next clue. */
const ASK_MARCUS: Choice = { text: "I'm stuck. Do you have a minute?", opinion: 0, answer: "", stuck: true };
const ASK_FOR_COMMAND: Choice = { text: askForCommand, opinion: 0, answer: "", command: true };

/** The coworker stays this long after the last words. */
const GOODBYE = 0.25;

/** Lets a coworker say these lines, one after the other, from this moment on. `until` is when the last one is said. */
function speak(desk: Desk, texts: readonly string[], from: StoryMinutes): { lines: Line[]; until: StoryMinutes } {
  let until = from;
  const lines = texts.map((text): Line => {
    const line = { who: "coworker" as const, text: fill(desk, text), at: until };
    until += wait(desk, timeToSay(line.text));
    return line;
  });
  return { lines, until };
}

function begin(desk: Desk, kind: Talk["kind"], person: PersonId, says: readonly string[], choices: readonly Choice[], next: Round | null): void {
  const { lines, until } = speak(desk, says, now(desk));
  const readyAt = choices.length > 0 ? until : until + wait(desk, GOODBYE);
  change(desk, {
    talk: { kind, person, topic: person==="marcus" ? subject(desk.game.getState()) : undefined, place: desk.game.getState().player.place, away: false, lines, choices, readyAt, next },
    talkedAt: { ...desk.own.getState().talkedAt, [person]: now(desk) },
  });
}

/** The person in the talk says one more thing, and then it ends. */
function endWith(desk: Desk, text: string): void {
  const { talk } = desk.own.getState();
  if (talk) {
    const { lines, until } = speak(desk, [text], now(desk));
    change(desk, { talk: { ...talk, lines: [...talk.lines, ...lines], choices: [], readyAt: until + wait(desk, GOODBYE), next: null } });
  }
}

// Visits

/** Sends someone to the player's desk. */
export function startVisit(desk: Desk, person: PersonId, reason: "no reply" | "drop-in", at: StoryMinutes): void {
  change(desk, { visit: { person, reason, arrivedAt: null, metOnTheWay: false } });
  desk.game.send({ type: "visit/started", person, arrivesAt: at + WALK_TO_DESK });
}

export function onVisitStarted(desk: Desk, person: PersonId): void {
  if (desk.own.getState().visit?.person !== person) {
    change(desk, { visit: { person, reason: "other", arrivedAt: null, metOnTheWay: false } });
  }
}

export function onVisitArrived(desk: Desk, person: PersonId): void {
  const { question, visit } = desk.own.getState();
  const reason = visit?.reason ?? "other";
  const excused = reason === "no reply" && question?.excused === true;
  const arrived = { person, reason, metOnTheWay: visit?.metOnTheWay ?? false, arrivedAt: now(desk), excused };
  change(desk, { visit: arrived, lastInterruptionAt: now(desk) });
  if (arrived.reason === "no reply") {
    closeQuestion(desk, "Diane came to your desk instead.");
    if (!arrived.metOnTheWay && !excused) {
      desk.game.send({ type: "opinion/changed", by: OPINION.dianeHadToCome, reason: "Diane had to come to the desk for an answer" });
    }
  }
  if (arrived.metOnTheWay || desk.game.getState().player.place === "desk") {
    beginVisit(desk);
  }
}

/** The player and the visitor are in the same place now. */
export function beginVisit(desk: Desk): void {
  const { visit, talk } = desk.own.getState();
  if (!visit || visit.arrivedAt === null || talk?.kind === "visit") {
    return;
  }
  const { person } = visit;
  if (person !== "diane") {
    const dropIn = pickUnused(desk, dropIns.filter((other) => other.person === person)) ?? dropIns.find((other) => other.person === person);
    if (dropIn) {
      begin(desk, "visit", person, [dropIn.ask], dropIn.choices, null);
    } else {
      // Nobody planned this visit, so this person has only a greeting.
      begin(desk, "visit", person, [pickText(desk, `greeting-${person}`, words.greetings[person].desk)], [words.marcusGoodbye], null);
    }
    return;
  }
  const waitedFor = now(desk) - visit.arrivedAt;
  const { computer: { power }, player } = desk.game.getState();
  const isDark = !visit.excused && (power?.phase === "asleep" || power?.phase === "off") && player.place === "desk"; // PC-9
  const opening = visit.metOnTheWay ? pickText(desk, "on-her-way", onHerWay)
    : waitedFor > LONG_WAIT ? pickText(desk, "waited-long", waitedLong)
    : waitedFor > 0.5 ? pickText(desk, "waited", waited)
    : visit.excused ? crashOpening
    : isDark ? pickText(desk, "dark", darkOpenings)
    : desk.own.getState().duck ? pickText(desk, "during-duck", duringDuck)
    : pickText(desk, "opening", openings);
  if (waitedFor > LONG_WAIT) {
    desk.game.send({ type: "opinion/changed", by: OPINION.dianeWaitedLong, reason: "Diane waited at an empty desk for a long time" });
  }
  // A day has fewer visits than topics. window.game can still ask for more.
  const topic = visit.excused ? crashTopic : isDark && once(desk, "visit/dark") ? darkTopic : pickUnused(desk, topics) ?? topics[Math.floor(roll(desk) * topics.length)]!;
  begin(desk, "visit", person, [opening, topic.rounds[0].ask], topic.rounds[0].choices, topic.rounds[1]);
}

export function onVisitEnded(desk: Desk, person: PersonId): void {
  const { nextChatterAt, talk } = desk.own.getState();
  change(desk, { visit: null, talk: talk?.kind === "visit" ? null : talk, lastInterruptionAt: now(desk) });
  if (person === "diane") {
    change(desk, { dianeHeardAt: now(desk), nextChatterAt: Math.max(nextChatterAt, now(desk) + QUIET_AFTER_DIANE) });
  }
}

// Walking up to someone

export function onApproached(desk: Desk, person: PersonId): void {
  const { game, own } = desk;
  const { people, player } = game.getState();
  const { talk, visit } = own.getState();
  if (people.whereabouts[person].place === "gone-home") {
    return;
  }
  if (people.visitor?.person === person) {
    if (!people.visitor.arrived) {
      change(desk, { visit: { person, reason: visit?.reason ?? "other", arrivedAt: null, metOnTheWay: true } });
      game.send({ type: "visit/arrived", person });
    } else if (talk?.kind === "visit") {
      comeBack(desk, talk, player.place);
    } else {
      beginVisit(desk);
    }
    return;
  }
  if (talk?.person === person || (people.visitor?.arrived && player.place === "desk")) {
    return;
  }
  beginWalkUp(desk, person);
}

function beginWalkUp(desk: Desk, person: PersonId): void {
  const { game, own } = desk;
  const last = own.getState().talkedAt[person];
  const mission = subject(game.getState());
  const helps = person === "marcus" && mission !== undefined && needsHelp(game.getState().missions[mission]);
  if (last !== undefined && now(desk) < last + BETWEEN_TALKS && !helps) {
    begin(desk, "walk-up", person, [pickText(desk, `busy-${person}`, words.busy[person])], [], null);
    return;
  }
  const atCoffee = game.getState().people.whereabouts[person].place === "coffee-machine";
  const isDown = hasCrashed(game.getState());
  const greeting = isDown && once(desk, `while-down/${person}`) ? whileDown[person] : pickText(desk, `greeting-${person}-${atCoffee ? "coffee" : "desk"}`, words.greetings[person][atCoffee ? "coffee" : "desk"]);
  begin(desk, "walk-up", person, [greeting], choicesFor(desk, person, helps), null);
}

/** What the player can say. A friendly word counts once a day for each coworker. */
function choicesFor(desk: Desk, person: PersonId, helps: boolean): Choice[] {
  const { own, game } = desk;
  const mission = openMission(desk);
  const friendly = (choices: readonly Choice[]): Choice => {
    const index = Math.floor(roll(desk) * choices.length);
    const choice = choices[index]!;
    return own.getState().used.includes(`friendly/${person}`) ? { ...choice, opinion: 0 } : choice;
  };
  switch (person) {
    case "marcus":
      return [...(helps ? [ASK_MARCUS, ASK_FOR_COMMAND] : []), friendly(words.marcusTalks), words.marcusGoodbye];
    case "gwen": {
      const useful = mission && game.getState().missions[mission].problemSeen ? words.gwenUseful[mission] : words.gwenNothingUseful;
      return [
        { text: "Seen anything strange in the app today?", opinion: 0, answer: useful },
        friendly(words.gwenTalks),
        words.gwenGoodbye,
      ];
    }
    case "sam":
      return [
        { text: "What are you changing today?", opinion: 0, answer: mission === "mission-3" ? words.samWorkMission3 : words.samWork },
        friendly(words.samTalks),
        words.samGoodbye,
        ...(!own.getState().invitedAt && now(desk)<16*60+15 && game.getState().story.stage==="work" ? [{
          text: "Stop by my desk later?", opinion: 0, answer: "Sure. If I can get away, I’ll come find you.", invite: true as const
        }] : []),
      ];
    case "diane": {
      const crash = hasCrashed(game.getState()) ? [crashChoice] : [];
      if (!mission) {
        return [friendly(words.dianeNoTicket), ...crash, words.dianeGoodbye];
      }
      const heardAt = own.getState().dianeHeardAt;
      const recently = heardAt !== null && now(desk) < heardAt + BETWEEN_UPDATES;
      const update = words.dianeUpdate[Math.floor(roll(desk) * words.dianeUpdate.length)]!;
      return [recently ? { ...update, opinion: 0 } : update, ...crash, words.dianeStuck, words.dianeGoodbye];
    }
  }
}

// Both

/** The player says one of the choices. Returns false if that is not possible now. */
export function choose(desk: Desk, index: number): boolean {
  const { game, own } = desk;
  const { talk } = own.getState();
  const choice = talk?.choices[index];
  const at = now(desk);
  if (!talk || !choice || at < talk.readyAt || game.getState().clock.paused || !isFree(desk)) {
    return false;
  }
  const { person, kind } = talk;
  if (choice.invite) change(desk,{invitedAt: at + 6});
  const said: Line = { who: "player", text: fill(desk, choice.text), at };
  const round = choice.stuck ? null : talk.next;
  const says = choice.stuck && person === "marcus" ? marcusHelps(desk) : choice.command ? [commandInPerson(desk)] : [choice.answer];
  const { lines, until } = speak(desk, [...says, ...(round ? [round.ask] : [])], at + wait(desk, timeToSay(said.text) * 0.5));
  change(desk, {
    talk: { ...talk, lines: [...talk.lines, said, ...lines], choices: round?.choices ?? [], readyAt: round ? until : until + wait(desk, GOODBYE), next: null },
  });

  const { opinion } = choice;
  if (opinion !== 0) {
    game.send({ type: "opinion/changed", by: opinion, reason: `Told ${person} in person: "${choice.text}"` });
    if (kind === "walk-up" && (person !== "diane" || !openMission(desk))) {
      once(desk, `friendly/${person}`);
    }
  }
  if (choice.stuck && person !== "marcus") {
    planClue(desk, until + 2);
  }
  if (kind === "walk-up" && person === "diane") {
    closeQuestion(desk, "Answered in person.");
    if (choice.text !== words.dianeGoodbye.text) {
      change(desk, { dianeHeardAt: at, checkIn: { after: at, share: 1, shift: 0 } });
    }
  }
  return true;
}

function marcusHelps(desk: Desk): string[] {
  if (hasFreshClue(desk)) {
    return [pickText(desk, "try-it-first", tryItFirst)];
  }
  const clue = clueInPerson(desk);
  return clue === null ? [pickText(desk, "no-more-clues", noMoreClues)] : ["All right. This is where I'd look.", clue];
}

/** The player is back with the visitor, and gets the full time again to answer. */
function comeBack(desk: Desk, talk: Talk, place: Talk["place"]): void {
  change(desk, { talk: { ...talk, place, away: false, readyAt: talk.away ? Math.max(talk.readyAt, now(desk)) : talk.readyAt } });
}

/** The player turned away from a coworker who is not a visitor. With a name, only a talk with that person ends. */
export function endWalkUp(desk: Desk, person?: PersonId): void {
  const { talk } = desk.own.getState();
  if (talk?.kind === "walk-up" && (person === undefined || talk.person === person)) {
    change(desk, { talk: null });
  }
}

/** The player went somewhere. A walk-up ends when the player leaves, and a visit goes on when the player is back. */
export function onPlayerMoved(desk: Desk, place: Talk["place"]): void {
  const { talk } = desk.own.getState();
  if (talk?.kind === "walk-up" && place !== talk.place) {
    endWalkUp(desk);
  } else if (talk?.kind === "visit" && place === "desk") {
    comeBack(desk, talk, place);
  } else if (talk?.kind === "visit" && place !== talk.place) {
    change(desk, { talk: { ...talk, away: true } });
  }
  if (place === "desk") {
    beginVisit(desk);
  }
}

/** Ends a talk when everything is said, or when the player says nothing for a long time. Runs whenever the clock moves. */
export function endTalkWhenDue(desk: Desk): void {
  const { talk } = desk.own.getState();
  const at = now(desk);
  if (!talk || at < talk.readyAt || !isFree(desk)) {
    return;
  }
  if (talk.choices.length === 0) {
    change(desk, { talk: null });
    if (talk.kind === "visit") {
      desk.game.send({ type: "visit/ended", person: talk.person });
    }
    return;
  }
  if (at < talk.readyAt + PATIENCE[talk.kind]) {
    return;
  }
  if (talk.kind === "walk-up") {
    change(desk, { talk: null });
  } else if (!talk.away) {
    endWith(desk, pickText(desk, "gives-up", givesUp));
    desk.game.send({ type: "opinion/changed", by: OPINION.noAnswerInPerson, reason: `Said nothing to ${talk.person} at the desk` });
  } else if (talk.person !== "diane") {
    // Only Diane waits for a player who walked away (PPL-3).
    change(desk, { talk: null });
    desk.game.send({ type: "visit/ended", person: talk.person });
  }
}
