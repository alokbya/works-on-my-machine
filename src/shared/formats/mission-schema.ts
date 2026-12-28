// The exact shape of mission.json and answers.json. docs/mission-format.md explains each field.
// Only the content checks run this file. The game uses the types and trusts files that passed the checks.

import * as z from "zod";
import { BUILD_OUTCOMES } from "../computer.ts";
import { DIFFICULTIES, HINTS_PER_MISSION } from "../missions.ts";
import { PERSON_IDS } from "../people.ts";

const text = z.string().trim().min(1);
const person = z.enum(PERSON_IDS);

/** Some story minutes after something happens for the first time in this mission. */
const when = z.strictObject({
  after: z.enum(["mission/started", "mission/problem-seen", "code/committed", "code/pushed"]),
  minutes: z.int().min(0).max(240),
});

const reply = z.strictObject({
  text,
  /** How the reply changes the team's opinion. */
  opinion: z.int().min(-10).max(10),
  /** PPL-5: Marcus sends a clue. */
  stuck: z.literal(true).optional(),
});

const message = z.strictObject({
  from: person,
  when,
  text,
  /** PPL-4: the message really helps. */
  clue: z.boolean(),
  /** PPL-1: three replies, or none if the message needs no answer. */
  replies: z.union([z.tuple([]), z.tuple([reply, reply, reply])]),
});

/** A command that Marcus ran for his own work. It works as it is, but the player needs something else. */
const pastedCommand = z.strictObject({
  command: text.regex(/^[^\n]+$/, "must be one line"),
  /** What has to change, as Marcus says it. */
  change: text,
  /** Which part of the command that is, when the player asks again. */
  explained: text,
});

const coworkerCommit = z.strictObject({
  /** The folder in commits/ that holds the changed files. */
  folder: text,
  author: person,
  message: text,
  when,
});

const pageCheck = z.strictObject({
  /** A page of the bank's app, such as "/customers/2". */
  path: z.string().regex(/^\//, "must start with /"),
  shows: z.array(text).min(1),
  hides: z.array(text).optional(),
});

export const missionFileSchema = z.strictObject({
  format: z.literal(1),
  title: text,
  /** A folder in content/codebases/. All real missions share one. */
  codebase: text,
  /** 1 is easy, 3 is hard. The player never sees it. Every day has one mission of each. */
  difficulty: z.literal(DIFFICULTIES),
  ticket: z.strictObject({ number: text, from: person, subject: text, body: text }),
  /** A test in the bank's code that is the last commit of the evening before, and makes Build Mule red. Only for easy missions, because they come first. */
  failingTest: z.strictObject({ author: person, message: text, file: text }).optional(),
  /** BRK-3: any one of these means that the player has seen the problem. */
  problemSeenWhen: z.array(z.discriminatedUnion("event", [
    z.strictObject({ event: z.literal("site/page-opened"), path: text }),
    z.strictObject({ event: z.literal("code/file-opened"), path: text }),
  ])).min(1),
  /** BRK-2: from vague to specific. */
  hints: z.array(text).length(HINTS_PER_MISSION),
  /** Marcus's clues for "I'm stuck", in order. */
  clues: z.array(text).min(1),
  /** PPL-6: what Marcus pastes from his own terminal for "Is there a command for that?", in order. */
  commands: z.array(pastedCommand).optional(),
  messages: z.array(message),
  coworkerCommits: z.array(coworkerCommit),
  /** Pages that must look right before the mission counts as solved. Hidden tests go in the hidden-tests/ folder. */
  pageChecks: z.array(pageCheck),
  /** The ticket asks for a test, and only closes when the player's own tests notice a limit that is one step too high or too low. */
  limitTest: z.strictObject({
    /** The first number that belongs to the other side, such as 65 for "from 65 on". */
    limit: z.number(),
    step: z.number().positive(),
    /** What the ticket says when everything is right and only this test is missing. */
    refused: text,
  }).optional(),
});

const expectedResult = z.strictObject({
  outcome: z.enum(BUILD_OUTCOMES),
  /** Text that the result must contain. */
  shows: z.array(text).optional(),
});

export const answersFileSchema = z.strictObject({
  format: z.literal(1),
  answers: z.array(z.strictObject({
    /** Also the name of the folder in answers/ that holds the changed files. */
    id: z.string().regex(/^[a-z0-9-]+$/, "must use small letters, digits and hyphens"),
    label: text,
    /** start: the code as the player finds it. step: right so far, but not finished. untested: right, without the test that `limitTest` wants. */
    kind: z.enum(["start", "step", "correct", "untested", "wrong"]),
    /** What the player sees after building. */
    build: expectedResult,
    /** What the hidden tests say. Left out when the code does not compile or was stopped. */
    hiddenTests: expectedResult.optional(),
  })).min(1),
});
