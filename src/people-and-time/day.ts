// Decides, minute by minute, who does what next: messages, visits, trips to the coffee machine, hints.
//
//   a mission's message is due ─┐
//   Diane wants an update ──────┼─► once per minute, at most one of them happens ─► chat, or a walk to the desk
//   someone feels like chatting ┘

import type { GameEvent, GameEventOf, GameEventType } from "../shared/events.ts";
import { HINTS_PER_MISSION, type MissionId } from "../shared/missions.ts";
import type { Game, OwnData } from "../shared/parts.ts";
import type { BreakKind } from "../shared/office.ts";
import type { PersonId } from "../shared/people.ts";
import type { Stage } from "../shared/story.ts";
import { COFFEE_HELPS, type StoryMinutes, WORKDAY_START } from "../shared/time.ts";
import {
  closeQuestion, deliver, deliverQuestion, excuseQuestion, isInConversation, keepForeignMessage, offerExcuse, onReplied, plan,
  planClue, takeFromPlan, writeNote,
} from "./messages.ts";
import {
  around, change, type Desk, fill, isFree, needsHelp, now, once, openMission, type PeopleState, pickText, pickUnused, type PlannedMessage, roll,
} from "./state.ts";
import { finishCoworkerRequests, followCoworkerRequests, onAskedForReview, planRequestsForReview } from "./coworker-requests.ts";
import { onRequestReplied, onRequestReviewed, writeComments } from "./pull-requests.ts";
import { onReviewed, write } from "./review.ts";
import { onEventForDuck } from "./rubber-duck.ts";
import * as timing from "./timing.ts";
import {
  endTalkWhenDue, endWalkUp, onApproached, onPlayerMoved, onVisitArrived, onVisitEnded, onVisitStarted, startVisit,
} from "./talks.ts";
import { brokenPromises, checkIns } from "./words/check-ins.ts";
import { chatter, lateMessages, reactions } from "./words/chatter.ts";
import { afterwards } from "./words/crash.ts";
import { freeClue } from "./words/marcus.ts";
import { morning, noTest, notMerged, notSolved, reopened, reopenedByMarcus } from "./words/pull-requests.ts";
import { thoughts, tooMuchCoffee } from "./words/thoughts.ts";
import { waitingForBuild } from "./progress.ts";
import { dropIns } from "./words/visits.ts";

const isBetween = (at: StoryMinutes, [from, to]: readonly [StoryMinutes, StoryMinutes]): boolean => at >= from && at < to;

/** A message to which Diane expects a reply. */
const isQuestion = ({ from, replies }: PlannedMessage): boolean => from === "diane" && replies.length > 0;
/** A question that is only a "quick update", so it takes the place of one of Diane's own check-ins. */
const isCheckIn = (message: PlannedMessage): boolean => message.kind === "mission" && isQuestion(message) && !message.useful;

export function runDay(game: Game, own: OwnData<PeopleState>): void {
  const desk: Desk = { game, own };
  game.listen((event) => {
    onEvent(desk, event);
    onEventForDuck(desk, event);
  });
  game.subscribe(() => {
    endTalkWhenDue(desk);
    writeComments(desk);
  });
  tellAboutTalks(desk);
}

/** Whoever has to be quiet during a conversation, such as the music (OFF-9), hears when one begins and ends. */
function tellAboutTalks({ game, own }: Desk): void {
  const isTalking = () => own.getState().talk?.away === false;
  let told = game.getState().people.talking === true;
  const tell = () => {
    if (isTalking() !== told) {
      told = !told;
      game.send({ type: told ? "talk/started" : "talk/ended" });
    }
  };
  own.subscribe(tell);
  tell(); // A day from an earlier version can begin in the middle of a talk.
}

function onEvent(desk: Desk, event: GameEvent): void {
  switch (event.type) {
    case "clock/minute-passed":
      followCoworkerRequests(desk, event.minutes);
      if (desk.own.getState().report) waitingForBuild(desk);
      return everyMinute(desk, event.minutes);
    case "story/stage-entered":
      return onStageEntered(desk, event.stage);
    case "mission/started":
      startCheckIns(desk);
      planMissionMessages(desk, event.type, event.mission);
      return promiseFreeClue(desk, timing.FREE_CLUE_AT_LATEST);
    case "mission/problem-seen":
      change(desk, { problemSeenAt: now(desk) });
      planMissionMessages(desk, event.type, event.mission);
      return promiseFreeClue(desk, timing.FREE_CLUE_AFTER_PROBLEM);
    case "mission/ticket-closed":
      return onTicketClosed(desk, event.mission);
    case "mission/closed-early":
      return onClosedEarly(desk, event.mission);
    case "mission/needs-work":
      return onNeedsWork(desk, event);
    case "code/pushed":
      dropQuestionAboutMerge(desk, event.mission);
      return planMissionMessages(desk, event.type, event.mission);
    case "code/committed":
      return planMissionMessages(desk, event.type, event.mission);
    case "code/pulled":
      if (event.conflicts) {
        react(desk, "conflict", reactions.conflict, 2);
      }
      return;
    case "build-mule/finished":
      return onBuildFinished(desk, event.outcome === "passed");
    case "site/deployed":
      return onDeployed(desk, event.solved);
    case "code/reviewed":
      return onReviewed(desk, event);
    case "pull-request/reviewed":
      return onRequestReviewed(desk, event);
    case "pull-request/replied":
      return onRequestReplied(desk, event);
    case "computer/crashed":
      return excuseQuestion(desk);
    case "computer/ready":
      return onComputerReady(desk);
    case "chat/message-received":
      return keepForeignMessage(desk, event.id, event.from, event.text);
    case "chat/replied":
      return onReplied(desk, event.id, event.reply);
    case "visit/started":
      return onVisitStarted(desk, event.person);
    case "visit/arrived":
      return onVisitArrived(desk, event.person);
    case "visit/ended":
      return onVisitEnded(desk, event.person);
    case "player/approached":
      return onApproached(desk, event.person);
    case "player/walked-away":
      return endWalkUp(desk, event.person);
    case "player/moved-to":
      onPlayerMoved(desk, event.place);
      if (event.place === "desk") {
        backAtTheDesk(desk);
      }
      return;
    case "player/looked-at":
      return event.view === "monitor" ? endWalkUp(desk) : undefined;
    case "break/finished":
      return onBreakFinished(desk, event.kind);
  }
}

// The stages of the day

function onStageEntered(desk: Desk, stage: Stage): void {
  const at = now(desk);
  // The rules bring everyone back to their desk or home, and end every visit.
  change(desk, { visit: null, talk: null, errands: [], report:null, invitedAt:null });
  if (stage === "work") {
    change(desk, {
      workStartedAt: at,
      lastInterruptionAt: at,
      nextChatterAt: at + timing.QUIET_AFTER_STANDUP + 3 + roll(desk) * 8,
      nextDropInAt: at + timing.FIRST_DROP_IN + around(desk, 10),
      errands: timing.ERRANDS.map(({ person, at: average, minutes }) => {
        const leavesAt = average + around(desk, 8);
        return { person, leavesAt, backAt: leavesAt + minutes };
      }),
    });
    if (desk.own.getState().requests) {
      plan(desk, { kind: "reaction", ...morning, due: at, useful: true });
    }
    planRequestsForReview(desk);
    return;
  }
  closeQuestion(desk);
  finishCoworkerRequests(desk);
  if (stage === "late") {
    change(desk, {
      lastInterruptionAt: at,
      // Everyone has gone home. What still helps arrives, and the rest does not.
      planned: [
        ...desk.own.getState().planned.filter(({ useful }) => useful),
        ...lateMessages.map(({ from, text, after, needsTicket, replies = [] }) => ({
          kind: "late" as const, from, text, due: at + after, mission: null, useful: false, replies, needsTicket: needsTicket ?? false,
        })),
      ],
    });
  }
}

// Every minute, at most one thing

function everyMinute(desk: Desk, at: StoryMinutes): void {
  const { game, own } = desk;
  if (!isFree(desk)) {
    return;
  }
  const { people, story } = game.getState();
  const { visitor } = people;
  if (visitor) {
    const { visit } = own.getState();
    if (!visitor.arrived && at >= people.whereabouts[visitor.person].arrivesAt) {
      game.send({ type: "visit/arrived", person: visitor.person });
    } else if (visitor.arrived && visitor.person !== "diane" && !own.getState().talk && at >= (visit?.arrivedAt ?? 0) + timing.DROP_IN_WAITS) {
      game.send({ type: "visit/ended", person: visitor.person }); // Only Diane waits for the player (PPL-3).
    } else if (visitor.arrived && !own.getState().talk && game.getState().player.place === "desk") {
      // Should not happen. But a visitor who says nothing would keep the player from the monitor for the whole day.
      game.send({ type: "visit/ended", person: visitor.person });
    }
    return;
  }
  moveCoworkers(desk, at);
  if (own.getState().talk) {
    return;
  }

  const asked = nextPlanned(desk, at, ({ kind }) => kind === "answer" || kind === "clue");
  if (asked) {
    send(desk, asked, at);
    return;
  }
  const { question } = own.getState();
  if (question && at >= question.comesAt && at <= timing.LAST_VISIT && story.stage === "work") {
    startVisit(desk, "diane", "no reply", at);
    return;
  }
  if (isTooSoon(own.getState(), at)) {
    return;
  }
  if (sendPlanned(desk, at) || story.stage !== "work") {
    return;
  }
  // The first of these that is due happens.
  void (giveFreeClue(desk, at) || checkIn(desk, at) || dropIn(desk, at) || chat(desk, at));
}

function isTooSoon({ workStartedAt, lastInterruptionAt }: PeopleState, at: StoryMinutes): boolean {
  return at < lastInterruptionAt + timing.BETWEEN_INTERRUPTIONS || at < (workStartedAt ?? WORKDAY_START) + timing.QUIET_AFTER_STANDUP;
}

function nextPlanned(desk: Desk, at: StoryMinutes, fits: (message: PlannedMessage) => boolean): PlannedMessage | undefined {
  return desk.own.getState().planned.filter((message) => message.due <= at && fits(message)).sort((a, b) => a.due - b.due)[0];
}

function send(desk: Desk, message: PlannedMessage, at: StoryMinutes): void {
  takeFromPlan(desk, message);
  if (message.needsTicket && !openMission(desk)) {
    return;
  }
  if (message.opens) {
    if (!desk.game.send({ type: "coworker-request/opened", request: message.opens })) {
      return; // Nobody asks for a review of something that is not there.
    }
    onAskedForReview(desk);
  }
  if (isQuestion(message) && message.kind === "mission" && desk.game.getState().story.stage === "work") {
    askForUpdate(desk, message, at);
  } else {
    deliver(desk, message, at);
  }
}

/**
 * What the missions and the day's events have planned. Diane's plain questions wait for her next check-in. A pull request
 * that somebody else can review as well (PC-14) waits for Diane, and for the times when the player works in peace.
 */
function sendPlanned(desk: Desk, at: StoryMinutes): boolean {
  const { question } = desk.own.getState();
  const message = nextPlanned(desk, at, (planned) => !isCheckIn(planned) && !isInConversation(desk, planned.from)
    && !(planned.opens && (question || isQuietTime(at))));
  if (message) {
    send(desk, message, at);
  }
  return message !== undefined;
}

// Diane's check-ins (PPL-1)

/** A new mission: the first check-in comes earlier than the ones after it. */
function startCheckIns(desk: Desk): void {
  change(desk, { checkIn: { after: now(desk), share: timing.FIRST_CHECK_IN, shift: around(desk, 3) } });
}

/** When Diane asks next. It moves with the opinion: a low one brings it closer. A mission's own question may come earlier. */
export function nextCheckInAt({ game, own }: Desk, from: "diane" | "mission" = "diane"): StoryMinutes {
  const { people, story } = game.getState();
  const { checkIn: { after, share, shift }, dianeHeardAt } = own.getState();
  const interval = timing.checkInInterval(people.opinion, story.introduction) * (from === "mission" ? timing.MISSION_QUESTION : 1);
  const due = after + interval * share + shift;
  return Math.max(due, dianeHeardAt === null ? 0 : dianeHeardAt + timing.AFTER_DIANE_HEARD);
}

function askForUpdate(desk: Desk, message: Pick<PlannedMessage, "from" | "text" | "replies">, at: StoryMinutes): void {
  const { nextChatterAt } = desk.own.getState();
  deliverQuestion(desk, message, at);
  change(desk, {
    checkIn: { after: at, share: 1, shift: around(desk, 5) },
    nextChatterAt: Math.max(nextChatterAt, at + timing.QUIET_AFTER_DIANE),
  });
}

function checkIn(desk: Desk, at: StoryMinutes): boolean {
  const { game, own } = desk;
  const { planned, promise } = own.getState();
  const mission = openMission(desk);
  if (!mission || isInConversation(desk, "diane") || at > timing.LAST_CHECK_IN || game.getState().missions[mission].solved || game.getState().missions[mission].closedEarly) {
    return false;
  }
  const isDue = at >= nextCheckInAt(desk);
  if (isDue && promise === mission) {
    const broken = pickUnused(desk, brokenPromises);
    change(desk, { promise: null });
    if (broken) {
      game.send({ type: "opinion/changed", by: timing.OPINION.brokenPromise, reason: "Said \"nearly done\", and it was not" });
      askForUpdate(desk, { from: "diane", ...broken }, at);
      return true;
    }
  }
  // The mission's own questions fit better than the general ones, so a general one makes room for them.
  const fromMission = planned.filter(isCheckIn).sort((a, b) => a.due - b.due)[0];
  if (fromMission && fromMission.due <= at + timing.AFTER_DIANE_HEARD) {
    if (fromMission.due > at || at < nextCheckInAt(desk, "mission")) {
      return false;
    }
    send(desk, fromMission, at);
    return true;
  }
  const general = isDue && !waitingForBuild(desk) ? pickUnused(desk, checkIns) : undefined;
  if (general) {
    askForUpdate(desk, { from: "diane", ...general }, at);
  }
  return general !== undefined;
}

// Coworkers without a reason

const isQuietTime = (at: StoryMinutes): boolean => timing.QUIET_TIMES.some((time) => isBetween(at, time));

function dropIn(desk: Desk, at: StoryMinutes): boolean {
  const { game, own } = desk;
  const { dianeHeardAt, nextDropInAt, question, used, invitedAt } = own.getState();
  const invited = !!invitedAt && at>=invitedAt;
  const { people, player, story } = game.getState();
  if (
    (!invited && (story.introduction !== "joking" || at < nextDropInAt)) || at > timing.LAST_DROP_IN || isQuietTime(at) || question
    || player.place !== "desk" || nextCheckInAt(desk) < at + 10
    || (dianeHeardAt !== null && at < dianeHeardAt + timing.DROP_IN_AFTER_DIANE)
  ) {
    return false;
  }
  if (invited && people.whereabouts.sam.place==="own-desk" && people.whereabouts.sam.arrivesAt<=at) {
    change(desk,{invitedAt:null,nextDropInAt:at+timing.BETWEEN_DROP_INS});
    startVisit(desk,"sam","drop-in",at);
    return true;
  }
  if (invited) return false;
  const next = dropIns.find(({ id, person }) => !used.includes(id) && people.whereabouts[person].place === "own-desk");
  if (!next) {
    return false;
  }
  change(desk, { nextDropInAt: at + timing.BETWEEN_DROP_INS + around(desk, 15) });
  startVisit(desk, next.person, "drop-in", at);
  return true;
}

function chat(desk: Desk, at: StoryMinutes): boolean {
  const { game, own } = desk;
  const { messages, nextChatterAt, problemSeenAt, question } = own.getState();
  // Nobody adds to the pile while Diane is still waiting for an answer.
  if (at < nextChatterAt || question || isQuietTime(at)) {
    return false;
  }
  const { introduction } = game.getState().story;
  const mission = openMission(desk);
  const hasSeenProblem = mission !== undefined && game.getState().missions[mission].problemSeen
    && at >= (problemSeenAt ?? 0) + timing.USEFUL_AFTER_PROBLEM;
  const dianeAsksSoon = mission !== undefined && nextCheckInAt(desk) < at + timing.BEFORE_CHECK_IN;
  const lastFrom = messages.filter(({ from }) => from !== "player").at(-1)?.from;
  const possible = chatter.filter((message) =>
    !own.getState().used.includes(message.id)
    && (!message.between || isBetween(at, message.between))
    && (!message.mission || (message.mission === mission && hasSeenProblem))
    && !(message.from === "diane" && dianeAsksSoon)
    && !isInConversation(desk, message.from)
    && message.from !== lastFrom);
  // After the joking introduction, coworkers are more often useful (section 8 of INTENT.md).
  const useful = introduction === "joking" ? possible.filter((message) => message.mission) : [];
  // What fits only now comes before what fits all day.
  const timely = roll(desk) < 0.6 ? possible.filter((message) => message.between) : [];
  const picked = pickUnused(desk, useful.length > 0 ? useful : timely.length > 0 ? timely : possible);
  if (!picked) {
    return false;
  }
  deliver(desk, { from: picked.from, text: picked.text, replies: picked.replies ?? [] }, at);
  change(desk, { nextChatterAt: at + timing.chatterInterval(introduction) * (0.75 + roll(desk) * 0.5) });
  return true;
}

function moveCoworkers(desk: Desk, at: StoryMinutes): void {
  const { game, own } = desk;
  const { errands, talk } = own.getState();
  for (const errand of errands) {
    const { person, leavesAt, backAt } = errand;
    const { place } = game.getState().people.whereabouts[person];
    if (talk?.person === person || at < leavesAt) {
      continue; // Nobody walks away in the middle of a sentence.
    }
    if (at < backAt && place === "own-desk") {
      game.send({ type: "person/went-to", person, place: "coffee-machine", arrivesAt: at + timing.WALK_TO_COFFEE });
    } else if (at >= backAt) {
      if (place === "coffee-machine") {
        game.send({ type: "person/went-to", person, place: "own-desk", arrivesAt: at + timing.WALK_TO_COFFEE });
      }
      change(desk, { errands: own.getState().errands.filter((other) => other !== errand) });
    }
  }
}

// Missions

/** `when` counts from the first time that something happens in this mission. */
function planMissionMessages(desk: Desk, event: GameEventType, only?: MissionId): void {
  const { today, missions } = desk.game.getState();
  for (const id of today) {
    if (missions[id].status !== "open" || (only && only !== id) || !once(desk, `${id}/${event}`)) {
      continue;
    }
    for (const { from, text, when, clue, replies } of desk.game.missions[id]?.messages ?? []) {
      if (when.after === event) {
        plan(desk, { kind: "mission", from, text, due: now(desk) + when.minutes, mission: id, useful: clue, replies });
      }
    }
  }
}

/** The modest introduction brings one clue without asking (section 8 of INTENT.md). */
function promiseFreeClue(desk: Desk, minutes: number): void {
  const { freeClueAt, used } = desk.own.getState();
  if (desk.game.getState().story.introduction === "modest" && !used.includes("free-clue")) {
    const at = now(desk) + minutes;
    // A new mission starts the wait again, and seeing the problem makes it shorter.
    change(desk, { freeClueAt: minutes === timing.FREE_CLUE_AT_LATEST ? at : Math.min(freeClueAt ?? at, at) });
  }
}

function giveFreeClue(desk: Desk, at: StoryMinutes): boolean {
  const { freeClueAt } = desk.own.getState();
  const mission = openMission(desk);
  if (freeClueAt === null || at < freeClueAt || !mission || !needsHelp(desk.game.getState().missions[mission])) {
    return false;
  }
  change(desk, { freeClueAt: null });
  // Without any clue left, the promise holds for the next mission.
  if (planClue(desk, at, { extra: freeClue })) {
    once(desk, "free-clue");
    const clue = nextPlanned(desk, at, ({ kind }) => kind === "clue");
    if (clue) {
      send(desk, clue, at);
    }
    return true;
  }
  return false;
}

/** Someone tells a player who has solved the ticket and does not close it. After a pull request, it closes by itself (PC-11). */
function onDeployed(desk: Desk, solved: readonly MissionId[]): void {
  const { missions } = desk.game.getState();
  const mission = desk.game.getState().today.find((id) => missions[id].status === "open" && solved.includes(id));
  if (mission && once(desk, `reaction/solved/${mission}`)) {
    const message = reactions.solved[desk.game.getState().today.indexOf(mission)]!;
    plan(desk, { kind: "reaction", ...message, due: now(desk) + timing.REMIND_TO_CLOSE, mission, useful: true });
  }
}

/** Diane does not wait for news about a closed ticket. */
function stopAskingAbout(desk: Desk, mission: MissionId): void {
  const { game, own } = desk;
  const { promise, question, visit } = own.getState();
  const { visitor } = game.getState().people;
  change(desk, { promise: promise === mission ? null : promise });
  if ((question?.mission ?? mission) === mission) { // PC-11: she may have asked about the next ticket already.
    closeQuestion(desk, "The ticket is closed. No reply needed.");
    if (visit?.reason === "no reply" && visitor && !visitor.arrived) {
      game.send({ type: "visit/ended", person: "diane" });
    }
  }
}

function onTicketClosed(desk: Desk, mission: MissionId): void {
  const { game, own } = desk;
  const { story, today, missions } = game.getState();
  change(desk, { planned: own.getState().planned.filter((message) => message.mission !== mission) });
  stopAskingAbout(desk, mission);
  game.send({ type: "opinion/changed", by: timing.OPINION.ticketClosed, reason: "Closed a ticket" });
  const closed = Math.max(0, today.filter((id) => missions[id].status === "closed").length - 1);
  const late = story.stage === "late";
  const message = (late ? reactions.ticketClosedLate : reactions.ticketClosed)[closed];
  if (message) {
    plan(desk, { kind: "reaction", ...message, due: now(desk) + 2 });
  }
}

/** Somebody has asked about the merge of a ticket, or is going to. */
const aboutMerge = (mission: MissionId): string => `merge/${mission}`;

/** PC-11: the player closed the ticket and still has to merge its pull request. Once for each ticket, somebody asks about that. */
function onClosedEarly(desk: Desk, mission: MissionId): void {
  stopAskingAbout(desk, mission);
  const ticket = desk.game.missions[mission]?.ticket;
  if (ticket && desk.game.getState().story.stage === "work" && once(desk, aboutMerge(mission))) {
    const { from, text } = pickUnused(desk, notMerged) ?? notMerged[1];
    plan(desk, { kind: "unmerged", from, text: write(text, { ticket: ticket.number }), due: now(desk) + timing.ASKS_ABOUT_MERGE, mission });
  }
}

/** The merge was faster than the question, or the ticket is open again. */
function dropQuestionAboutMerge(desk: Desk, mission: MissionId | undefined): void {
  const question = desk.own.getState().planned.find((message) => message.kind === "unmerged" && message.mission === mission);
  if (mission && question) {
    takeFromPlan(desk, question);
    change(desk, { used: desk.own.getState().used.filter((name) => name !== aboutMerge(mission)) }); // Nobody has asked yet.
  }
}

/** PC-11: the merge closes a ticket by itself. So somebody has to say why this one is still open, or open again. */
function onNeedsWork(desk: Desk, { mission, because, reopened: isReopened }: GameEventOf<"mission/needs-work">): void {
  if (isReopened) {
    dropQuestionAboutMerge(desk, mission);
  }
  const ticket = desk.game.missions[mission]?.ticket;
  if (!ticket || !isFree(desk)) {
    return;
  }
  const say = (from: PersonId, text: string) => plan(desk, {
    kind: "reaction", from, text: write(text, { ticket: ticket.number }), due: now(desk) + timing.TRIES_THE_FIX, mission, useful: true,
  });
  if (because === "not solved" || because === "no test") {
    say(ticket.from, isReopened ? pickText(desk, `reopened/${because}`, reopened[because])
      : because === "no test" ? pickText(desk, "no-test", noTest) : pickText(desk, "not-solved", notSolved));
  } else if (isReopened && (because === "closed" || because === "master") && desk.game.getState().story.stage === "work") {
    say("marcus", reopenedByMarcus[because]);
  }
}

function onBuildFinished(desk: Desk, passed: boolean): void {
  if (passed) {
    react(desk, "firstGoodBuild", reactions.firstGoodBuild, 2);
  } else if (!react(desk, "firstFailedBuild", reactions.firstFailedBuild, 1)) {
    react(desk, "secondFailedBuild", reactions.secondFailedBuild, 2);
  }
}

/** PC-6: the player can explain the silence, and someone has heard the computer start. */
function onComputerReady(desk: Desk): void {
  offerExcuse(desk);
  react(desk, "crash", afterwards[Math.floor(roll(desk) * afterwards.length)]!, 3);
}

/** Returns whether this was the first time. After 5 pm nobody looks. */
function react(desk: Desk, name: string, message: Pick<PlannedMessage, "from" | "text">, minutes: number): boolean {
  if (desk.game.getState().story.stage !== "work" || !once(desk, `reaction/${name}`)) {
    return false;
  }
  plan(desk, { kind: "reaction", ...message, due: now(desk) + minutes });
  return true;
}

// Breaks

function backAtTheDesk(desk: Desk): void {
  const { thought } = desk.own.getState();
  const talking = desk.game.getState().people.visitor?.arrived;
  const until = now(desk) + timing.THOUGHT_STAYS_AT_DESK + (talking ? 3 : 0);
  change(desk, { hadIdeaOnThisBreak: false, thought: thought && { ...thought, until: Math.min(thought.until, until) } });
}

function onBreakFinished(desk: Desk, kind: BreakKind): void {
  const { game, own } = desk;
  if (own.getState().hadIdeaOnThisBreak) {
    return;
  }
  const think = (text: string) => change(desk, { thought: { text, until: now(desk) + timing.THOUGHT_STAYS } });
  if (kind === "coffee" && game.getState().player.coffee.cups > COFFEE_HELPS.length) {
    // The next idea is not lost. It comes in the bathroom, also on the same trip.
    return think(once(desk, "too-much-coffee") ? tooMuchCoffee[0] : tooMuchCoffee[1]);
  }
  const id = openMission(desk);
  if (!id) {
    return;
  }
  const { problemSeen, solved, hintsGiven } = game.getState().missions[id];
  const hint = game.missions[id]?.hints[hintsGiven];
  if (problemSeen && !solved && hintsGiven < HINTS_PER_MISSION && hint !== undefined) {
    const text = fill(desk, hint);
    if (game.send({ type: "mission/hint-given", mission: id })) {
      think(text);
      writeNote(desk, text);
      change(desk, { hadIdeaOnThisBreak: true });
    }
    return;
  }
  const reason = solved ? "solved" : problemSeen ? "noMoreIdeas" : "notSeenYet";
  if (once(desk, `thought/${id}/${reason}`)) {
    think(thoughts[reason]);
  }
}
