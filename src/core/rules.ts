// How each event changes the shared state. A rule returns null when its event is not possible right now.

import { canReview, type CoworkerRequestProgress, MOST_REMARKS } from "../shared/coworker-requests.ts";
import { atDesk, followDesk } from "./desk.ts";
import type { GameEvent, GameEventOf, GameEventType } from "../shared/events.ts";
import { canCloseEarly, HINTS_PER_MISSION, type MissionId, type MissionProgress } from "../shared/missions.ts";
import type { PersonPlace, Whereabouts } from "../shared/office.ts";
import { PERSON_IDS, type PersonId } from "../shared/people.ts";
import { canCrash, canLeaveOffice, computerPhase, type Crash, type GameState, isComputerDown, NO_COFFEE, type Power } from "../shared/state.ts";
import { type Stage, STAGES } from "../shared/story.ts";
import { COFFEE_HELPS, WORKDAY_START } from "../shared/time.ts";

type Rule<Type extends GameEventType> = (state: GameState, event: GameEventOf<Type>) => GameState | null;

/** For events that only matter to the folders that listen. */
const changesNothing = (state: GameState): GameState => state;

const isFree = (state: GameState): boolean => STAGES[state.story.stage].free;

function enterStage(state: GameState, stage: Stage): GameState {
  const { player, coworkers } = STAGES[stage];
  const { minutes } = state.clock;
  const whereabouts = coworkers
    ? Object.fromEntries(PERSON_IDS.map((id) => [id, { place: coworkers, from: coworkers, arrivesAt: minutes }]))
    : state.people.whereabouts;
  const place = player ?? state.player.place;
  return {
    ...state,
    story: { ...state.story, stage },
    player: { ...state.player, place, view: place === "desk" ? "monitor" : "room", holding: null },
    people: { ...state.people, visitor: null, whereabouts: whereabouts as Record<PersonId, Whereabouts> },
  };
}

function updateMission(state: GameState, id: MissionId, change: Partial<MissionProgress>): GameState {
  return { ...state, missions: { ...state.missions, [id]: { ...state.missions[id], ...change } } };
}

/** PC-14: null when there is no such pull request today, or when `change` says that it is not possible. */
function updateRequest(state: GameState, id: string, change: (request: CoworkerRequestProgress) => Partial<CoworkerRequestProgress> | null): GameState | null {
  const request = state.coworkerRequests?.find((other) => other.id === id);
  const next = request && change(request);
  return next ? { ...state, coworkerRequests: state.coworkerRequests!.map((other) => other === request ? { ...other, ...next } : other) } : null;
}

function sendPerson(state: GameState, person: PersonId, place: PersonPlace, arrivesAt: number): GameState {
  const from = state.people.whereabouts[person].place;
  return {
    ...state,
    people: {
      ...state.people,
      whereabouts: { ...state.people.whereabouts, [person]: { place, from, arrivesAt } },
    },
  };
}

/** BRK-4: a second cup adds its minutes to what is left of the first one. */
function drinkCoffee(state: GameState): GameState {
  const { cups, helpsUntil } = state.player.coffee;
  const coffee = { cups: cups + 1, helpsUntil: Math.max(helpsUntil, state.clock.minutes) + (COFFEE_HELPS[cups] ?? 0) };
  return { ...state, player: { ...state.player, coffee } };
}

/** PC-6: the crash goes on to its next phase. */
function moveCrash(state: GameState, from: Crash["phase"], to: Crash["phase"]): GameState | null {
  return state.computer.crash?.phase === from
    ? { ...state, computer: { ...state.computer, crash: { phase: to, since: Math.floor(state.clock.minutes) } } }
    : null;
}

/** PC-9: null means that the computer is simply on. */
function setPower(state: GameState, phase: Power["phase"] | null): GameState {
  const { power: _before, ...computer } = state.computer;
  return { ...state, computer: phase ? { ...computer, power: { phase, since: Math.floor(state.clock.minutes) } } : computer };
}

/** The player sits in front of a computer that works. */
const canUseComputer = (state: GameState): boolean => isFree(state) && state.player.view === "monitor" && !isComputerDown(state);

/** The player turns to the monitor and sees whether the computer is back. */
const lookAtMonitor = (state: GameState): GameState =>
  state.computer.power?.phase === "ready" ? setPower(state, null) : moveCrash(state, "ready", "over") ?? state;

const rules: { readonly [Type in GameEventType]: Rule<Type> } = {
  "desk/acted": (state, event) => atDesk(state, event.action),
  "clock/paused": (state) => state.clock.paused ? null : { ...state, clock: { ...state.clock, paused: true } },
  "clock/resumed": (state) => state.clock.paused ? { ...state, clock: { ...state.clock, paused: false } } : null,
  "clock/minute-passed": changesNothing,
  "clock/five-pm-reached": (state) => state.story.stage === "work" ? enterStage(state, "five-pm") : null,

  "story/stage-entered": changesNothing,
  "story/commute-finished": (state) => {
    if (state.story.stage !== "commute") {
      return null;
    }
    const next = enterStage(state, "signature");
    return { ...next, computer: { ...next.computer, openTool: "mail" } };
  },
  "story/signature-created": (state, { name, fullName = name, pronouns }) => {
    if (state.story.stage !== "signature" || state.desk.passDraft) {
      return null;
    }
    const next = enterStage(state, "first-standup");
    return {
      ...next,
      player: { ...next.player, name: name.trim(), fullName: fullName.trim(), pronouns },
      computer: { ...next.computer, openTool: null },
    };
  },
  "story/names-changed": (state, { name, fullName }) => state.player.name && name.trim() && fullName.trim()
    ? { ...state, player: { ...state.player, name: name.trim(), fullName: fullName.trim() } }
    : null,
  "story/introduction-chosen": (state, { introduction }) => {
    if (state.story.stage !== "first-standup") {
      return null;
    }
    const next = enterStage(state, "work");
    return { ...next, story: { ...next.story, introduction } };
  },
  "story/stayed-late": (state) => {
    if (state.story.stage !== "five-pm") {
      return null;
    }
    const next = enterStage(state, "late");
    return { ...next, story: { ...next.story, stayedLate: true } };
  },
  "story/left-office": (state) => canLeaveOffice(state)
    ? enterStage({
      ...state,
      clock: { ...state.clock, day: "wednesday", minutes: WORKDAY_START },
      player: { ...state.player, coffee: NO_COFFEE, headphones: false },
    }, "final-standup")
    : null,
  "story/update-given": (state, { update }) => state.story.stage === "final-standup" && !state.story.update
    ? { ...state, story: { ...state.story, update } }
    : null,
  "story/score-given": (state, { score }) => {
    if (state.story.stage !== "final-standup" || !state.story.update) {
      return null;
    }
    const next = enterStage(state, "score");
    return { ...next, story: { ...next.story, score } };
  },

  "mission/started": (state, { mission }) => isFree(state) && state.today.includes(mission) && state.missions[mission].status === "waiting"
    ? updateMission(state, mission, { status: "open" })
    : null,
  "mission/problem-seen": (state, { mission }) => {
    const { status, problemSeen } = state.missions[mission];
    return status === "open" && !problemSeen ? updateMission(state, mission, { problemSeen: true }) : null;
  },
  "mission/hint-given": (state, { mission }) => {
    const { status, problemSeen, hintsGiven } = state.missions[mission];
    return status === "open" && problemSeen && hintsGiven < HINTS_PER_MISSION
      ? updateMission(state, mission, { hintsGiven: hintsGiven + 1 })
      : null;
  },
  "mission/in-review": (state, { mission }) => {
    const { status, inReview, hasRequest } = state.missions[mission];
    return status === "open" && !(inReview && hasRequest) ? updateMission(state, mission, { inReview: true, hasRequest: true }) : null;
  },
  "mission/needs-work": (state, { mission, because }) => {
    const { status, inReview, hasRequest } = state.missions[mission];
    if (status !== "open" || !(inReview || hasRequest && because !== "build")) {
      return null;
    }
    // After a failed build of the branch, the pull request is still there.
    return updateMission(state, mission, because === "build" ? { inReview: false } : { inReview: false, hasRequest: false, closedEarly: false });
  },
  "mission/closed-early": (state, { mission }) => isFree(state) && canCloseEarly(state.missions[mission])
    ? updateMission(state, mission, { closedEarly: true })
    : null,
  "mission/ticket-closed": (state, { mission }) => {
    const { status, solved } = state.missions[mission];
    const isMorning = state.story.stage === "final-standup" && !state.story.update; // PC-11
    return (isFree(state) || isMorning) && status === "open" && solved
      ? updateMission(state, mission, { status: "closed", ...state.missions[mission].inReview !== undefined && { inReview: false, hasRequest: false, closedEarly: false } })
      : null;
  },

  "player/moved-to": (state, { place }) => {
    if (!isFree(state) || place === "outside") {
      return null;
    }
    // Someone who waits at the desk has the player's attention first (PPL-3).
    const view = place === "desk" && !state.people.visitor?.arrived ? "monitor" : "room";
    const next: GameState = { ...state, player: { ...state.player, place, view, holding: null } };
    return view === "monitor" ? lookAtMonitor(next) : next;
  },
  "player/looked-at": (state, { view }) => {
    const mustTalk = view === "monitor" && state.people.visitor?.arrived; // PPL-2
    if (!isFree(state) || state.player.place !== "desk" || mustTalk) {
      return null;
    }
    const next: GameState = { ...state, player: { ...state.player, view } };
    return view === "monitor" ? lookAtMonitor(next) : next;
  },
  "player/picked-up": (state, { item }) => {
    const atDesk = state.player.place === "desk";
    const isHere = item === "phone" || atDesk; // OFF-6, OFF-7, OFF-8, OFF-9
    const mustTalk = (atDesk && state.people.visitor?.arrived) || state.people.talking; // PPL-2
    return isFree(state) && isHere && !state.player.holding && !mustTalk
      ? { ...state, player: { ...state.player, holding: item } }
      : null;
  },
  "player/put-down": (state) => state.player.holding
    ? { ...state, player: { ...state.player, holding: null } }
    : null,
  "headphones/put-on": (state) => isFree(state) && state.player.place === "desk" && !state.player.headphones
    ? { ...state, player: { ...state.player, headphones: true } }
    : null,
  "headphones/taken-off": (state) => state.player.place === "desk" && state.player.headphones
    ? { ...state, player: { ...state.player, headphones: false } }
    : null,
  "player/approached": (state) => isFree(state) ? state : null,
  "player/walked-away": changesNothing,
  "break/finished": (state, { kind }) => {
    if (!isFree(state)) {
      return null;
    }
    return kind === "coffee" ? drinkCoffee(state) : state;
  },

  "chat/message-received": (state) => isFree(state)
    ? { ...state, people: { ...state.people, unreadMessages: state.people.unreadMessages + 1 } }
    : null,
  "chat/replied": changesNothing,
  "chat/read": (state) => ({ ...state, people: { ...state.people, unreadMessages: 0 } }),
  "talk/started": (state) => ({
    ...state,
    // The phone would cover the one who talks. Nobody talks to the player in the stall.
    player: { ...state.player, holding: state.player.holding === "phone" ? null : state.player.holding },
    people: { ...state.people, talking: true },
  }),
  "talk/ended": (state) => {
    const { talking: _, ...people } = state.people;
    return { ...state, people };
  },
  "visit/started": (state, { person, arrivesAt }) => {
    if (!isFree(state) || state.people.visitor || state.people.whereabouts[person].place === "gone-home") {
      return null;
    }
    const next = sendPerson(state, person, "player-desk", arrivesAt);
    return { ...next, people: { ...next.people, visitor: { person, arrived: false } } };
  },
  "visit/arrived": (state, { person }) => {
    const { visitor } = state.people;
    if (visitor?.person !== person || visitor.arrived) {
      return null;
    }
    return {
      ...state,
      player: { ...state.player, view: "room", holding: state.player.place === "desk" ? null : state.player.holding },
      people: { ...state.people, visitor: { person, arrived: true } },
    };
  },
  "visit/ended": (state, { person }) => {
    if (state.people.visitor?.person !== person) {
      return null;
    }
    const next = sendPerson(state, person, "own-desk", state.clock.minutes + 1);
    return { ...next, people: { ...next.people, visitor: null } };
  },
  "person/went-to": (state, { person, place, arrivesAt }) =>
    isFree(state) && state.people.visitor?.person !== person ? sendPerson(state, person, place, arrivesAt) : null,
  "opinion/changed": (state, { by }) => ({
    ...state,
    people: { ...state.people, opinion: Math.min(100, Math.max(0, state.people.opinion + by)) },
  }),

  "computer/tool-opened": (state, { tool, number }) => canUseComputer(state)
    ? { ...state, computer: { ...state.computer, openTool: tool, showBuild: number } }
    : null,
  "computer/tool-closed": (state) => isFree(state) && state.computer.openTool
    ? { ...state, computer: { ...state.computer, openTool: null } }
    : null,
  "computer/crashed": (state) => {
    const next = canCrash(state) ? moveCrash(state, "planned", "blue") : null;
    return next && { ...next, computer: { ...next.computer, openTool: null } };
  },
  "computer/restarting": (state) => moveCrash(state, "blue", "restarting"),
  "computer/ready": (state) => {
    const next = moveCrash(state, "restarting", "ready");
    return next && next.player.view === "monitor" ? lookAtMonitor(next) : next;
  },
  "power/asleep": (state) => canUseComputer(state) ? setPower(state, "asleep") : null,
  "power/awake": (state) => computerPhase(state) === "asleep" && state.player.view === "monitor" ? setPower(state, null) : null,
  "power/off": (state) => canUseComputer(state) ? setPower({ ...state, computer: { ...state.computer, openTool: null } }, "off") : null,
  "power/starting": (state) => canUseComputer(state) || computerPhase(state) === "off" && state.player.view === "monitor"
    ? setPower({ ...state, computer: { ...state.computer, openTool: null } }, "restarting")
    : null,
  "power/on": (state) => {
    if (state.computer.power?.phase !== "restarting") {
      return null;
    }
    const next = setPower(state, "ready");
    return next.player.view === "monitor" ? lookAtMonitor(next) : next;
  },
  "disk/opened": changesNothing,
  "browser/navigated": (state, { address }) => ({ ...state, computer: { ...state.computer, browserAddress: address } }),
  "web/searched": changesNothing,
  "site/page-opened": changesNothing,
  "database/queried": changesNothing,
  "code/file-opened": changesNothing,
  "code/build-started": changesNothing,
  "code/built": changesNothing,
  "code/reviewed": changesNothing,
  "code/committed": changesNothing,
  "code/pushed": changesNothing,
  "code/branch-pushed": changesNothing,
  "code/pulled": changesNothing,
  "pull-request/opened": changesNothing,
  "pull-request/reviewed": changesNothing,
  "pull-request/commented": changesNothing,
  "pull-request/replied": changesNothing,
  "pull-request/merged": changesNothing,
  "pull-request/morning-over": changesNothing,
  "coworker-request/opened": (state, { request }) => state.story.stage === "work"
    ? updateRequest(state, request, ({ status }) => status === "planned" ? { status: "open", openedAt: state.clock.minutes } : null)
    : null,
  "coworker-request/reviewed": (state, { request, approves, remarks }) => {
    const saysSomething = approves || remarks.length > 0;
    return isFree(state) && saysSomething && remarks.length <= MOST_REMARKS
      ? updateRequest(state, request, (now) => canReview(now) ? { review: { at: state.clock.minutes, approves, remarks } } : null)
      : null;
  },
  "coworker-request/commented": (state, { type: _type, request, ...comment }) => updateRequest(state, request, ({ status, comments }) =>
    status === "open" ? { comments: [...comments, { ...comment, at: state.clock.minutes }] } : null),
  "coworker-request/corrected": (state, { request }) => updateRequest(state, request, ({ status, correctedAt }) =>
    status === "open" && correctedAt === undefined ? { correctedAt: state.clock.minutes } : null),
  "coworker-request/merged": (state, { request }) => updateRequest(state, request, ({ status }) =>
    status === "open" ? { status: "merged", mergedAt: state.clock.minutes } : null),
  "build-mule/started": changesNothing,
  "build-mule/finished": changesNothing,
  "site/deployed": (state, { commit, solved, untested = [] }) => state.today.reduce<GameState>(
    (next, id) => updateMission(next, id, { solved: solved.includes(id), untested: untested.includes(id) }),
    { ...state, computer: { ...state.computer, deployed: commit } },
  ),

  "phone/app-opened": (state, { app }) => state.player.holding === "phone" ? { ...state, phone: { ...state.phone, app } } : null,
  "phone/game-finished": (state, { score }) => ({
    ...state,
    phone: { ...state.phone, bestScore: Math.max(state.phone.bestScore, score) },
  }),
};

/** The state after the event, or null if the event is not possible right now. */
export function applyEvent(state: GameState, event: GameEvent): GameState | null {
  const rule = rules[event.type] as Rule<GameEventType>;
  const next = rule(state, event);
  return next && followDesk(next, event);
}
