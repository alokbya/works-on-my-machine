// Plays whole days with the real rules and a fast clock. The other folders are left out, so this file does what they
// would do: it starts the missions, sees the problems and closes the tickets.

import { beforeEach, describe, expect, it, vi } from "vitest";
import { readContent } from "../../checks/files.ts";
import { createGame, type RunningGame } from "../core/game.ts";
import type { Save } from "../core/save.ts";
import type { ReviewKind, ReviewRemark } from "../shared/computer.ts";
import type { GameEvent } from "../shared/events.ts";
import { type Mission, readMission } from "../shared/formats/mission.ts";
import type { MissionId } from "../shared/missions.ts";
import type { OwnData, Parts } from "../shared/parts.ts";
import { type PersonId, THEY } from "../shared/people.ts";
import type { Introduction } from "../shared/story.ts";
import { formatTime, REAL_MS_PER_STORY_MINUTE } from "../shared/time.ts";
import { askForCommand, askWhichPart, canAsk, canAskWhichPart } from "./commands.ts";
import { nextCheckInAt, runDay } from "./day.ts";
import { explain } from "./rubber-duck.ts";
import { type Desk, newPeopleState, type PeopleState, type PlannedMessage } from "./state.ts";
import { choose } from "./talks.ts";
import { BETWEEN_INTERRUPTIONS, checkInInterval, OPINION, QUIET_AFTER_STANDUP } from "./timing.ts";
import * as crashWords from "./words/crash.ts";
import { darkOpenings, darkTopic } from "./words/power.ts";
import * as commandWords from "./words/commands.ts";
import * as duckWords from "./words/duck.ts";
import * as requestWords from "./words/pull-requests.ts";
import * as changeWords from "./words/requested-changes.ts";
import * as reviewWords from "./words/review.ts";
import { at } from "./words/types.ts";
import { duringDuck } from "./words/visits.ts";

const part = (id: string, more: object = {}) => ({ id, stateVersion: 1, newState: () => null, ...more });
const parts = {
  story: part("story"),
  computer: part("computer"),
  developerTools: part("developer-tools", { createServices: () => ({}) }),
  reactPreview: part("react-preview", { createServices: () => ({}) }),
  office: part("office"),
  peopleAndTime: part("people-and-time", { newState: newPeopleState, start: runDay }),
  inventedWeb: part("invented-web"),
  phoneGame: part("phone-game"),
  music: part("music"),
} as unknown as Parts;

const example = readMission(readContent(), "example");
const question = (minutes: number, text: string): Mission["messages"][number] => ({
  ...example.messages[0]!, text, when: { after: "mission/started", minutes },
});
/** Like the real missions: two questions from Diane, one useful message, three clues. */
const missionLike = (name: string): Mission => ({
  ...example,
  clues: [`${name}: clue 1`, `${name}: clue 2`, `${name}: clue 3`],
  commands: [{ command: `rk "${name}"`, change: `${name}: change`, explained: `${name}: explained` }],
  hints: [`${name}: hint 1`, `${name}: hint 2`, `${name}: hint 3`],
  messages: [
    question(15, `${name}: first question`),
    question(70, `${name}: second question`),
    { from: "gwen", when: { after: "mission/problem-seen", minutes: 30 }, text: `${name}: useful`, clue: true, replies: [] },
  ],
});
const missions = { "mission-1": missionLike("One"), "mission-2": missionLike("Two"), "mission-3": missionLike("Three") };

interface Heard {
  readonly minutes: number;
  readonly event: GameEvent;
}
type Player = (day: Day) => void;
/** PC-11: a day where everybody pushes to master, and Marcus reads what is on the test site. */
const FROM_BEFORE_REQUESTS: Partial<PeopleState> = { requests: undefined };

class Day {
  readonly heard: Heard[] = [];
  game: RunningGame;
  /** What happens at which minute. */
  readonly plan = new Map<number, readonly GameEvent[]>();

  constructor(introduction: Introduction, seed = 1, own: Partial<PeopleState> = {}, crashAt?: number) {
    this.game = createGame({ parts, missions, crashAt });
    this.listen();
    this.own.setState({ ...this.own.getState(), seed, ...own });
    this.send({ type: "story/commute-finished" }, { type: "story/signature-created", name: "Alex", pronouns: THEY });
    this.pass(5);
    this.send(
      { type: "story/introduction-chosen", introduction },
      { type: "mission/started", mission: "mission-1" },
      { type: "player/moved-to", place: "desk" },
    );
  }

  get own(): OwnData<PeopleState> {
    return this.game.ownData("people-and-time") as OwnData<PeopleState>;
  }
  get desk(): Desk {
    return { game: this.game, own: this.own };
  }
  get state() {
    return this.game.getState();
  }
  get minutes(): number {
    return this.state.clock.minutes;
  }

  private listen(): void {
    this.game.listen((event) => {
      if (event.type !== "clock/minute-passed") {
        this.heard.push({ minutes: this.minutes, event });
      }
    });
  }

  /** Like closing the browser and coming back. */
  reload(): void {
    const save = structuredClone(this.game.toSave()) as Save;
    this.game = createGame({ parts, missions, save });
    this.listen();
  }

  send(...events: GameEvent[]): void {
    for (const event of events) {
      expect(this.game.send(event), JSON.stringify(event)).toBe(true);
    }
  }

  /** The clock moves in steps of 2.5 real seconds. The player acts after each. */
  pass(minutes: number, player?: Player): void {
    const steps = Math.round(minutes * 4);
    for (let step = 0; step < steps; step++) {
      this.game.advance(REAL_MS_PER_STORY_MINUTE / 4);
      for (const [minute, events] of this.plan) {
        if (this.minutes >= minute) {
          this.plan.delete(minute);
          this.send(...events);
        }
      }
      player?.(this);
    }
  }
  until(minutes: number, player?: Player): void {
    this.pass(minutes - this.minutes, player);
  }

  /** Three missions, one after the other, and a player who works at a normal speed. */
  planMissions(): this {
    const solve = (...solved: MissionId[]): GameEvent => ({ type: "site/deployed", commit: "c", solved });
    this.plan.set(at(9, 25), [{ type: "mission/problem-seen", mission: "mission-1" }]);
    this.plan.set(at(11, 40), [
      solve("mission-1"), { type: "mission/ticket-closed", mission: "mission-1" }, { type: "mission/started", mission: "mission-2" },
    ]);
    this.plan.set(at(11, 55), [{ type: "mission/problem-seen", mission: "mission-2" }]);
    this.plan.set(at(14, 15), [
      solve("mission-1", "mission-2"), { type: "mission/ticket-closed", mission: "mission-2" }, { type: "mission/started", mission: "mission-3" },
    ]);
    this.plan.set(at(14, 30), [{ type: "mission/problem-seen", mission: "mission-3" }]);
    this.plan.set(at(16, 45), [
      solve("mission-1", "mission-2", "mission-3"), { type: "mission/ticket-closed", mission: "mission-3" },
    ]);
    return this;
  }

  times(type: GameEvent["type"], person?: PersonId): number[] {
    return this.heard.filter(({ event }) => event.type === type && (!person || ("person" in event && event.person === person)))
      .map(({ minutes }) => minutes);
  }
  get messages() {
    return this.own.getState().messages;
  }
  messageWith(text: string) {
    return this.messages.find((message) => message.text.includes(text));
  }
  /** Messages in which Diane wants something about the work. */
  get checkIns(): number[] {
    return this.messages.filter(({ id }) => this.asked.has(id)).map((message) => message.at);
  }
  /** Every message that became Diane's open question. */
  readonly asked = new Set<string>();
  watch(): void {
    const { question: open } = this.own.getState();
    if (open) {
      this.asked.add(open.message);
    }
  }
}

/** Answers every message after two minutes, with the first, second or third reply. */
const answers = (index: number): Player => (day) => {
  day.watch();
  const message = day.messages.find(({ replies, at: arrived }) => replies.length > 0 && day.minutes >= arrived + 2);
  if (message) {
    day.send({ type: "chat/replied", id: message.id, reply: message.replies[index]!.text });
  }
  choose(day.desk, index);
};
/** Never opens Deskside, but talks to people at the desk. */
const ignores = (index: number): Player => (day) => {
  day.watch();
  choose(day.desk, index);
};
/** Does nothing at all. */
const silent: Player = (day) => day.watch();

const introductions = ["confident", "modest", "joking"] as const;
const seeds = [1, 2, 3, 4, 5, 6];

beforeEach(() => {
  // The game says so in the console when it drops an event. None of these days may cause that.
  vi.spyOn(console, "warn").mockImplementation((text: string) => { throw new Error(text); });
  vi.spyOn(console, "error").mockImplementation((...texts: unknown[]) => { throw new Error(texts.join(" ")); });
  return () => vi.restoreAllMocks();
});

/** Every message or visit that nobody asked for. Answers and clues follow a reply, so they do not count. */
function interruptions(day: Day): number[] {
  const asked = new Set(day.messages.flatMap((message, index) =>
    day.messages.slice(0, index).some((before) => before.from === "player" && before.conversation !== "notes" && message.at - before.at < 5
      && (message.from === before.conversation || message.from === "marcus")) ? [message.id] : []));
  return [
    ...day.messages.filter(({ id, from }) => from !== "player" && !asked.has(id)).map((message) => message.at),
    ...day.times("visit/arrived"),
  ].sort((a, b) => a - b);
}

describe("a whole day, for every introduction", () => {
  const days = introductions.flatMap((introduction) => seeds.flatMap((seed) =>
    ([["answers", answers(0)], ["ignores", ignores(1)]] as const).map(([name, player]) => ({ introduction, seed, name, player }))));

  it.each(days)("is never unfair: $introduction, $name, day $seed", ({ introduction, seed, player }) => {
    const day = new Day(introduction, seed).planMissions();
    const started = day.minutes;
    day.until(at(17), player);
    expect(day.state.story.stage).toBe("five-pm");

    const all = interruptions(day);
    expect(all[0]! - started, "quiet after standup").toBeGreaterThanOrEqual(QUIET_AFTER_STANDUP);
    const gaps = all.slice(1).map((time, index) => time - all[index]!);
    // A visitor stood up before arriving, so a visit may come a little sooner after a message than another message.
    expect(Math.min(...gaps), all.map(formatTime).join(", ")).toBeGreaterThanOrEqual(BETWEEN_INTERRUPTIONS - 3);
    expect(gaps.filter((gap) => gap >= 20).length, "quiet stretches").toBeGreaterThanOrEqual(4);
    const visits = day.times("visit/arrived");
    expect(visits.slice(1).every((time, index) => time - visits[index]! >= 20), "visits keep their distance").toBe(true);

    const texts = day.messages.filter(({ from, text }) => from !== "player" && !/^(OK|Noted|Great|Thanks|Perfect|Lovely|Excellent)/.test(text)).map(({ text }) => text);
    expect(texts.filter((text, index) => texts.indexOf(text) !== index), "repeats").toEqual([]);
    // PPL-4: what really helps always arrives.
    expect(["One: useful", "Two: useful", "Three: useful"].every((text) => day.messageWith(text))).toBe(true);
  });
});

describe("Diane's check-ins (PPL-1)", () => {
  const checkInsOf = (introduction: Introduction, own?: Partial<PeopleState>) => seeds.map((seed) => {
    const day = new Day(introduction, seed, own).planMissions();
    day.until(at(17), answers(0));
    return day.checkIns.length;
  }).reduce((sum, count) => sum + count, 0) / seeds.length;

  it("come about twice per mission, less often after the confident introduction and more often after the modest one", () => {
    const [confident, modest, joking] = introductions.map((introduction) => checkInsOf(introduction));
    expect(joking).toBeGreaterThanOrEqual(5);
    expect(joking).toBeLessThanOrEqual(8);
    expect(confident).toBeLessThan(joking!);
    expect(modest).toBeGreaterThan(joking!);
  });

  it("come sooner when the team thinks little of the player", () => {
    const due = (opinion: number) => {
      const day = new Day("joking");
      day.send({ type: "opinion/changed", by: opinion - 50, reason: "test" });
      return nextCheckInAt(day.desk) - day.minutes;
    };
    expect(due(0)).toBeLessThan(due(50));
    expect(due(50)).toBeLessThan(due(100));
    expect([0, 50, 100].map((opinion) => checkInInterval(opinion, "joking"))).toEqual([45, 70, 95]);
  });

  it("use the mission's own questions first, and stop when the ticket is solved", () => {
    const day = new Day("joking");
    day.pass(100, answers(1));
    expect(day.messageWith("One: first question")!.at).toBeLessThan(at(9, 30));
    expect(day.messageWith("One: second question")).toBeDefined();
    day.send({ type: "mission/problem-seen", mission: "mission-1" }, { type: "site/deployed", commit: "c", solved: ["mission-1"] });
    const before = day.checkIns.length;
    day.pass(120, answers(1));
    expect(day.checkIns).toHaveLength(before);
    expect(day.messageWith("You can close that ticket")).toBeDefined();
  });

  it("remember \"nearly done\"", () => {
    const day = new Day("joking", 1);
    day.own.setState({ ...day.own.getState(), planned: [], promise: "mission-1" });
    const before = day.state.people.opinion;
    day.pass(30, silent);
    expect(day.checkIns).toHaveLength(1);
    expect(day.state.people.opinion).toBe(before + OPINION.brokenPromise);
    expect(day.own.getState().promise).toBeNull();
  });
});

describe("a player who always replies", () => {
  it("never sees Diane at the desk, and is liked", () => {
    for (const introduction of introductions) {
      const day = new Day(introduction, 2).planMissions();
      day.until(at(17), answers(0));
      expect(day.times("visit/started", "diane")).toEqual([]);
      expect(day.state.people.opinion).toBeGreaterThan(70);
    }
  });

  it("gets Marcus's clues in order for \"I'm stuck\", and hears when there are no more (PPL-5)", () => {
    const day = new Day("joking");
    day.pass(at(16) - day.minutes, answers(2));
    const fromMarcus = day.messages.filter(({ from }) => from === "marcus").map(({ text }) => text);
    const clues = fromMarcus.filter((text) => text.includes("One: clue")).map((text) => text.split("\n")[1]);
    expect(clues).toEqual(["One: clue 1", "One: clue 2", "One: clue 3"]);
    expect(fromMarcus.some((text) => /everything I know|nothing to add|nothing new/.test(text))).toBe(true);
  });

  it("hears back from Diane, and from Marcus a few minutes later", () => {
    const day = new Day("joking");
    day.pass(20, answers(2));
    const replied = day.messages.find(({ from }) => from === "player")!;
    const next = day.messages.slice(day.messages.indexOf(replied) + 1);
    expect(next.map(({ from }) => from).slice(0, 2)).toEqual(["diane", "marcus"]);
    expect(next[1]!.at - replied.at).toBeLessThanOrEqual(4);
  });
});

describe("one thing after the other in the chat (PPL-1)", () => {
  /** The replies on the screen belong to a message. Whoever wrote it has written nothing after it. */
  const expectInStep: Player = (day) => {
    for (const { id, conversation, text } of day.messages.filter(({ replies }) => replies.length > 0)) {
      const last = day.messages.filter(({ from }) => from === conversation).at(-1)!;
      expect(last.id, `${formatTime(day.minutes)}: "${last.text}" came after "${text}"`).toBe(id);
    }
  };
  const slowly: Player = (day) => {
    const message = day.messages.find(({ replies, at: arrived }) => replies.length > 0 && day.minutes >= arrived + 12);
    if (message) {
      day.send({ type: "chat/replied", id: message.id, reply: message.replies[1]!.text });
    }
    choose(day.desk, 1);
  };
  const question = (day: Day) => day.messages.find(({ id }) => id === day.own.getState().question?.message);
  const planned = (more: Partial<PlannedMessage>): PlannedMessage =>
    ({ kind: "reaction", from: "gwen", text: "", due: 0, mission: null, useful: false, replies: [], ...more });
  const replies = [{ text: "Yes.", opinion: 0 }, { text: "No.", opinion: 0 }, { text: "Maybe.", opinion: 0 }] as const;

  it.each(introductions.flatMap((introduction) => seeds.flatMap((seed) =>
    ([["quickly", answers(0)], ["slowly", slowly], ["never", ignores(1)]] as const).map(([how, player]) => ({ introduction, seed, how, player })))))(
    "keeps the replies with the question: $introduction, day $seed, answers $how", ({ introduction, seed, player }) => {
      const day = new Day(introduction, seed).planMissions();
      // PC-11: each ticket is closed a while before the merge, so the next one has begun when the first one is really over.
      const early = (mission: MissionId, next: MissionId): GameEvent[] =>
        [{ type: "mission/in-review", mission }, { type: "mission/closed-early", mission }, { type: "mission/started", mission: next }];
      const over = (mission: MissionId): GameEvent[] =>
        [{ type: "site/deployed", commit: "c", solved: [mission] }, { type: "mission/ticket-closed", mission }];
      day.plan.set(at(11, 40), early("mission-1", "mission-2"));
      day.plan.set(at(11, 57), over("mission-1"));
      day.plan.set(at(14, 15), early("mission-2", "mission-3"));
      day.plan.set(at(14, 32), over("mission-2"));
      day.until(at(17), (now) => {
        player(now);
        expectInStep(now);
      });
    });

  it("lets Diane wait for the reply before she writes about a closed ticket", () => {
    const toldEveryone = "I've told everyone";
    const day = new Day("joking");
    day.send(
      { type: "mission/in-review", mission: "mission-1" }, { type: "mission/closed-early", mission: "mission-1" },
      { type: "mission/started", mission: "mission-2" },
    );
    while (question(day) === undefined) {
      day.pass(0.25);
    }
    expect(day.own.getState().question!.mission).toBe("mission-2");
    day.send({ type: "site/deployed", commit: "c", solved: ["mission-1"] }, { type: "mission/ticket-closed", mission: "mission-1" });
    day.pass(10, expectInStep);
    expect(day.messageWith(toldEveryone)).toBeUndefined();
    const { id, replies: [reply] } = question(day)!;
    day.send({ type: "chat/replied", id, reply: reply!.text });
    day.pass(12, expectInStep);
    const texts = day.messages.slice(day.messages.findIndex((message) => message.id === id)).filter(({ conversation }) => conversation === "diane");
    expect(texts.map(({ from }) => from)).toEqual(["diane", "player", "diane", "diane"]);
    expect(texts[3]!.text).toContain(toldEveryone);
  });

  it("ends a question that nobody has to answer when the same person writes again", () => {
    const day = new Day("confident");
    day.own.setState({ ...day.own.getState(), planned: [
      planned({ text: "Do you like the soup?", due: day.minutes, replies }), planned({ text: "The soup is gone.", due: day.minutes + 1 }),
    ] });
    day.pass(QUIET_AFTER_STANDUP + 2);
    expect(day.messageWith("Do you like the soup?")!.replies).toHaveLength(3);
    day.pass(BETWEEN_INTERRUPTIONS + 1);
    expect(day.messageWith("The soup is gone.")).toBeDefined();
    expect(day.messageWith("Do you like the soup?")!.replies).toEqual([]);
  });

  it("brings the answer to the last reply before the same person asks something new", () => {
    const day = new Day("confident");
    day.pass(QUIET_AFTER_STANDUP + 1);
    day.own.setState({ ...day.own.getState(), planned: [
      planned({ kind: "mission", from: "diane", text: "And the next thing?", due: day.minutes, useful: true, replies }),
      planned({ kind: "answer", from: "diane", text: "Good to know.", due: day.minutes + 2 }),
    ] });
    day.pass(12, expectInStep);
    expect(day.messages.filter(({ from }) => from === "diane").map(({ text }) => text)).toEqual(["Good to know.", "And the next thing?"]);
  });
});

describe("a player who ignores everyone (PPL-2)", () => {
  it("gets a visit about 15 minutes after each question, and is liked less", () => {
    const day = new Day("joking", 3).planMissions();
    day.until(at(17), ignores(1));
    const visits = day.times("visit/arrived", "diane");
    expect(visits.length).toBeGreaterThanOrEqual(4);
    for (const visit of visits) {
      const asked = Math.max(...day.checkIns.filter((time) => time < visit));
      expect(visit - asked).toBeGreaterThanOrEqual(15);
      expect(visit - asked).toBeLessThanOrEqual(22);
    }
    const replying = new Day("joking", 3).planMissions();
    replying.until(at(17), answers(0));
    expect(day.state.people.opinion).toBeLessThan(replying.state.people.opinion - 20);
  });

  it("spends more time on a visit than on a reply", () => {
    const day = new Day("modest");
    day.pass(120, ignores(0));
    const length = day.times("visit/ended", "diane")[0]! - day.times("visit/arrived", "diane")[0]!;
    expect(length).toBeGreaterThan(1.2);
    expect(length).toBeLessThan(5);
  });

  it("loses even more by saying nothing at the desk, and Diane gives up after a while", () => {
    const day = new Day("joking").planMissions();
    day.until(at(10, 5), silent);
    expect(day.times("visit/ended")).toHaveLength(1);
    expect(day.state.people.opinion).toBe(50 + OPINION.dianeHadToCome + OPINION.noAnswerInPerson);
  });

  it("can still stop her while she is walking", () => {
    const day = new Day("joking");
    while (!day.state.people.visitor) {
      day.pass(0.25, silent);
    }
    const { question: open } = day.own.getState();
    const message = day.messages.find(({ id }) => id === open!.message)!;
    day.send({ type: "chat/replied", id: message.id, reply: message.replies[0]!.text });
    expect(day.state.people.visitor).toBeNull();
    day.pass(10, silent);
    expect(day.times("visit/arrived")).toEqual([]);
    expect(day.messages.some(({ text }) => /Turning around|Sitting down again/.test(text))).toBe(true);
  });

  it("is left alone about a ticket that has just been closed", () => {
    const day = new Day("joking");
    while (!day.state.people.visitor) {
      day.pass(0.25, silent);
    }
    day.send({ type: "site/deployed", commit: "c", solved: ["mission-1"] }, { type: "mission/ticket-closed", mission: "mission-1" });
    expect(day.state.people.visitor).toBeNull();
    expect(day.own.getState().question).toBeNull();
    expect(day.state.people.opinion).toBe(50 + OPINION.ticketClosed);
  });
});

describe("a player who is away when Diane arrives (PPL-3)", () => {
  function untilDianeWaits(): Day {
    const day = new Day("joking");
    while (!day.state.people.visitor) {
      day.pass(0.25, silent);
    }
    day.send({ type: "player/moved-to", place: "coffee-machine" });
    day.pass(3, silent);
    expect(day.state.people.visitor).toEqual({ person: "diane", arrived: true });
    return day;
  }

  it("finds her waiting, however long it takes, and nobody else writes or comes meanwhile", () => {
    const day = untilDianeWaits();
    expect(day.own.getState().talk).toBeNull();
    const before = day.messages.length;
    day.pass(60, silent);
    expect(day.messages).toHaveLength(before);
    expect(day.state.people.visitor).toEqual({ person: "diane", arrived: true });
    day.send({ type: "player/moved-to", place: "desk" });
    expect(day.own.getState().talk).toMatchObject({ kind: "visit", person: "diane" });
    expect(day.state.people.opinion).toBe(50 + OPINION.dianeHadToCome + OPINION.dianeWaitedLong);
    day.pass(4, ignores(0));
    expect(day.state.people.visitor).toBeNull();
  });

  it("can walk away in the middle of the visit, and it goes on afterwards", () => {
    const day = untilDianeWaits();
    day.send({ type: "player/moved-to", place: "desk" });
    day.pass(1.5, silent);
    expect(choose(day.desk, 0)).toBe(true);
    day.send({ type: "player/moved-to", place: "bathroom-stall" });
    day.pass(30, silent);
    expect(day.own.getState().talk?.choices).toHaveLength(3);
    day.send({ type: "player/moved-to", place: "desk" });
    day.pass(5, silent);
    expect(day.own.getState().talk, "the time to answer starts again").not.toBeNull();
    day.pass(3, ignores(1));
    expect(day.state.people.visitor).toBeNull();
  });

  it("tells the other parts when someone talks to the player, and when nobody does any more (OFF-9)", () => {
    const day = new Day("joking").planMissions();
    const agrees = () => expect(day.state.people.talking === true, String(day.minutes)).toBe(day.own.getState().talk?.away === false);
    day.until(at(16), (now) => {
      ignores(0)(now);
      agrees();
    });
    const [started, ended] = [day.times("talk/started"), day.times("talk/ended")];
    expect(started.length).toBeGreaterThan(0);
    expect(started.length - ended.length).toBe(day.state.people.talking ? 1 : 0);
  });

  it("says so again after a reload in the middle of a talk, also on a day from before there was music", () => {
    const day = new Day("joking");
    while (!day.own.getState().talk) {
      day.pass(0.25, silent);
    }
    const save = structuredClone(day.game.toSave()) as Save;
    const { talking: _, ...people } = save.state.people;
    expect(createGame({ parts, missions, save }).getState().people.talking).toBe(true);
    expect(createGame({ parts, missions, save: { ...save, state: { ...save.state, people } } }).getState().people.talking).toBe(true);
  });

  it("can meet her on the way", () => {
    const day = new Day("joking");
    while (!day.state.people.visitor) {
      day.pass(0.25, silent);
    }
    day.send({ type: "player/moved-to", place: "walking" }, { type: "player/approached", person: "diane" });
    expect(day.own.getState().talk).toMatchObject({ kind: "visit", place: "walking" });
    expect(day.state.people.opinion, "she did not have to come all the way").toBe(50);
    day.pass(4, ignores(0));
    expect(day.state.people.visitor).toBeNull();
  });
});

describe("a player who stays late (DAY-9)", () => {
  it("gets a few messages from home, no visits, and what still helps", () => {
    const day = new Day("joking").planMissions();
    day.plan.delete(at(16, 45)); // The third ticket stays open.
    day.until(at(17), answers(1));
    day.send({ type: "story/stayed-late" });
    const before = day.heard.length;
    const count = day.messages.length;
    day.until(at(23, 50), (now) => {
      const train = now.messageWith("on the train");
      if (train && train.replies.length > 0) {
        now.send({ type: "chat/replied", id: train.id, reply: "I'm stuck." });
      }
    });
    const later = day.heard.slice(before).map(({ event }) => event.type);
    expect(later.filter((type) => type.startsWith("visit/") || type === "person/went-to")).toEqual([]);
    const late = day.messages.slice(count).filter(({ from }) => from !== "player");
    expect(late.length).toBeGreaterThanOrEqual(8);
    expect(late.length).toBeLessThanOrEqual(12);
    expect(late.some(({ text }) => text.includes("Three: clue"))).toBe(true);
    expect(late.slice(1).every((message, index) => message.at - late[index]!.at >= 1)).toBe(true);
  });

  it("does not see a visit that was still on its way at 5 pm", () => {
    const day = new Day("joking");
    day.until(at(16, 53), answers(0));
    day.send({ type: "visit/started", person: "diane", arrivesAt: at(17, 5) });
    day.until(at(17), silent);
    day.send({ type: "story/stayed-late" });
    day.pass(20, silent);
    expect(day.state.people.visitor).toBeNull();
    expect(day.own.getState()).toMatchObject({ visit: null, talk: null });
    expect(day.times("visit/arrived").filter((time) => time > at(16, 53))).toEqual([]);
  });
});

describe("the introductions (section 8)", () => {
  it("modest: one free clue from Marcus, after the player has seen the problem, and only one", () => {
    for (const seed of seeds) {
      const day = new Day("modest", seed).planMissions();
      day.until(at(17), answers(0));
      const free = day.messages.filter(({ text }) => text.includes("one answer in advance"));
      expect(free).toHaveLength(1);
      expect(free[0]!.text).toContain("One: clue 1");
      expect(free[0]!.at).toBeGreaterThanOrEqual(at(9, 40));
    }
  });

  it("joking: more chatter, visits without a reason, and useful accidents. The others get none of these visits", () => {
    const talkative = (introduction: Introduction) => seeds.map((seed) => {
      const day = new Day(introduction, seed).planMissions();
      day.until(at(17), answers(0));
      return { messages: interruptions(day).length, visits: day.times("visit/arrived").length };
    });
    const total = (days: { messages: number }[]) => days.reduce((sum, { messages }) => sum + messages, 0);
    expect(total(talkative("joking"))).toBeGreaterThan(total(talkative("confident")) * 1.3);
    expect(talkative("joking").every(({ visits }) => visits >= 1 && visits <= 5)).toBe(true);
    expect([...talkative("modest"), ...talkative("confident")].every(({ visits }) => visits === 0)).toBe(true);
  });
});

describe("hints after breaks (BRK-1 to BRK-3)", () => {
  const coffee: readonly GameEvent[] = [{ type: "player/moved-to", place: "coffee-machine" }, { type: "break/finished", kind: "coffee" }];
  const loop: readonly GameEvent[] = [{ type: "player/moved-to", place: "window-loop" }, { type: "break/finished", kind: "window-loop" }];
  const thought = (day: Day) => day.own.getState().thought?.text;

  it("come one per break, from vague to specific, and never before the player has seen the problem", () => {
    const day = new Day("joking");
    day.send(...coffee);
    expect(thought(day)).toContain("haven't actually seen the problem");
    expect(day.state.missions["mission-1"].hintsGiven).toBe(0);
    day.send({ type: "player/moved-to", place: "desk" }, { type: "mission/problem-seen", mission: "mission-1" });

    day.send(...coffee, ...loop);
    expect(thought(day)).toBe("One: hint 1");
    expect(day.state.missions["mission-1"].hintsGiven).toBe(1);

    for (const hint of ["One: hint 2", "One: hint 3"]) {
      day.send({ type: "player/moved-to", place: "desk" });
      day.pass(3);
      day.send(...loop);
      expect(thought(day)).toBe(hint);
    }
    day.send({ type: "player/moved-to", place: "desk" }, ...loop);
    expect(thought(day)).toContain("every idea I'm going to have");
    expect(day.messages.filter(({ conversation }) => conversation === "notes").map(({ text }) => text))
      .toEqual(["One: hint 1", "One: hint 2", "One: hint 3"]);
  });

  it("say when the ticket only has to be closed", () => {
    const day = new Day("joking");
    day.send({ type: "mission/problem-seen", mission: "mission-1" }, { type: "site/deployed", commit: "c", solved: ["mission-1"] }, ...coffee);
    expect(thought(day)).toContain("close that ticket");
    expect(day.state.missions["mission-1"].hintsGiven).toBe(0);
  });
});

describe("a coffee (BRK-4)", () => {
  const desk: GameEvent = { type: "player/moved-to", place: "desk" };
  const coffee: GameEvent = { type: "break/finished", kind: "coffee" };
  const thought = (day: Day) => day.own.getState().thought?.text;

  it("sends the player to the bathroom from the third cup on, where the idea comes instead", () => {
    const day = new Day("joking");
    day.send({ type: "mission/problem-seen", mission: "mission-1" }, coffee, desk, coffee, desk);
    expect(day.state.missions["mission-1"].hintsGiven).toBe(2);
    day.send(coffee);
    expect(thought(day)).toContain("Third cup");
    day.send(coffee);
    expect(thought(day)).toContain("More coffee");
    expect(day.state.missions["mission-1"].hintsGiven).toBe(2);
    day.send({ type: "break/finished", kind: "bathroom" });
    expect(thought(day)).toBe("One: hint 3");
  });

  it("does not make coworkers talk slower", () => {
    const seconds = (cups: number) => {
      const day = new Day("joking");
      day.send(...Array.from({ length: cups }, () => coffee), { type: "player/moved-to", place: "walking" }, { type: "player/approached", person: "gwen" });
      const { readyAt } = day.own.getState().talk!;
      let ticks = 0;
      for (; day.minutes < readyAt; ticks++) {
        day.game.advance(50);
      }
      return ticks / 20;
    };
    expect(seconds(0)).toBeGreaterThan(1);
    expect(Math.abs(seconds(1) - seconds(0))).toBeLessThan(0.11);
  });
});

describe("walking up to a coworker", () => {
  const walkTo = (day: Day, person: PersonId) => day.send({ type: "player/moved-to", place: "walking" }, { type: "player/approached", person });

  it("lets Marcus give the next clue, and he also writes it down", () => {
    const day = new Day("joking");
    walkTo(day, "marcus");
    day.pass(1);
    expect(choose(day.desk, 0)).toBe(true);
    expect(day.own.getState().talk?.lines.at(-1)?.text).toBe("One: clue 1");
    day.pass(6);
    expect(day.own.getState().talk).toBeNull();
    expect(day.messageWith("One: clue 1")?.from).toBe("marcus");

    walkTo(day, "marcus"); // Again, after a few minutes.
    day.pass(1);
    choose(day.desk, 0);
    expect(day.own.getState().cluesGiven["mission-1"]).toBe(1);
  });

  it("counts as an update when it is Diane, answers her question, and moves her next one", () => {
    const day = new Day("joking");
    while (!day.own.getState().question) {
      day.pass(0.25);
    }
    walkTo(day, "diane");
    day.pass(1);
    choose(day.desk, 0);
    expect(day.own.getState().question).toBeNull();
    expect(day.state.people.opinion).toBe(52);
    expect(nextCheckInAt(day.desk) - day.minutes).toBeGreaterThan(60);
    day.pass(25);
    expect(day.times("visit/started")).toEqual([]);
  });

  it("is friendly once a day per person, and too much soon after the last talk", () => {
    const day = new Day("joking");
    walkTo(day, "gwen");
    day.pass(1);
    choose(day.desk, 1);
    day.pass(3);
    expect(day.state.people.opinion).toBe(51);
    walkTo(day, "gwen");
    expect(day.own.getState().talk?.choices).toEqual([]);
    day.pass(12);
    walkTo(day, "gwen");
    day.pass(1);
    choose(day.desk, 1);
    expect(day.state.people.opinion).toBe(51);
  });

  it("ends when the player walks on or looks back at the monitor", () => {
    const day = new Day("joking");
    walkTo(day, "sam");
    day.send({ type: "player/moved-to", place: "coffee-machine" });
    expect(day.own.getState().talk).toBeNull();
    day.send({ type: "player/moved-to", place: "desk" }, { type: "player/looked-at", view: "room" }, { type: "player/approached", person: "sam" });
    expect(day.own.getState().talk).not.toBeNull();
    day.send({ type: "player/looked-at", view: "monitor" });
    expect(day.own.getState().talk).toBeNull();
  });

  it("ends when the two are too far apart, but not for someone else or for a visit", () => {
    const day = new Day("joking");
    walkTo(day, "sam");
    day.send({ type: "player/walked-away", person: "gwen" });
    expect(day.own.getState().talk?.person).toBe("sam");
    day.send({ type: "player/walked-away", person: "sam" });
    expect(day.own.getState().talk).toBeNull();

    day.send({ type: "player/moved-to", place: "desk" }, { type: "visit/started", person: "diane", arrivesAt: day.minutes });
    day.pass(1);
    expect(day.own.getState().talk?.kind).toBe("visit");
    day.send({ type: "player/walked-away", person: "diane" });
    expect(day.own.getState().talk?.kind).toBe("visit");
  });
});

describe("asking Marcus for a command (PPL-6)", () => {
  const commandsIn = (day: Day) => day.own.getState().messages.filter(({ from }) => from === "marcus").flatMap(({ text }) => /^\$ (.+)$/m.exec(text)?.[1] ?? []);
  const last = (day: Day) => day.own.getState().messages.filter(({ conversation }) => conversation === "marcus").at(-1)!;
  function dayWithProblem(own?: Partial<PeopleState>): Day {
    const day = new Day("confident", 1, own);
    day.send({ type: "mission/problem-seen", mission: "mission-1" });
    return day;
  }
  function ask(day: Day): string {
    expect(askForCommand(day.desk)).toBe(true);
    day.pass(2);
    return last(day).text;
  }

  it("brings the ticket's own commands first, then general ones, and each once for every ticket", () => {
    const day = dayWithProblem();
    expect(ask(day)).toMatch(/^.+\n\$ rk "One"\nOne: change$/);
    const [search, rebuild] = [ask(day), ask(day)];
    expect(search).toContain('$ grep -rn "ConnectionStrings"');
    expect(rebuild).toContain("/t:Build /p:Configuration=Release");
    expect(rebuild).toContain("just use the rebuild target");
    expect(commandWords.noCommand).toContain(ask(day));
    expect(commandsIn(day)).toHaveLength(3);

    day.send({ type: "site/deployed", commit: "a", solved: ["mission-1"] });
    expect(canAsk(day.desk), "a solved ticket needs no command").toBe(false);
    day.send({ type: "mission/ticket-closed", mission: "mission-1" }, { type: "mission/started", mission: "mission-2" });
    expect(ask(day)).toBe(commandWords.notSeenYet);
    day.send({ type: "mission/problem-seen", mission: "mission-2" });
    expect(ask(day)).toContain('$ rk "Two"');
    const [leadIn, command] = ask(day).split("\n");
    expect(commandWords.again).toContain(leadIn);
    expect(command).toBe(search!.split("\n")[1]);
  });

  it("follows what happened to the code last", () => {
    const day = dayWithProblem();
    const after = (event: GameEvent) => {
      day.send(event);
      return ask(day);
    };
    expect(after({ type: "code/built", outcome: "tests failed" })).toContain("/p:Filter=AddressTests");
    expect(after({ type: "code/built", outcome: "passed" })).toContain("$ git diff");
    expect(after({ type: "code/committed", commit: "a" })).toContain("$ git pull origin master &&");
    expect(after({ type: "code/built", outcome: "passed", unchanged: true }), "still committed").not.toContain("$ git diff");
    expect(after({ type: "code/pushed", commit: "a" })).toContain('"/t:Clean;Build"');
  });

  it("does not call a build a success when nothing was changed", () => {
    const day = dayWithProblem();
    day.send({ type: "code/built", outcome: "passed", unchanged: true });
    expect(ask(day)).toContain('$ rk "One"');
    day.send({ type: "code/built", outcome: "tests failed", unchanged: true });
    expect(ask(day)).toContain("/p:Filter=AddressTests");
  });

  it("does not call one test that passes a success", () => {
    const day = dayWithProblem();
    day.send({ type: "code/built", outcome: "tests failed" }, { type: "code/built", outcome: "passed", partial: true });
    expect(ask(day), "the others still fail").toContain("/p:Filter=AddressTests");
    const other = dayWithProblem();
    other.send({ type: "code/built", outcome: "passed" }, { type: "code/built", outcome: "tests failed", partial: true });
    expect(ask(other), "one that fails is enough").toContain("/p:Filter=AddressTests");
  });

  it("explains the last command once, and only for its own ticket", () => {
    const day = dayWithProblem();
    expect(canAskWhichPart(day.desk)).toBe(false);
    expect(askForCommand(day.desk)).toBe(true);
    expect(canAsk(day.desk), "he is still writing").toBe(false);
    expect(askForCommand(day.desk) || askWhichPart(day.desk)).toBe(false);
    day.reload();
    day.pass(2);
    expect(askWhichPart(day.desk)).toBe(true);
    day.pass(2);
    expect(last(day).text).toBe("One: explained");
    expect(askWhichPart(day.desk)).toBe(false);

    ask(day);
    day.send({ type: "site/deployed", commit: "a", solved: ["mission-1"] }, { type: "mission/ticket-closed", mission: "mission-1" }, { type: "mission/started", mission: "mission-2" });
    expect(canAskWhichPart(day.desk)).toBe(false);
  });

  it("works at his desk too, and the command comes in the chat", () => {
    const day = dayWithProblem();
    const { opinion } = day.state.people;
    day.send({ type: "player/moved-to", place: "walking" }, { type: "player/approached", person: "marcus" });
    day.pass(1);
    const { choices } = day.own.getState().talk!;
    expect(choices).toHaveLength(4);
    expect(choose(day.desk, choices.findIndex(({ text }) => text === commandWords.ask))).toBe(true);
    expect(commandWords.inPerson).toContain(day.own.getState().talk!.lines.at(-1)!.text);
    day.pass(5);
    expect(commandsIn(day)).toEqual(['rk "One"']);
    expect(day.state.people.opinion).toBe(opinion);
  });

  it("works on a day from before the commands and the duck, and nobody answers after he went home", () => {
    const { work: _work, ...older } = newPeopleState();
    const day = dayWithProblem(older);
    day.own.setState({ ...day.own.getState(), work: undefined! });
    expect(ask(day)).toContain('$ rk "One"');
    day.until(17 * 60 + 1);
    day.send({ type: "story/stayed-late" });
    expect(canAsk(day.desk)).toBe(false);
  });
});

describe("Marcus's questions about a change (PPL-7), on a day from before pull requests", () => {
  const remark = (kind: ReviewKind, name = "", other = ""): ReviewRemark => ({ kind, file: "src/CustomerLookup.Data/MonthRepository.cs", line: 14, name, other });
  const fromMarcus = (day: Day) => day.own.getState().messages.filter(({ from }) => from === "marcus");
  const forTicket = (texts: readonly string[]) => texts.map((text) => text.replace("[ticket]", example.ticket.number));
  const thanked = (day: Day) => fromMarcus(day).filter(({ text }) => reviewWords.thanks.some((thanks) => thanks === text));
  const reviewed = (remarks: readonly ReviewRemark[], again = false): GameEvent => ({ type: "code/reviewed", mission: "mission-1", remarks, again });
  function dayWithReview(...remarks: ReviewRemark[]): Day {
    const day = new Day("confident", 1, FROM_BEFORE_REQUESTS);
    day.pass(QUIET_AFTER_STANDUP);
    day.send({ type: "site/deployed", commit: "a", solved: ["mission-1"] }, reviewed(remarks));
    return day;
  }

  it("asks about the two most important things, and changes nothing for the player", () => {
    const day = dayWithReview(remark("only tests", "InOctober"), remark("only tests", "InMay"), remark("no test"), remark("any", "any"));
    const { opinion } = day.state.people;
    day.pass(6);
    const [message] = fromMarcus(day);
    const [leadIn, ...questions] = message!.text.split("\n");
    expect(forTicket(reviewWords.leadIns).map((text) => `${text} Two questions.`)).toContain(leadIn);
    expect(questions).toEqual([
      "Who calls InOctober in MonthRepository.cs, apart from the tests?",
      reviewWords.questions["no test"].ask,
    ]);
    day.send({ type: "chat/replied", id: message!.id, reply: "What would you do instead?" });
    day.pass(2);
    expect(fromMarcus(day).at(-1)!.text.split("\n")).toEqual([
      reviewWords.questions["only tests"].instead.replace("[name]", "InOctober"), reviewWords.questions["no test"].instead,
    ]);
    expect(day.state.people.opinion).toBe(opinion);
  });

  it("says so when he finds nothing", () => {
    const day = dayWithReview();
    day.pass(6);
    const [message, ...others] = fromMarcus(day);
    expect(forTicket(reviewWords.clean)).toContain(message!.text);
    expect([message!.replies, others]).toEqual([[], []]);
  });

  it("still writes after the ticket is closed, and at home after 5 pm", () => {
    const day = new Day("confident", 1, FROM_BEFORE_REQUESTS);
    day.until(17 * 60 + 1);
    day.send({ type: "story/stayed-late" }, reviewed([remark("unused", "InMay")]), { type: "site/deployed", commit: "a", solved: ["mission-1"] }, { type: "mission/ticket-closed", mission: "mission-1" });
    day.pass(30);
    expect(fromMarcus(day).some(({ text }) => text.includes("at home") && text.includes("Nobody calls InMay"))).toBe(true);
  });

  it("notices when what he asked about is gone, and only then", () => {
    const day = dayWithReview(remark("only tests", "InOctober"), remark("no test"));
    day.pass(6);
    day.send(reviewed([remark("no test")], true));
    day.send(reviewed([remark("passes anyway", "IsNew")], true)); // A test that checks nothing is no better than none.
    day.pass(10);
    expect(thanked(day)).toEqual([]);
    day.reload();
    day.send(reviewed([remark("any", "any")], true));
    day.pass(10);
    expect(thanked(day)).toHaveLength(1);
    day.send(reviewed([], true));
    day.pass(10);
    expect(thanked(day)).toHaveLength(1);
  });

  it("reads the newer version when the player was faster than he was", () => {
    const day = dayWithReview(remark("debug output", "Console.WriteLine"));
    day.send(reviewed([], true));
    day.pass(20);
    expect(fromMarcus(day)).toHaveLength(1);
    expect(fromMarcus(day)[0]!.text).not.toContain("Console.WriteLine");
  });

  it("asks about a note that was pushed along, and says thank you when it is gone", () => {
    const day = dayWithReview(remark("note", "notes.txt"));
    day.pass(6);
    expect(fromMarcus(day)[0]!.text).toContain("notes.txt came along with the change.");
    day.send(reviewed([], true));
    day.pass(10);
    expect(thanked(day)).toHaveLength(1);
  });

  it("writes about a file with a strange name", () => {
    const day = dayWithReview({ ...remark("unused", "In{May}"), file: "src/{x}.cs" });
    day.pass(6);
    expect(fromMarcus(day)[0]!.text).toContain("Nobody calls InMay in x.cs.");
  });
});

describe("Marcus and a pull request (PC-11)", () => {
  const remark = (kind: ReviewKind, name = ""): ReviewRemark => ({ kind, file: "src/CustomerLookup.Data/MonthRepository.cs", line: 14, name, other: "" });
  const reviewed = (remarks: readonly ReviewRemark[] | null, number = 3, mission: MissionId | null = "mission-1"): GameEvent => ({ type: "pull-request/reviewed", number, mission, remarks });
  const comments = (day: Day) => day.heard.flatMap(({ event }) => event.type === "pull-request/commented" ? [event] : []);
  const forTicket = (text: string) => text.replace("[ticket]", example.ticket.number);
  const newDay = () => {
    const day = new Day("confident");
    day.pass(2);
    return day;
  };

  it("says in the morning that master is protected, and only on a day with pull requests", () => {
    const heard = (own?: Partial<PeopleState>) => {
      const day = new Day("confident", 1, own);
      day.pass(QUIET_AFTER_STANDUP + 2);
      return day.own.getState().messages.map(({ text }) => text);
    };
    expect(heard()).toEqual([requestWords.morning.text]);
    expect(heard(FROM_BEFORE_REQUESTS)).toEqual([]);
  });

  it("approves within a story minute, asks at most two questions, and does not wait for quiet times", () => {
    const day = newDay();
    const { opinion } = day.state.people;
    day.send(reviewed([remark("only tests", "InOctober"), remark("only tests", "InMay"), remark("not run", "InOctober"), remark("any", "any")]));
    day.pass(1);
    const [first, ...others] = comments(day);
    expect(others).toEqual([]);
    expect(first).toMatchObject({ number: 3, from: "marcus", approves: true, replies: requestWords.replies.map(({ text }) => text) });
    const [leadIn, ...questions] = first!.text.split("\n");
    expect(requestWords.leadIns.map((text) => `${forTicket(text)} Two questions.`)).toContain(leadIn);
    expect(questions).toEqual(["Who calls InOctober in MonthRepository.cs, apart from the tests?", "No test gets as far as line 14 in MonthRepository.cs. Is that on purpose?"]);
    day.send({ type: "pull-request/replied", number: 3, reply: "What would you do instead?" });
    day.pass(1);
    expect(comments(day)[1]!.text.split("\n")).toEqual([
      reviewWords.questions["only tests"].instead.replace("[name]", "InOctober"), reviewWords.questions["not run"].instead,
    ]);
    expect(comments(day)[1]!.approves).toBeUndefined();
    expect(day.state.people.opinion).toBe(opinion);
    expect(day.own.getState().messages.filter(({ text }) => text.includes("InOctober"))).toEqual([]);
  });

  it("approves in any case: without a question, without a ticket, and without a comparison. Nobody approves after 5 pm", () => {
    const day = newDay();
    day.send(reviewed([], 1), reviewed([], 2, null), reviewed(null, 3));
    day.pass(1);
    expect(comments(day).map(({ approves, replies }) => [approves, replies])).toEqual(Array(3).fill([true, undefined]));
    expect(requestWords.clean.map(forTicket)).toContain(comments(day)[0]!.text);
    expect(comments(day).slice(1).map(({ text }) => text)).toEqual([requestWords.withoutTicket, requestWords.skimmed]);
    day.until(17 * 60 + 1);
    day.send({ type: "story/stayed-late" }, reviewed([], 4));
    day.pass(1);
    expect(comments(day)).toHaveLength(3);
  });

  it.each([["does not solve it", "not solved", requestWords.notSolved], ["is right, but has no test for the limit", "no test", requestWords.noTest]] as const)(
    "hears from whoever reported the ticket when the merged code %s", (_name, because, words) => {
      const day = newDay();
      day.send({ type: "mission/in-review", mission: "mission-1" }, { type: "mission/needs-work", mission: "mission-1", because });
      day.pass(10);
      const said = day.own.getState().messages.filter(({ from, text }) => from === example.ticket.from && words.map(forTicket).includes(text));
      expect(said).toHaveLength(1);
    });

  it("reads the newer version when the player was faster, also after a reload", () => {
    const day = newDay();
    day.send(reviewed([remark("debug output", "Console.WriteLine")]));
    day.reload();
    day.send(reviewed([]));
    day.pass(2);
    expect(comments(day)).toHaveLength(1);
    expect(comments(day)[0]!.text).not.toContain("Console.WriteLine");
  });

  it("says thank you once when what he asked about is gone, and does not ask the same in the next pull request", () => {
    const day = newDay();
    day.send(reviewed([remark("only tests", "InOctober"), remark("not run", "InOctober")]));
    day.pass(1);
    day.send(reviewed([remark("not run", "InOctober")]));
    day.pass(1);
    expect(comments(day)).toHaveLength(1);
    day.send(reviewed([remark("not run", "InOctober")], 4));
    day.pass(1);
    expect(comments(day)[1]).toMatchObject({ number: 4, approves: true, text: forTicket(requestWords.askedBefore) });
    day.send(reviewed([remark("any", "any")]), reviewed([]));
    day.pass(2);
    expect(reviewWords.thanks).toContain(comments(day)[2]!.text);
    expect(comments(day)).toHaveLength(3);
  });

  describe("asks for one change first", () => {
    const { requestedChanges } = changeWords;
    const kinds = Object.keys(requestedChanges) as (keyof typeof requestedChanges)[];
    const answer = (reply: string, number = 3): GameEvent => ({ type: "pull-request/replied", number, reply });
    const falseReason = requestedChanges["no test"]!.reasons[0].text;

    it("says what bothers him, and looks again after a push", () => {
      const day = newDay();
      day.send(reviewed([remark("debug output", "Console.WriteLine"), remark("any", "any"), remark("unused", "InMay")]));
      day.pass(1);
      const [first] = comments(day);
      expect(first).toMatchObject({ asksForChange: true, file: "src/CustomerLookup.Data/MonthRepository.cs", line: 14, replies: requestedChanges["debug output"]!.reasons.map(({ text }) => text) });
      expect(first!.approves).toBeUndefined();
      const [leadIn, why, ...end] = first!.text.split("\n");
      expect(changeWords.leadIns.map(forTicket)).toContain(leadIn);
      expect(why).toContain("Console.WriteLine is still in line 14.");
      expect(end).toEqual([changeWords.bothAreFine]);
      day.pass(20);
      expect(comments(day), "he waits, and does not push").toHaveLength(1);
      day.reload();
      day.send(reviewed([remark("any", "any"), remark("unused", "InMay")]));
      day.pass(1);
      const again = comments(day)[1]!;
      expect(again).toMatchObject({ approves: true, replies: requestWords.replies.map(({ text }) => text) });
      const [looked, question, ...rest] = again.text.split("\n");
      expect(changeWords.lookedAgain).toContain(looked);
      expect([question, ...rest]).toEqual([changeWords.andAQuestion, expect.stringContaining("line 14, says \"any\"")]);
      day.send(answer("What would you do instead?"));
      day.pass(1);
      expect(comments(day)[2]!.text).toBe(reviewWords.questions.any.instead);
    });

    it("approves after any push, and says thank you if the change comes later", () => {
      const day = newDay();
      const { opinion } = day.state.people;
      day.send(reviewed([remark("no test")]));
      day.pass(1);
      day.send(reviewed([remark("passes anyway", "IsNew")]));
      day.pass(1);
      expect(comments(day)[1]).toMatchObject({ approves: true, text: changeWords.notWhatIMeant });
      day.send(reviewed([]));
      day.pass(1);
      expect(reviewWords.thanks).toContain(comments(day)[2]!.text);
      expect(comments(day)).toHaveLength(3);
      expect(day.state.people.opinion).toBe(opinion);
    });

    it.each(kinds.flatMap((kind) => requestedChanges[kind]!.reasons.map((reason) => [kind, reason] as const)))("%s: approves after $text", (kind, reason) => {
      const day = newDay();
      const { opinion } = day.state.people;
      day.send(reviewed([remark(kind, "Thing")]));
      day.pass(1);
      day.send(answer(reason.text));
      day.pass(1);
      const isFalse = reason.falseWith?.includes(kind) ?? false;
      expect(comments(day)[1]).toMatchObject({ approves: true, text: (isFalse ? reason.caught! : reason.answer).replaceAll("[name]", "Thing") });
      expect(comments(day)).toHaveLength(2);
      expect(day.state.people.opinion - opinion).toBe(isFalse ? OPINION.falseReason : 0);
    });

    it("believes that a test covers a catch, unless the change shows that none does", () => {
      const costs = (...others: ReviewRemark[]) => {
        const day = newDay();
        const { opinion } = day.state.people;
        day.send(reviewed([remark("swallowed", "FormatException"), ...others]));
        day.pass(1);
        day.send(answer("A test covers that case."));
        return opinion - day.state.people.opinion;
      };
      expect([costs(), costs({ ...remark("not run"), line: 30 }), costs({ ...remark("not run"), file: "Other.cs" })]).toEqual([0, 0, 0]);
      expect([costs({ ...remark("not run"), line: 16 }), costs(remark("no test"))]).toEqual([2, 2]);
    });

    it("asks once in each pull request, and once a day for the same kind of change", () => {
      const day = newDay();
      day.send(reviewed([remark("no test")]));
      day.pass(1);
      day.send(answer("I tried it by hand."));
      day.pass(1);
      day.send(reviewed([remark("no test"), remark("debug output", "Console.WriteLine")]));
      day.pass(3);
      expect(comments(day).map(({ asksForChange = false }) => asksForChange)).toEqual([true, false]);
      day.send(reviewed([remark("no test")], 4, "mission-2"));
      day.pass(1);
      expect(comments(day)[2]).toMatchObject({ approves: true, text: expect.stringContaining(reviewWords.questions["no test"].ask) });
    });

    it("always asks for the test that a ticket wants (PC-13)", () => {
      const own = missions["mission-2"];
      missions["mission-2"] = { ...own, limitTest: { limit: 65, step: 1, refused: "" } };
      try {
        const day = newDay();
        day.send(reviewed([remark("no test")]), reviewed([remark("no test")], 4, "mission-2"));
        day.pass(1);
        expect(comments(day).map(({ asksForChange }) => asksForChange)).toEqual([true, true]);
      } finally {
        missions["mission-2"] = own;
      }
    });

    it("asks for nothing shortly before 5 pm, and writes nothing after it", () => {
      const day = newDay();
      day.until(at(16, 25));
      day.send(reviewed([remark("no test")]));
      day.until(at(16, 35));
      day.send(reviewed([remark("debug output", "Console.WriteLine")], 4));
      day.until(17 * 60 + 1);
      expect(comments(day).map(({ asksForChange = false, approves = false }) => [asksForChange, approves])).toEqual([[true, false], [false, true]]);
      day.send({ type: "story/stayed-late" });
      const { opinion } = day.state.people;
      day.send(answer(falseReason));
      day.pass(5);
      expect(comments(day)).toHaveLength(2);
      expect(day.state.people.opinion, "nobody was there to check it").toBe(opinion);
    });

    it("approves after a reason from another version of the game, too", () => {
      const day = newDay();
      day.send(reviewed([remark("no test")]));
      day.pass(1);
      day.send(answer("Because."));
      day.pass(1);
      expect(comments(day)[1]).toMatchObject({ approves: true, text: changeWords.fairEnough });
    });
  });

  describe("a ticket that is closed before the merge", () => {
    const closeEarly: GameEvent[] = [{ type: "mission/in-review", mission: "mission-1" }, { type: "mission/closed-early", mission: "mission-1" }];
    const merge: GameEvent = { type: "code/pushed", commit: "c", mission: "mission-1" };
    const asksAboutMerge = (day: Day) => day.messages.filter(({ text }) => requestWords.notMerged.some((message) => forTicket(message.text) === text));
    const solved: GameEvent[] = [{ type: "site/deployed", commit: "c", solved: ["mission-1"] }, { type: "mission/ticket-closed", mission: "mission-1" }];

    it("makes somebody ask once about the merge", () => {
      const day = newDay();
      day.send(...closeEarly);
      day.pass(4);
      expect(asksAboutMerge(day)).toEqual([]);
      day.pass(20);
      expect(asksAboutMerge(day)).toHaveLength(1);
      expect(["diane", "marcus"]).toContain(asksAboutMerge(day)[0]!.from);
      day.send({ type: "mission/needs-work", mission: "mission-1", because: "closed", reopened: true }, ...closeEarly);
      day.pass(30);
      expect(asksAboutMerge(day)).toHaveLength(1);
    });

    it("counts with the team only when the merged code solves it, and then nobody asks", () => {
      const day = newDay();
      const { opinion } = day.state.people;
      day.send(...closeEarly);
      expect(day.state.people.opinion).toBe(opinion);
      day.pass(3);
      day.send(merge);
      day.pass(3);
      day.send(...solved);
      expect(day.state.people.opinion).toBe(opinion + OPINION.ticketClosed);
      expect(day.state.missions["mission-1"]).toMatchObject({ status: "closed", closedEarly: false, inReview: false });
      day.pass(20);
      expect(asksAboutMerge(day)).toEqual([]);
    });

    it("still gets the question later, if it is closed too early once more", () => {
      const day = newDay();
      day.send(...closeEarly, merge, { type: "mission/needs-work", mission: "mission-1", because: "not solved", reopened: true });
      day.pass(20);
      expect(asksAboutMerge(day)).toEqual([]);
      day.send(...closeEarly);
      day.pass(20);
      expect(asksAboutMerge(day)).toHaveLength(1);
    });

    it.each([
      ["not solved", example.ticket.from, requestWords.reopened["not solved"]], ["no test", example.ticket.from, requestWords.reopened["no test"]],
      ["closed", "marcus", [requestWords.reopenedByMarcus.closed]], ["master", "marcus", [requestWords.reopenedByMarcus.master]],
    ] as const)("opens again because of \"%s\", and %s says why", (because, person, words) => {
      const day = newDay();
      day.send(...closeEarly, { type: "mission/needs-work", mission: "mission-1", because, reopened: true });
      day.pass(10);
      expect(day.messages.filter(({ from, text }) => from === person && words.map(forTicket).includes(text))).toHaveLength(1);
      expect(day.state.missions["mission-1"]).toMatchObject({ status: "open", closedEarly: false, inReview: false });
    });

    it("needs no answer to Diane's question anymore, and she does not come", () => {
      const day = new Day("modest");
      day.pass(120, (now) => {
        const { question } = now.own.getState();
        if (question && !now.state.missions["mission-1"].closedEarly) {
          now.send(...closeEarly);
          expect(now.own.getState().question).toBeNull();
        }
      });
      expect(day.state.missions["mission-1"].closedEarly).toBe(true);
      expect(day.times("visit/started", "diane")).toEqual([]);
      expect(day.messages.filter(({ from, replies }) => from === "diane" && replies.length > 0)).toEqual([]);
    });

    it("brings no question after 5 pm", () => {
      const day = newDay();
      day.until(17 * 60 + 1);
      day.send({ type: "story/stayed-late" }, ...closeEarly);
      day.pass(60);
      expect(asksAboutMerge(day)).toEqual([]);
    });
  });
});

describe("explaining the problem to the rubber duck (OFF-8)", () => {
  const { noticed } = duckWords;
  /** Explains everything that the duck wants to hear, and returns what the character thinks at the end. */
  function talk(day: Day): string {
    day.send({ type: "player/picked-up", item: "duck" });
    while (day.own.getState().duck!.questions.length > 0) {
      expect(explain(day.desk, "It should work, but it doesn't.")).toBe(true);
      day.pass(0.5);
    }
    const last = day.own.getState().duck!.lines.at(-1)!;
    expect(last.who).toBe("thought");
    day.send({ type: "player/put-down" });
    expect(day.own.getState().duck).toBeNull();
    return last.text;
  }
  const seen = (): Day => {
    const day = new Day("confident");
    day.send({ type: "mission/problem-seen", mission: "mission-1" });
    return day;
  };

  it("takes three sentences in the player's own words, and the duck answers none of them", () => {
    const day = seen();
    day.send({ type: "player/picked-up", item: "duck" });
    expect(day.own.getState().duck).toMatchObject({ questions: duckWords.questions, lines: [{ text: duckWords.firstMeeting }] });
    expect(explain(day.desk, "  {name} says: it crashes.  ")).toBe(true);
    expect(explain(day.desk, "And another thing."), "while the duck is saying nothing").toBe(false);
    day.pass(0.5);
    const [, said, silence] = day.own.getState().duck!.lines;
    expect(said).toMatchObject({ who: "player", text: "{name} says: it crashes." });
    expect(duckWords.silences).toContain(silence!.text);
    expect(day.own.getState().duck!.questions).toEqual(duckWords.questions.slice(1));
  });

  it("does not count a sentence without words", () => {
    const day = seen();
    day.send({ type: "player/picked-up", item: "duck" });
    expect(explain(day.desk, "   ")).toBe(true);
    const { lines, questions } = day.own.getState().duck!;
    expect(questions).toHaveLength(3);
    expect(lines.map(({ who }) => who)).toEqual(["story", "story"]);
  });

  it("ends with a step that the player skipped, and never with the same one twice", () => {
    const day = new Day("confident");
    expect(talk(day)).toBe(noticed.notSeen);
    day.send({ type: "mission/problem-seen", mission: "mission-1" });
    expect(talk(day)).toBe(noticed.noDatabase);
    expect(talk(day)).toBe(noticed.noSearch);
    expect(talk(day)).toBe(noticed.nothingTried);
    expect(duckWords.nothingNoticed).toContain(talk(day));
  });

  it("knows what happened to the code last", () => {
    const day = seen();
    day.send({ type: "database/queried", sql: "SELECT 1" }, { type: "web/searched", query: "null" });
    for (const [event, name] of [
      [{ type: "code/built", outcome: "did not compile" }, "didNotCompile"],
      [{ type: "code/built", outcome: "tests failed" }, "testsFailed"],
      [{ type: "code/built", outcome: "stopped" }, "stopped"],
      [{ type: "code/built", outcome: "passed" }, "passed"],
      [{ type: "code/committed", commit: "a" }, "committed"],
      [{ type: "code/pushed", commit: "a" }, "pushed"],
      [{ type: "build-mule/finished", commit: "a", outcome: "tests failed" }, "buildFailed"],
    ] as const) {
      day.send(event);
      expect(talk(day), name).toBe(noticed[name]);
    }
    day.send({ type: "code/pushed", commit: "b" }, { type: "build-mule/finished", commit: "b", outcome: "passed" });
    expect(talk(day)).toBe(noticed.stillWrong);
    day.send({ type: "site/deployed", commit: "c", solved: ["mission-1"] });
    expect(talk(day)).toBe(noticed.solved);
    day.send({ type: "mission/ticket-closed", mission: "mission-1" });
    expect(talk(day)).toBe(noticed.noTicket);
  });

  it("ignores a coworker's build", () => {
    const day = seen();
    day.send({ type: "build-mule/finished", commit: "x", outcome: "tests failed" });
    expect(day.own.getState().work!.code).toBe("untouched");
  });

  it("starts from zero with the next ticket", () => {
    const day = seen();
    day.send({ type: "database/queried", sql: "SELECT 1" }, { type: "web/searched", query: "null" }, { type: "code/built", outcome: "passed" });
    day.send({ type: "site/deployed", commit: "c", solved: ["mission-1"] }, { type: "mission/ticket-closed", mission: "mission-1" }, { type: "mission/started", mission: "mission-2" });
    expect(day.own.getState().work).toEqual({ lookedAtData: false, searched: false, code: "untouched" });
  });

  it("works on a day from a version without the duck", () => {
    const day = seen();
    const { duck: _duck, work: _work, ...older } = day.own.getState();
    day.own.setState(older);
    day.reload();
    expect(duckWords.nothingNoticed).toContain(talk(day));
    day.send({ type: "code/built", outcome: "passed" });
    expect(day.own.getState().work).toBeUndefined();
  });

  it("goes on after a reload in the middle of the talk", () => {
    const day = seen();
    day.send({ type: "player/picked-up", item: "duck" });
    explain(day.desk, "It crashes.");
    const { duck } = day.own.getState();
    day.reload();
    expect(day.state.player.holding).toBe("duck");
    expect(day.own.getState().duck).toEqual(duck);
    day.pass(0.5);
    expect(explain(day.desk, "For some customers.")).toBe(true);
  });

  it("is still possible a minute before midnight, where the clock stops", () => {
    const day = seen();
    day.until(at(17), silent);
    day.send({ type: "story/stayed-late" });
    day.until(at(23, 59), silent);
    day.pass(5, silent);
    expect(talk(day)).toBe(noticed.noDatabase);
  });

  it("ends when Diane arrives, and she notices (PPL-2)", () => {
    const day = new Day("joking");
    while (!day.state.people.visitor) {
      day.pass(0.25, silent);
    }
    day.send({ type: "player/picked-up", item: "duck" });
    explain(day.desk, "Well, it's like this.");
    while (!day.own.getState().talk) {
      day.pass(0.25);
    }
    expect(duringDuck).toContain(day.own.getState().talk!.lines[0]!.text);
    expect(day.state.player.holding).toBeNull();
    expect(day.own.getState().duck).toBeNull();
    // She has the player's attention first.
    expect(() => day.game.send({ type: "player/picked-up", item: "duck" })).toThrow("not possible");
  });

  it("is overheard once a day", () => {
    const day = seen();
    talk(day);
    talk(day);
    day.pass(20, answers(0));
    expect(day.messages.filter(({ text }) => text.includes("Is the duck free later?"))).toHaveLength(1);
  });
});

describe("pausing and reloading (DAY-7)", () => {
  it("stops everything while the game is paused, also a sentence", () => {
    const day = new Day("joking");
    while (!day.own.getState().talk) {
      day.pass(0.25, silent);
    }
    day.send({ type: "clock/paused" });
    const before = structuredClone(day.game.toSave());
    day.pass(200);
    expect(choose(day.desk, 0)).toBe(false);
    expect(day.game.toSave()).toEqual(before);
  });

  it("goes on exactly the same after a reload at any moment", () => {
    for (const introduction of introductions) {
      const plain = new Day(introduction, 4).planMissions();
      const reloaded = new Day(introduction, 4).planMissions();
      let step = 0;
      const player = ignores(0);
      plain.until(at(14), player);
      reloaded.until(at(14), (day) => {
        player(day);
        // Every 1.75 minutes, so that many reloads fall into a walk or a visit.
        if (++step % 7 === 0) {
          day.reload();
        }
      });
      expect(plain.times("visit/arrived").length).toBeGreaterThan(2);
      expect(reloaded.heard).toEqual(plain.heard);
      expect(reloaded.game.toSave()).toEqual(plain.game.toSave());
    }
  });
});

describe("events from elsewhere", () => {
  it("handles a visit and a message that another part or window.game started", () => {
    const day = new Day("joking");
    day.send({ type: "visit/started", person: "marcus", arrivesAt: day.minutes + 1 });
    day.pass(2);
    expect(day.own.getState().talk).toMatchObject({ kind: "visit", person: "marcus" });
    day.pass(15);
    expect(day.state.people.visitor).toBeNull();
    day.send({ type: "chat/message-received", id: "x", from: "sam", text: "Hello" });
    expect(day.messageWith("Hello")).toMatchObject({ id: "x", conversation: "sam" });
  });

  it("never leaves a silent visitor at the desk, who would block the monitor", () => {
    const day = new Day("joking");
    day.send({ type: "visit/started", person: "diane", arrivesAt: day.minutes }, { type: "visit/arrived", person: "diane" });
    day.own.setState({ ...day.own.getState(), talk: null, visit: null });
    day.pass(2);
    expect(day.state.people.visitor).toBeNull();
  });

  it("does nothing without missions", () => {
    const day = new Day("joking");
    const empty = createGame({ parts });
    empty.send({ type: "story/commute-finished" });
    empty.send({ type: "story/signature-created", name: "Alex", pronouns: THEY });
    empty.send({ type: "story/introduction-chosen", introduction: "modest" });
    empty.send({ type: "mission/started", mission: "mission-1" });
    for (let step = 0; step < 4 * 200; step++) {
      empty.advance(REAL_MS_PER_STORY_MINUTE / 4);
    }
    expect(empty.getState().story.stage).toBe(day.state.story.stage);
  });
});

describe("a crash of the player's computer (PC-6)", () => {
  /** Until Diane has asked something in the chat. */
  function asked(): { day: Day; opinion: number } {
    const day = new Day("modest", 1, {}, at(10));
    while (!day.own.getState().question) {
      day.pass(0.25);
    }
    return { day, opinion: day.state.people.opinion };
  }
  const restart = (day: Day) => {
    day.pass(2);
    day.send({ type: "computer/restarting" });
    day.pass(4);
    day.send({ type: "computer/ready" });
  };
  const openQuestion = (day: Day) => day.messages.find(({ id }) => id === day.own.getState().question?.message);

  it("is an answer to Diane's message, and costs nothing", () => {
    const { day, opinion } = asked();
    expect(openQuestion(day)!.replies).not.toContainEqual(crashWords.crashReply);
    day.send({ type: "computer/crashed" });
    restart(day);
    const { id, replies } = openQuestion(day)!;
    expect(replies).toHaveLength(3);
    expect(replies.filter(({ stuck }) => stuck)).toHaveLength(1);
    day.send({ type: "chat/replied", id, reply: crashWords.crashReply.text });
    day.pass(3);
    expect(day.messageWith(crashWords.crashReply.answer!)).toBeDefined();
    expect(day.state.people.opinion).toBe(opinion);
    expect(day.times("visit/started")).toEqual([]);
  });

  it("excuses the player when Diane comes to the desk, also after a reload", () => {
    const { day, opinion } = asked();
    day.pass(13);
    day.send({ type: "computer/crashed" });
    day.reload();
    while (!day.own.getState().talk) {
      day.pass(0.25);
    }
    expect(day.state.computer.crash!.phase).toBe("blue");
    expect(day.own.getState().talk!.lines.map(({ text }) => text)).toEqual([crashWords.crashOpening, crashWords.crashTopic.rounds[0].ask]);
    day.pass(4, (now) => choose(now.desk, 0));
    expect(day.times("visit/ended", "diane")).toHaveLength(1);
    expect(day.state.people.opinion).toBe(opinion);
  });

  it("excuses a question that Diane asks during the restart", () => {
    const day = new Day("modest", 1, {}, at(9));
    while (day.minutes < nextCheckInAt(day.desk) - 3) {
      day.pass(0.25);
    }
    day.send({ type: "computer/crashed" });
    restart(day);
    expect(openQuestion(day)?.replies).toContainEqual(crashWords.crashReply);
  });

  it("is something to talk about, during the restart and once afterwards", () => {
    const day = new Day("modest", 1, {}, at(10));
    day.until(at(9, 20));
    day.send({ type: "computer/crashed" }, { type: "player/moved-to", place: "walking" }, { type: "player/approached", person: "sam" });
    expect(day.own.getState().talk!.lines[0]!.text).toBe(crashWords.whileDown.sam);
    day.send({ type: "player/walked-away", person: "sam" }, { type: "player/approached", person: "diane" });
    expect(day.own.getState().talk!.choices).toContainEqual(crashWords.crashChoice);
    restart(day);
    day.pass(20);
    const texts: readonly string[] = crashWords.afterwards.map(({ text }) => text);
    expect(day.messages.filter(({ text }) => texts.includes(text))).toHaveLength(1);
  });
});

describe("a computer that the player turned off (PC-9)", () => {
  it.each(["power/off", "power/asleep"] as const)("%s: Diane comes to the dark desk, and the silence was the player's own choice", (type) => {
    const day = new Day("modest");
    day.send({ type });
    while (!day.own.getState().talk) {
      day.pass(0.25);
    }
    const { opinion } = day.state.people;
    const [opening, ask] = day.own.getState().talk!.lines.map(({ text }) => text);
    expect(darkOpenings).toContain(opening);
    expect(ask).toBe(darkTopic.rounds[0].ask);
    expect(day.own.getState().question).toBeNull();
    day.pass(4, (now) => choose(now.desk, 0));
    expect(day.times("visit/ended", "diane")).toHaveLength(1);
    expect(day.state.people.opinion).toBe(opinion);
    expect(day.messages.some(({ replies }) => replies.some(({ text }) => text === crashWords.crashReply.text))).toBe(false);
  });

  it("is not dark while it starts", () => {
    const day = new Day("modest");
    day.send({ type: "power/starting" });
    while (!day.own.getState().talk) {
      day.pass(0.25);
    }
    expect(darkOpenings).not.toContain(day.own.getState().talk!.lines[0]!.text);
  });

  it("is no blue screen: nobody writes about one afterwards", () => {
    const day = new Day("modest");
    day.send({ type: "power/starting" }, { type: "player/moved-to", place: "walking" }, { type: "player/approached", person: "sam" });
    expect(day.own.getState().talk!.lines[0]!.text).not.toBe(crashWords.whileDown.sam);
    day.send({ type: "player/walked-away", person: "sam" });
    day.pass(20);
    expect(day.times("power/on")).toEqual([]); // Only the computer's own folder starts it.
    day.send({ type: "power/on" });
    day.pass(20);
    const texts: readonly string[] = crashWords.afterwards.map(({ text }) => text);
    expect(day.messages.filter(({ text }) => texts.includes(text))).toEqual([]);
  });
});
