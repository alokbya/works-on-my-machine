// The coworkers' own pull requests (PPL-8), with the real rules, the real content and a fast clock.

import { describe, expect, it, vi } from "vitest";
import { readCoworkerRequests } from "../../checks/coworker-request-format.ts";
import { readContent } from "../../checks/files.ts";
import { createGame, type RunningGame } from "../core/game.ts";
import type { Save } from "../core/save.ts";
import { addressOf, CONCERN_IDS, type CoworkerRequest, isRight, nameOfRequest, type Remark } from "../shared/coworker-requests.ts";
import type { GameEvent } from "../shared/events.ts";
import { readMission } from "../shared/formats/mission.ts";
import type { OwnData, Parts } from "../shared/parts.ts";
import { THEY } from "../shared/people.ts";
import { REAL_MS_PER_STORY_MINUTE } from "../shared/time.ts";
import { runDay } from "./day.ts";
import { newPeopleState, type PeopleState } from "./state.ts";
import { COWORKER_REQUEST, OPINION, QUIET_TIMES } from "./timing.ts";
import { at } from "./words/types.ts";

const part = (id: string, more: object = {}) => ({ id, stateVersion: 1, newState: () => null, ...more });
const parts = {
  story: part("story"), computer: part("computer"), office: part("office"), inventedWeb: part("invented-web"), phoneGame: part("phone-game"), music: part("music"),
  developerTools: part("developer-tools", { createServices: () => ({}) }), reactPreview: part("react-preview", { createServices: () => ({}) }),
  peopleAndTime: part("people-and-time", { newState: newPeopleState, start: runDay }),
} as unknown as Parts;

const content = readContent();
const coworkerRequests = readCoworkerRequests(content);
const ids = Object.keys(coworkerRequests);
const missions = { "mission-1": { ...readMission(content, "example"), messages: [] } };

class Day {
  readonly heard: { readonly minutes: number; readonly event: GameEvent }[] = [];
  game: RunningGame;

  constructor(toReview: readonly string[], seed = 1, isOld = false) {
    this.game = createGame({ parts, missions, coworkerRequests, toReview });
    if (isOld) { // Saved by a version that did not have them yet.
      const { coworkerRequests: _, ...state } = this.game.getState();
      this.game = createGame({ parts, missions, coworkerRequests, save: { ...structuredClone(this.game.toSave()), state } as Save });
    }
    this.listen();
    this.own.setState({ ...this.own.getState(), seed });
    this.send({ type: "story/commute-finished" }, { type: "story/signature-created", name: "Alex", pronouns: THEY });
    this.pass(5);
    this.send({ type: "story/introduction-chosen", introduction: "confident" }, { type: "mission/started", mission: "mission-1" }, { type: "player/moved-to", place: "desk" });
  }

  get own() { return this.game.ownData("people-and-time") as OwnData<PeopleState>; }
  get minutes() { return this.game.getState().clock.minutes; }
  get requests() { return this.game.getState().coworkerRequests!; }
  get messages() { return this.own.getState().messages; }

  private listen(): void {
    this.game.listen((event) => { this.heard.push({ minutes: this.minutes, event }); });
  }
  reload(): void {
    this.game = createGame({ parts, missions, coworkerRequests, save: structuredClone(this.game.toSave()) as Save });
    this.listen();
  }
  /** Nothing happens in between. */
  jumpTo(minutes: number): void {
    const save = structuredClone(this.game.toSave()) as Save;
    this.game = createGame({ parts, missions, coworkerRequests, save: { ...save, state: { ...save.state, clock: { ...save.state.clock, minutes } } } });
    this.listen();
  }
  send(...events: GameEvent[]): void {
    for (const event of events) {
      expect(this.game.send(event), JSON.stringify(event)).toBe(true);
    }
  }
  /** The player answers Diane right away, as her question would hold everything else back. */
  pass(minutes: number): void {
    for (let step = 0; step < minutes * 4; step++) {
      this.game.advance(REAL_MS_PER_STORY_MINUTE / 4);
      const { question, messages } = this.own.getState();
      const reply = question && messages.find(({ id }) => id === question.message)?.replies[0];
      if (question && reply) {
        this.send({ type: "chat/replied", id: question.message, reply: reply.text });
      }
    }
  }
  passUntil(done: () => boolean, most = 480): void {
    for (let minute = 0; minute < most && !done(); minute++) {
      this.pass(1);
    }
    expect(done()).toBe(true);
  }
  when = (type: GameEvent["type"]) => this.heard.filter(({ event }) => event.type === type).map(({ minutes }) => minutes);
  /** Why the opinion has changed, apart from the answers that this test gives Diane. */
  get otherReasons() {
    return this.heard.flatMap(({ event }) => event.type === "opinion/changed" && !event.reason.startsWith("Answered diane") ? [event.reason] : []);
  }
  /** What a review has changed. */
  get bonuses() {
    return this.heard.flatMap(({ event }) => event.type === "opinion/changed" && event.reason.startsWith("Found") ? [event.by] : []);
  }
  comments = (id: string) => this.requests.find((request) => request.id === id)!.comments;
}

const openAt = (day: Day, index = 0) => day.passUntil(() => day.requests[index]!.status === "open");
/** Three remarks, one of them right if there is anything to find. */
function remarksAbout({ after, mistake }: CoworkerRequest): readonly Remark[] {
  const [file] = Object.keys(after) as [string];
  const wrong: Remark[] = [{ file, line: 1, concern: "exposed" }, { file, line: 2, concern: "exposed" }];
  return mistake ? [...wrong, { file: mistake.file, line: mistake.line, concern: mistake.counts[0]!.concerns[0]! }] : wrong;
}

describe("a request for a review", () => {
  it("comes twice a day, with the address, and never into a quiet time", () => {
    for (let seed = 1; seed <= 12; seed++) {
      const day = new Day([ids[0]!, ids[2]!], seed);
      day.pass(at(14, 45) - day.minutes);
      const [first, second] = day.when("coworker-request/opened") as [number, number];
      expect(first, `seed ${seed}`).toBeGreaterThan(at(9, 50));
      expect(first, `seed ${seed}`).toBeLessThan(at(11, 25));
      expect(second, `seed ${seed}`).toBeGreaterThan(at(13, 44));
      expect(second, `seed ${seed}`).toBeLessThan(at(14, 40));
      for (const minutes of [first, second]) {
        expect(QUIET_TIMES.some(([from, to]) => minutes >= from && minutes < to), `seed ${seed}`).toBe(false);
      }
      for (const id of [ids[0]!, ids[2]!]) {
        const { author } = coworkerRequests[id]!;
        const message = day.messages.find(({ text }) => text.endsWith(`\n${addressOf(coworkerRequests[id]!)}`));
        expect(message).toMatchObject({ from: author, replies: [] });
        expect(message!.text).not.toMatch(/[[\]{}]/);
      }
    }
  });

  it("does not come on a day from an earlier version", () => {
    const day = new Day([ids[0]!], 1, true);
    day.pass(120);
    expect(day.game.getState().coworkerRequests).toBeUndefined();
    expect(day.messages.some(({ text }) => text.includes("git.thirdprairie"))).toBe(false);
  });
});

describe("after the player's review", () => {
  it("every remark gets an answer at its line, and the pull request is merged while the player can still watch", () => {
    for (const id of ids) {
      const request = coworkerRequests[id]!;
      for (const [remarks, approves] of [[remarksAbout(request), false], [remarksAbout(request), true], [remarksAbout(request).slice(0, 1), false], [[], true]] as const) {
        const day = new Day([id]);
        openAt(day);
        day.send({ type: "coworker-request/reviewed", request: id, approves, remarks });
        const started = day.minutes;
        day.passUntil(() => day.requests[0]!.status === "merged", 14);
        expect(day.minutes - started, id).toBeLessThan(14);

        const comments = day.comments(id);
        remarks.forEach(({ file, line }, index) => expect(comments[index], id).toMatchObject({ from: request.author, file, line }));
        expect(new Set(comments.map(({ text }) => text)).size, id).toBe(comments.length);
        const found = remarks.some((remark) => isRight(request, remark));
        const texts = comments.map(({ text }) => text);
        const { mistake, fine } = request;
        // Whatever the player said, the last word about the code is true.
        expect(texts.filter((text) => [mistake?.found, mistake?.noticed, fine].includes(text)), id).toEqual([found ? mistake!.found : mistake?.noticed ?? fine]);
        expect(day.requests[0]!.correctedAt !== undefined, id).toBe(mistake !== undefined);
        expect(comments.every(({ from, approves: approval }) => !approval || from !== request.author), id).toBe(true);
        expect(approves && !mistake || comments.at(-1)!.approves === true, id).toBe(true);
        // Only a real mistake makes a difference: not an approval, and not a remark about something else.
        expect(day.otherReasons, id).toEqual(found ? [`Found the mistake in ${nameOfRequest(request)}`] : []);
        expect(day.bonuses, id).toEqual(found ? [OPINION.foundMistake] : []);

        day.pass(8);
        expect(day.messages.filter(({ from, text }) => from === request.author && text.includes(addressOf(request))), id).toHaveLength(2);
      }
    }
  });

  it("the bonus for a real mistake comes once, also for two right remarks, after a reload and at 5 pm", () => {
    const request = Object.values(coworkerRequests).find(({ mistake }) => mistake)!;
    const { file, line, counts } = request.mistake!;
    const [{ concerns }] = counts as [(typeof counts)[number]];
    const right: Remark[] = [{ file, line, concern: concerns[0]! }, { file: counts.at(-1)!.file, line: counts.at(-1)!.to, concern: counts.at(-1)!.concerns.at(-1)! }];
    expect(right.every((remark) => isRight(request, remark))).toBe(true);
    const review = () => {
      const day = new Day([request.id]);
      openAt(day);
      day.send({ type: "coworker-request/reviewed", request: request.id, approves: false, remarks: right });
      return day;
    };
    const reloaded = review();
    for (let minute = 0; minute < 16; minute++) {
      reloaded.pass(1);
      reloaded.reload();
    }
    expect(reloaded.requests[0]!.status).toBe("merged");
    expect(reloaded.bonuses).toEqual([OPINION.foundMistake]);

    const late = review();
    vi.spyOn(console, "warn").mockImplementation(() => {});
    late.jumpTo(at(16, 59));
    late.pass(3);
    expect(late.requests[0]!.status).toBe("merged");
    expect(late.bonuses).toEqual([OPINION.foundMistake]);
    vi.restoreAllMocks();
  });

  it("nobody writes in the chat while the player has the page open", () => {
    const request = coworkerRequests[ids[0]!]!;
    const day = new Day([request.id]);
    openAt(day);
    day.send(
      { type: "browser/navigated", address: addressOf(request) }, { type: "computer/tool-opened", tool: "browser" }, { type: "player/looked-at", view: "monitor" },
      { type: "coworker-request/reviewed", request: request.id, approves: true, remarks: [] },
    );
    day.passUntil(() => day.requests[0]!.status === "merged", 14);
    day.pass(10);
    expect(day.messages.filter(({ text }) => text.includes(addressOf(request)))).toHaveLength(1);
  });

  it("a reload in the middle changes nothing", () => {
    const { id } = coworkerRequests[ids[0]!]!;
    const texts = (reloads: boolean) => {
      const day = new Day([id]);
      openAt(day);
      day.send({ type: "coworker-request/reviewed", request: id, approves: false, remarks: remarksAbout(coworkerRequests[id]!) });
      for (let minute = 0; minute < 16; minute++) {
        day.pass(1);
        reloads && day.reload();
      }
      return [day.requests[0]!.status, day.comments(id)];
    };
    expect(texts(true)).toEqual(texts(false));
  });
});

describe("without the player's review", () => {
  it("somebody else does it later, and nobody says a word about that", () => {
    for (const id of ids) {
      const day = new Day([id]);
      openAt(day);
      const opened = day.minutes;
      day.passUntil(() => day.comments(id).length > 0);
      expect(day.minutes - opened).toBeGreaterThan(COWORKER_REQUEST.withoutThePlayer - 2);
      day.passUntil(() => day.requests[0]!.status === "merged", 14);
      day.pass(8);
      const approvals = day.comments(id).filter(({ approves }) => approves);
      expect(approvals, id).toHaveLength(1);
      expect(day.messages.filter(({ text }) => text.includes("git.thirdprairie")), id).toHaveLength(1);
      expect(day.otherReasons, id).toEqual([]);
    }
  });

  it("waits while the player is still reading it", () => {
    const request = coworkerRequests[ids[0]!]!;
    const day = new Day([request.id]);
    openAt(day);
    day.send({ type: "browser/navigated", address: addressOf(request) }, { type: "computer/tool-opened", tool: "browser" });
    const read = () => day.game.getState().player.view === "monitor" || day.send({ type: "player/looked-at", view: "monitor" });
    for (let minute = 0; minute < COWORKER_REQUEST.withoutThePlayer + 30; minute++) {
      if (!day.game.getState().people.visitor) {
        read();
      }
      day.pass(1);
    }
    expect(day.comments(request.id)).toEqual([]);
    day.send({ type: "browser/navigated", address: "lookabout.example" });
    day.passUntil(() => day.requests[0]!.status === "merged", 14);
  });

  it("nothing stays open after 5 pm, and what never came can still be a surprise", () => {
    const day = new Day([ids[0]!, ids[3]!]);
    openAt(day);
    const first = day.requests[0]!.id;
    // The clock jumps to the end of the day, before the second one arrives.
    day.jumpTo(at(16, 59));
    day.own.setState({ ...day.own.getState(), planned: [] });
    vi.spyOn(console, "warn").mockImplementation(() => {});
    day.pass(3);
    expect(day.game.getState().story.stage).toBe("five-pm");
    expect(day.requests.map(({ status }) => status)).toEqual(["merged", "planned"]);
    expect(day.comments(first).filter(({ approves }) => approves)).toHaveLength(1);
    vi.restoreAllMocks();
  });
});

it("every concern has an answer of its own", () => {
  for (const { id, answers } of Object.values(coworkerRequests)) {
    expect(new Set(CONCERN_IDS.map((concern) => answers[concern])).size, id).toBe(CONCERN_IDS.length);
  }
});
