// Reads a mission's answers: correct fixes and wrong answers with the results they must have.
// They are here and not in src/, because the game never needs them.

import type { SourceFiles } from "../src/shared/computer.ts";
import { type AnswersFile, type ContentFiles, filesIn, readMission, startingFiles } from "../src/shared/formats/mission.ts";

export function readAnswers(files: ContentFiles, id: string): AnswersFile {
  return JSON.parse(files[`missions/${id}/answers.json`] ?? "") as AnswersFile;
}

/** Every file that has to do with a mission, as one of its answers leaves it: its problem, what coworkers pushed, and the answer. */
export function filesOfAnswer(files: ContentFiles, missionId: string, answerId: string): SourceFiles {
  const { problem, coworkerCommits } = readMission(files, missionId);
  return Object.assign({}, problem, ...coworkerCommits.map((commit) => commit.files), filesIn(`missions/${missionId}/answers/${answerId}`, files)) as SourceFiles;
}

/** The bank's complete code on a day with only this mission, with one of its answers. */
export function filesWithAnswer(files: ContentFiles, missionId: string, answerId: string): SourceFiles {
  return { ...startingFiles([readMission(files, missionId)]), ...filesOfAnswer(files, missionId, answerId) };
}

/** The name of the answer that a senior engineer would write. docs/solutions.md explains all of them. */
export const SOLUTION = "solution";

/** The bank's code with an answer, and with the tests that the reference solution brings along. */
export function filesWithTestsOfSolution(files: ContentFiles, missionId: string, answerId: string): SourceFiles {
  const tests = Object.entries(filesOfAnswer(files, missionId, SOLUTION)).filter(([path]) => path.startsWith("tests/"));
  return { ...filesWithAnswer(files, missionId, answerId), ...Object.fromEntries(tests) };
}

/** The files that some answer, the problem or a coworker's commit of a mission changes. */
export function filesTouchedBy(files: ContentFiles, missionId: string): Set<string> {
  const folder = filesIn(`missions/${missionId}`, files);
  return new Set(Object.keys(folder).flatMap((path) => /^(?:problem|answers\/[^/]+|commits\/[^/]+)\/(.+)$/.exec(path)?.[1] ?? []));
}
