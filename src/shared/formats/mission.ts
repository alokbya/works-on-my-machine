// Puts a mission together from its files. The same code runs in the game and in the content checks.
// docs/mission-format.md describes the files.

import type { z } from "zod";
import type { SourceFiles } from "../computer.ts";
import type { answersFileSchema, missionFileSchema } from "./mission-schema.ts";

export type MissionFile = z.infer<typeof missionFileSchema>;
export type PastedCommand = NonNullable<MissionFile["commands"]>[number];
export type AnswersFile = z.infer<typeof answersFileSchema>;
export type Answer = AnswersFile["answers"][number];

/** All files below content/, by their path from there, such as "missions/mission-1/mission.json". */
export type ContentFiles = Readonly<Record<string, string>>;

/** A mission as the game uses it. The answers are not part of it, and the website does not include them. */
export interface Mission extends Omit<MissionFile, "coworkerCommits" | "format"> {
  /** The bank's code without any problem. */
  readonly healthyFiles: SourceFiles;
  /** The files that hold this mission's problem at the start of the day. Empty if the mission only adds something. */
  readonly problem: SourceFiles;
  /** The SQL that creates the bank's database. */
  readonly seedSql: string;
  readonly coworkerCommits: readonly (MissionFile["coworkerCommits"][number] & { readonly files: SourceFiles })[];
  /** C# tests that the player never sees. */
  readonly hiddenTests: SourceFiles;
}

/** Player-visible tests live in this folder of the bank's code. */
export const TESTS_FOLDER = "tests/";

/** The files in one folder, by their path from that folder. */
export function filesIn(folder: string, files: ContentFiles): SourceFiles {
  return Object.fromEntries(
    Object.entries(files)
      .filter(([path]) => path.startsWith(`${folder}/`))
      .map(([path, text]) => [path.slice(folder.length + 1), text]),
  );
}

/** Reads content that has passed `npm run check -- content`. */
export function readMission(files: ContentFiles, id: string): Mission {
  const folder = `missions/${id}`;
  const { format: _format, coworkerCommits, ...mission } = JSON.parse(files[`${folder}/mission.json`] ?? "") as MissionFile;
  const codebase = `codebases/${mission.codebase}`;
  return {
    ...mission,
    healthyFiles: filesIn(`${codebase}/code`, files),
    problem: filesIn(`${folder}/problem`, files),
    seedSql: files[`${codebase}/seed.sql`] ?? "",
    coworkerCommits: coworkerCommits.map((commit) => ({
      ...commit,
      files: filesIn(`${folder}/commits/${commit.folder}`, files),
    })),
    hiddenTests: filesIn(`${folder}/hidden-tests`, files),
  };
}

/** The bank's code at the start of a day with these missions. Missions of one day never share a file. */
export function startingFiles(missions: readonly Mission[]): SourceFiles {
  return Object.assign({}, missions[0]?.healthyFiles, ...missions.map(({ problem }) => problem)) as SourceFiles;
}

/**
 * The code to build for the hidden check: the player's code, with the hidden tests in place of the visible ones.
 * Run it against a new database from `seedSql`, so that editing data in Rowkeeper cannot solve a ticket.
 */
export function withHiddenTests(playerFiles: SourceFiles, { hiddenTests }: Mission): SourceFiles {
  const code = Object.entries(playerFiles).filter(([path]) => !path.startsWith(TESTS_FOLDER));
  const tests = Object.entries(hiddenTests).map(([name, text]) => [TESTS_FOLDER + name, text]);
  return Object.fromEntries([...code, ...tests]);
}
