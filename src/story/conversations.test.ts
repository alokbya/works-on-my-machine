import { describe, expect, it } from "vitest";
import { textProblems } from "../../checks/content-text.ts";
import { HE, type Named, type Pronouns, SHE, THEY } from "../shared/people.ts";
import { writeAbout } from "../shared/player-text.ts";
import { newGameState } from "../shared/state.ts";
import type { Introduction, Update } from "../shared/story.ts";
import { answersTo, commentOn, describeOpinion, finalStandup, firstStandup, INTRODUCTIONS, type Line, marcusMorning, type Progress, reactionsTo, updatesFor } from "./conversations.ts";
import { outcomeOf } from "./score.ts";
import { type DayFacts, type Morning, newStoryState } from "./state.ts";

const introductions: readonly Introduction[] = ["confident", "modest", "joking"];
const updates: readonly Update[] = ["straightforward", "roundabout"];
const ZE: Pronouns = { subject: "ze", object: "zir", possessive: "zir", verbs: "singular" };
const players: readonly Named[] = [
  { name: "Alex", pronouns: SHE },
  { name: "Alex", pronouns: HE },
  { name: "Alex", pronouns: THEY },
  { name: "Maximiliana Featherstonehaugh-Cholmondeley", pronouns: ZE },
];

/** Every situation that the final standup can start from. */
const days: readonly Progress[] = introductions.flatMap((introduction) => [20, 80].flatMap((opinion) =>
  [1, 2, 3].flatMap((total) => Array.from({ length: total + 1 }, (_, closed) => closed).flatMap((closed) => {
    const open = closed === total ? [null] : [{ problemSeen: true }, { problemSeen: false }];
    return open.flatMap((ticket) => Array.from({ length: ticket ? total - closed : 1 }, (_, more): Progress =>
      ({ closed, total, opinion, introduction, open: ticket, started: ticket ? more + 1 : 0 })));
  }))));

const facts = (leftAt: number | null): DayFacts => ({ ...newStoryState().facts, leftAt });

const NOTHING: Morning = { merged: [], left: [] };
/** Everything that Marcus can have done before the standup. */
const mornings: readonly Morning[] = [[], [null], ["mission-1"], ["mission-1", "mission-2"], ["mission-1", null, null]].flatMap((merged) =>
  [[], ["build"], ["conflict"], ["no time"], ["build", "conflict"]].flatMap((left) =>
    [undefined, ["mission-1"], ["mission-1", "mission-2"]].map((reopened) => ({ merged, left, reopened }) as Morning)));

const everyLine: readonly Line[] = [
  ...mornings.flatMap((morning) => marcusMorning(newGameState(), morning)),
  ...[1, 2, 3].flatMap(firstStandup),
  ...introductions.flatMap(reactionsTo),
  ...days.flatMap((day) => [
    ...[null, 15 * 60, 17 * 60, 20 * 60].flatMap((leftAt) => finalStandup(newGameState(), day, facts(leftAt), NOTHING)),
    ...updates.flatMap((update) => answersTo(day, update, outcomeOf(day, update))),
  ]),
];

const everyText = [
  ...everyLine.map(({ text }) => text),
  ...INTRODUCTIONS.map(({ text }) => text),
  ...days.flatMap((day) => updates.map((update) => commentOn(outcomeOf(day, update), day))),
  ...Array.from({ length: 101 }, (_, opinion) => describeOpinion(opinion)),
];

describe("what people say (DAY-4)", () => {
  it("has no unknown placeholders and no real brands", () => {
    expect([...new Set(everyText)].flatMap(textProblems)).toEqual([]);
  });

  it("agrees with every set of pronouns", () => {
    for (const player of players) {
      const { subject, verbs } = player.pronouns;
      for (const { text } of everyLine) {
        const written = writeAbout(player, text);
        const wrong = verbs === "singular" ? "is|has|doesn't|likes" : "are|have|don't|like";
        const right = verbs === "singular" ? "are|have|don't|like" : "is|has|doesn't|likes";
        expect(written).toMatch(/^[A-Z"].*[.?"]$/s);
        expect(written, `needs one of ${wrong}`).not.toMatch(new RegExp(`(?<!\\w)${subject} (?:${right})(?!\\w)`, "i"));
      }
    }
  });

  it("reads the same for she and they, apart from the pronouns and the verbs", () => {
    const line = firstStandup(3).find(({ text }) => text.includes("starts writing code"))!.text;
    expect(writeAbout(players[0]!, line)).toBe(
      "And Alex starts writing code today. You all know her from training. She has the customer lookup app, and there are three small tickets in her queue. One at a time is fine.",
    );
    expect(writeAbout(players[2]!, line)).toContain("You all know them from training. They have the customer lookup app, and there are three small tickets in their queue.");
    expect(writeAbout(players[3]!, line)).toContain("Ze has the customer lookup app, and there are three small tickets in zir queue.");
  });
});

describe("the updates (STU-2)", () => {
  const day = (closed: number, total: number, problemSeen?: boolean, started = problemSeen === undefined ? 0 : 1): Progress =>
    ({ closed, total, opinion: 50, introduction: "modest", open: problemSeen === undefined ? null : { problemSeen }, started });
  const honest = (progress: Progress) => updatesFor(progress)[0]!.text;

  it("tells the truth about every ticket", () => {
    expect(honest(day(3, 3))).toBe("All three tickets are closed, and the fixes are on the test site.");
    expect(honest(day(2, 3, true))).toBe("I closed two of the three tickets. I've seen the problem in the next one, but it isn't fixed.");
    expect(honest(day(1, 3, false))).toBe("I closed one of the three tickets. I haven't found the problem in the next one yet. I didn't get to the last one.");
    expect(honest(day(0, 3, false))).toBe("I didn't close any of the tickets. I haven't found the problem in the first one yet. I didn't get to the others.");
    expect(honest(day(0, 3, false, 3))).toBe("I didn't close any of the tickets. I've started all of them, but the problems aren't gone.");
    expect(honest(day(1, 3, false, 2))).toBe("I closed one of the three tickets. I've started the others, but the problems aren't gone.");
    expect(honest(day(0, 3, true, 2))).toBe("I didn't close any of the tickets. I've started two of them, but the problems aren't gone. I didn't get to the last one.");
  });

  it("also fits a day with one ticket, as long as the others are not written", () => {
    expect(honest(day(1, 1))).toBe("The ticket is closed, and the fix is on the test site.");
    expect(honest(day(0, 1, true))).toBe("I didn't close the ticket. I've seen the problem in it, but it isn't fixed.");
  });

  it("says nothing exact in the roundabout one", () => {
    for (const progress of days) {
      expect(updatesFor(progress)[1]!.text).not.toMatch(/closed|open|one|two|three|\d/);
    }
  });

  it("falls apart after one question from Diane when the team's opinion is low", () => {
    const lines = answersTo(day(1, 3, true), "roundabout", "falls-apart");
    expect(lines.filter(({ speaker, text }) => speaker === "diane" && text.includes("?"))).toHaveLength(1);
    expect(lines.map(({ text }) => text)).toContain("The ticket system means closed. It says one of three.");
  });
});
