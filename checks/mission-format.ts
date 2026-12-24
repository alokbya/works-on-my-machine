// Finds mistakes in the files of the missions. Returns one readable line per mistake.

import type * as z from "zod";
import { type AnswersFile, type ContentFiles, filesIn, type MissionFile } from "../src/shared/formats/mission.ts";
import { answersFileSchema, missionFileSchema } from "../src/shared/formats/mission-schema.ts";
import { ANSWER_IDS, isMissionId } from "../src/shared/missions.ts";
import { textProblems } from "./content-text.ts";

function parseJson<Schema extends z.ZodType>(files: ContentFiles, path: string, schema: Schema, problems: string[]) {
  const text = files[path];
  if (text === undefined) {
    problems.push(`${path}: is missing`);
    return undefined;
  }
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch (error) {
    problems.push(`${path}: is not valid JSON: ${(error as Error).message}`);
    return undefined;
  }
  const result = schema.safeParse(json);
  if (!result.success) {
    problems.push(...result.error.issues.map(({ path: field, message }) => `${path}: ${field.join(".") || "file"}: ${message}`));
    return undefined;
  }
  return result.data as z.infer<Schema>;
}

/** Folder names directly below a folder. */
function foldersIn(folder: string, files: ContentFiles): string[] {
  return [...new Set(Object.keys(filesIn(folder, files)).filter((path) => path.includes("/")).map((path) => path.split("/")[0]!))];
}

export function missionIds(files: ContentFiles): string[] {
  return foldersIn("missions", files);
}

function checkMissionFile(files: ContentFiles, folder: string, mission: MissionFile): string[] {
  const problems: string[] = [];
  const path = `${folder}/mission.json`;
  const codebase = `codebases/${mission.codebase}`;
  const code = filesIn(`${codebase}/code`, files);
  if (Object.keys(code).length === 0) {
    problems.push(`${path}: codebase: there are no files in content/${codebase}/code`);
  }
  if (files[`${codebase}/seed.sql`] === undefined) {
    problems.push(`${path}: codebase: content/${codebase}/seed.sql is missing`);
  }

  const texts = [
    mission.title, mission.ticket.subject, mission.ticket.body, ...mission.hints, ...mission.clues,
    ...mission.messages.flatMap(({ text, replies }) => [text, ...replies.map((reply) => reply.text)]),
    ...mission.coworkerCommits.map(({ message }) => message),
  ];
  problems.push(...texts.flatMap((text) => textProblems(text).map((problem) => `${path}: "${text}" ${problem}`)));

  for (const seen of mission.problemSeenWhen) {
    if (seen.event === "code/file-opened" && !(seen.path in code)) {
      problems.push(`${path}: problemSeenWhen: the bank's code has no file ${seen.path}`);
    }
  }
  for (const { folder: name } of mission.coworkerCommits) {
    if (Object.keys(filesIn(`${folder}/commits/${name}`, files)).length === 0) {
      problems.push(`${path}: coworkerCommits: there are no files in commits/${name}`);
    }
  }
  const hidden = Object.keys(filesIn(`${folder}/hidden-tests`, files));
  if (hidden.length === 0 && mission.pageChecks.length === 0) {
    problems.push(`${folder}: needs hidden-tests/ or pageChecks, or nothing can tell when the mission is solved`);
  }
  return problems;
}

/**
 * A coworker's commit replaces whole files. The player's own work in those files must not disappear:
 * - Pushed as soon as the mission starts, the commit is always older than the player's push. Git then refuses the push
 *   until the player pulls, and shows a conflict.
 * - A file that an earlier mission changed already holds the player's fix.
 */
function checkCoworkerCommits(files: ContentFiles, folder: string, mission: MissionFile, startsFrom: AnswersFile["startsFrom"]): string[] {
  const problems: string[] = [];
  const existing = filesIn(`codebases/${mission.codebase}/code`, files);
  const changedEarlier = new Set<string>();
  const seen = new Set<string>();
  for (let earlier = startsFrom?.mission; earlier && !seen.has(earlier);) {
    seen.add(earlier);
    for (const path of Object.keys(filesIn(`missions/${earlier}/answers`, files))) {
      changedEarlier.add(path.slice(path.indexOf("/") + 1));
    }
    earlier = parseJson(files, `missions/${earlier}/answers.json`, answersFileSchema, [])?.startsFrom?.mission;
  }
  for (const { folder: name, when } of mission.coworkerCommits) {
    for (const path of Object.keys(filesIn(`${folder}/commits/${name}`, files))) {
      if (changedEarlier.has(path)) {
        problems.push(`${folder}/commits/${name}/${path}: would undo the player's work from an earlier mission`);
      } else if (path in existing && (when.after !== "mission/started" || when.minutes !== 0)) {
        problems.push(`${folder}/commits/${name}/${path}: changes an existing file, so it must be pushed 0 minutes after mission/started`);
      }
    }
  }
  return problems;
}

function checkAnswers(files: ContentFiles, id: string, { startsFrom, answers }: AnswersFile): string[] {
  const folder = `missions/${id}`;
  const path = `${folder}/answers.json`;
  const problems: string[] = [];

  if (startsFrom) {
    // Mistakes in the other mission's file are reported when that mission is checked.
    const previous = parseJson(files, `missions/${startsFrom.mission}/answers.json`, answersFileSchema, []);
    const answer = previous?.answers.find((other) => other.id === startsFrom.answer);
    if (answer?.kind !== "correct" || startsFrom.mission === id) {
      problems.push(`${path}: startsFrom: "${startsFrom.answer}" is not a correct answer of another mission "${startsFrom.mission}"`);
    }
  }

  const count = (kind: string) => answers.filter((answer) => answer.kind === kind).length;
  if (count("start") !== 1) {
    problems.push(`${path}: needs exactly one answer of kind "start"`);
  }
  if (count("correct") === 0) {
    problems.push(`${path}: needs at least one answer of kind "correct"`);
  }

  const ids = answers.map((answer) => answer.id);
  for (const missing of isMissionId(id) ? ANSWER_IDS[id].filter((name) => !ids.includes(name)) : []) {
    problems.push(`${path}: needs an answer "${missing}", because ANSWER_IDS in src/shared/missions.ts promises it`);
  }
  for (const duplicate of new Set(ids.filter((name, index) => ids.indexOf(name) !== index))) {
    problems.push(`${path}: two answers have the id "${duplicate}"`);
  }
  for (const name of foldersIn(`${folder}/answers`, files).filter((name) => !ids.includes(name))) {
    problems.push(`${path}: does not list the folder answers/${name}`);
  }

  for (const { id: name, kind, build, hiddenTests } of answers) {
    const ran = build.outcome === "passed" || build.outcome === "tests failed";
    const solves = build.outcome === "passed" && hiddenTests?.outcome === "passed";
    const shown = [...build.shows ?? [], ...hiddenTests?.shows ?? []];
    const changed = Object.keys(filesIn(`${folder}/answers/${name}`, files));
    const report = (problem: string) => problems.push(`${path}: ${name}: ${problem}`);
    if (ran !== (hiddenTests !== undefined)) {
      report(ran ? "needs hiddenTests, because the code runs" : "cannot have hiddenTests, because the code does not run");
    }
    if (kind === "correct" && !solves) {
      report("is a correct answer, so the build and the hidden tests must both pass");
    }
    if (kind !== "correct" && solves) {
      report(`passes everything, so it cannot be of kind "${kind}"`);
    }
    if (kind === "wrong" && shown.length === 0) {
      report('is a wrong answer, so "shows" must say how it fails');
    }
    if (kind === "start" ? changed.length > 0 : changed.length === 0) {
      report(kind === "start" ? "is the code as the player finds it, so it cannot have files" : `there are no files in answers/${name}`);
    }
  }
  return problems;
}

/** Every mistake in one mission's files. */
export function missionProblems(files: ContentFiles, id: string): string[] {
  const problems: string[] = [];
  const folder = `missions/${id}`;
  const mission = parseJson(files, `${folder}/mission.json`, missionFileSchema, problems);
  const answers = parseJson(files, `${folder}/answers.json`, answersFileSchema, problems);
  if (mission) {
    problems.push(...checkMissionFile(files, folder, mission));
    problems.push(...checkCoworkerCommits(files, folder, mission, answers?.startsFrom ?? null));
  }
  if (answers) {
    problems.push(...checkAnswers(files, id, answers));
  }
  const known = /^(mission\.json|answers\.json|hidden-tests\/[^/]+\.cs|commits\/[^/]+\/.+|answers\/[^/]+\/.+)$/;
  for (const path of Object.keys(filesIn(folder, files)).filter((name) => !known.test(name))) {
    problems.push(`${folder}/${path}: does not belong in a mission folder`);
  }
  return problems.map((problem) => `content/${problem}`);
}
