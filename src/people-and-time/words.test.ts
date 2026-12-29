// Rules for the writing: no real brands, no broken placeholders, nothing twice.

import { expect, it } from "vitest";
import { textProblems } from "../../checks/content-text.ts";
import { MISSION_IDS } from "../shared/missions.ts";
import { HE, PERSON_IDS, SHE, THEY } from "../shared/people.ts";
import { writeAbout } from "../shared/player-text.ts";
import * as checkIns from "./words/check-ins.ts";
import { chatter, lateMessages, reactions } from "./words/chatter.ts";
import * as commands from "./words/commands.ts";
import * as coworkerRequests from "./words/coworker-requests.ts";
import * as crash from "./words/crash.ts";
import * as power from "./words/power.ts";
import * as duck from "./words/duck.ts";
import * as marcus from "./words/marcus.ts";
import * as requests from "./words/pull-requests.ts";
import * as changes from "./words/requested-changes.ts";
import * as review from "./words/review.ts";
import * as talks from "./words/talks.ts";
import { thoughts } from "./words/thoughts.ts";
import * as visits from "./words/visits.ts";

/** Every text in these files, however deep. Ids and names of people are not texts. */
function textsIn(value: unknown, key = ""): string[] {
  if (typeof value === "string") {
    return ["id", "from", "person", "mission"].includes(key) ? [] : [value];
  }
  return value && typeof value === "object" ? Object.entries(value).flatMap(([name, inner]) => textsIn(inner, name)) : [];
}
const all = textsIn([checkIns, chatter, lateMessages, reactions, commands, commands.general(true), commands.general(false), coworkerRequests, requests, changes, crash, duck, marcus, power, review, talks, thoughts, visits]);

it("names no real brand and uses only placeholders that exist", () => {
  expect(all.length).toBeGreaterThan(300);
  expect(all.flatMap((text) => textProblems(text).map((problem) => `${text}: ${problem}`))).toEqual([]);
});

it("repeats no message, question or joke", () => {
  const said = [
    ...checkIns.checkIns, ...checkIns.brokenPromises, ...chatter, ...lateMessages, ...visits.dropIns.map(({ ask }) => ({ text: ask })),
    ...visits.topics.flatMap(({ rounds }) => rounds.map(({ ask }) => ({ text: ask }))),
  ].map(({ text }) => text);
  expect(new Set(said).size).toBe(said.length);
  const answers = [...checkIns.checkIns, ...chatter].flatMap(({ replies = [] }) => replies.map(({ answer }) => answer))
    .concat(visits.topics.flatMap(({ rounds }) => rounds.flatMap(({ choices }) => choices.map(({ answer }) => answer))));
  expect(answers.filter((answer, index) => answers.indexOf(answer) !== index)).toEqual([]);
  const ids = [...checkIns.checkIns, ...checkIns.brokenPromises, ...chatter, ...lateMessages, ...visits.topics, ...visits.dropIns].map(({ id }) => id);
  expect(new Set(ids).size).toBe(ids.length);
});

it("keeps messages short enough to read at a glance, and replies short enough for a button", () => {
  expect([...checkIns.checkIns, ...chatter, ...lateMessages].filter(({ text }) => text.length > 170)).toEqual([]);
  const replies = [...checkIns.checkIns, ...chatter, ...lateMessages].flatMap(({ replies = [] }) => replies);
  expect(replies.filter(({ text }) => text.length > 45)).toEqual([]);
});

it("fills in only words that Marcus's questions have (PPL-7)", () => {
  const { questions, leadIns, leadInAtHome, clean, cleanAtHome } = review;
  const known = (text: string) => [...text.matchAll(/\[(.*?)\]/g)].map(([, word]) => word);
  for (const [kind, { ask, instead }] of Object.entries(questions)) {
    expect(ask.length, kind).toBeLessThanOrEqual(130);
    expect(known(ask + instead).filter((word) => !["name", "other", "file", "line"].includes(word!)), kind).toEqual([]);
  }
  for (const text of [
    ...leadIns, leadInAtHome, ...clean, cleanAtHome,
    ...requests.leadIns, ...requests.clean, requests.askedBefore, ...requests.notSolved, ...Object.values(requests.reopened).flat(),
    ...Object.values(requests.reopenedByMarcus), ...requests.notMerged.map((message) => message.text), ...changes.leadIns,
  ]) {
    expect(known(text), text).toEqual(["ticket"]);
  }
  for (const [kind, { why, reasons }] of Object.entries(changes.requestedChanges)) {
    expect(known(why).filter((word) => !["name", "line"].includes(word!)), kind).toEqual([]);
    expect(reasons.flatMap(({ answer, caught = "" }) => known(answer + caught)).filter((word) => word !== "name"), kind).toEqual([]);
    // Only one of them can be false, and he always approves.
    expect(reasons.filter(({ text, answer, caught = "Approved" }) => text.length > 60 || !answer.includes("Approved") || !caught.includes("Approved")), kind).toEqual([]);
    expect(reasons.map(({ falseWith, caught }) => [falseWith, caught].filter(Boolean).length), kind).toEqual([kind === "note" ? 0 : 2, 0, 0]);
    expect(new Set(reasons.map(({ text }) => text)).size, kind).toBe(3);
  }
  expect(requests.replies.filter(({ text, opinion, answer }) => text.length > 45 || opinion !== 0 || !answer)).toHaveLength(1);
  expect(review.replies.filter(({ text, opinion, answer }) => text.length > 45 || opinion !== 0 || !answer)).toHaveLength(1);
});

it("offers exactly one \"I'm stuck\" in every question about the ticket (PPL-5)", () => {
  for (const { id, replies } of [...checkIns.checkIns, ...checkIns.brokenPromises]) {
    expect(replies.filter(({ stuck }) => stuck), id).toHaveLength(1);
  }
  for (const { id, rounds } of visits.topics) {
    expect(rounds[0].choices.filter(({ stuck }) => stuck), id).toHaveLength(1);
  }
});

it("takes \"my computer crashed\" as a good answer, whoever hears it (PC-6)", () => {
  const { crashReply, crashChoice, crashTopic, afterwards } = crash;
  expect(crashReply.text.length).toBeLessThanOrEqual(45);
  expect([crashReply, crashChoice, ...crashTopic.rounds.flatMap(({ choices }) => choices)].filter(({ opinion }) => opinion !== 0)).toEqual([]);
  expect(afterwards.filter(({ text }) => text.length > 170)).toEqual([]);
});

it("has something from everyone, and something useful for every mission (PPL-4)", () => {
  for (const person of PERSON_IDS) {
    expect(chatter.filter(({ from }) => from === person).length, person).toBeGreaterThanOrEqual(10);
  }
  for (const mission of MISSION_IDS) {
    expect(chatter.some((message) => message.mission === mission), mission).toBe(true);
  }
});

it("speaks about the player with the right pronouns and verbs (DAY-4)", () => {
  const about = chatter.map(({ text }) => text).filter((text) => text.includes("{they}"));
  expect(about.length).toBeGreaterThanOrEqual(3);
  const write = (pronouns: typeof SHE) => about.map((text) => writeAbout({ name: "Alex", pronouns }, text)).join("\n");
  expect(write(SHE)).toContain("Ask Alex, she is on that one today. She looks busy but she doesn't bite.");
  expect(write(HE)).toContain("I said his name is Alex and he is busy.");
  expect(write(THEY)).toContain("\"Alex is on it, and they have everything they need.\"");
});
