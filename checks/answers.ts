// Reads a mission's answers: correct fixes and wrong answers with the results they must have.
// They are here and not in src/, because the game never needs them.

import type { SourceFiles } from "../src/shared/computer.ts";
import { type AnswersFile, type ContentFiles, filesIn, readMission } from "../src/shared/formats/mission.ts";

export function readAnswers(files: ContentFiles, id: string): AnswersFile {
  return JSON.parse(files[`missions/${id}/answers.json`] ?? "") as AnswersFile;
}

/**
 * The bank's complete code with one answer applied: the starting code, then the previous mission's answer,
 * then what coworkers pushed during this mission, then the files that the answer changes.
 */
export function filesWithAnswer(files: ContentFiles, missionId: string, answerId: string): SourceFiles {
  const mission = readMission(files, missionId);
  const { startsFrom } = readAnswers(files, missionId);
  return Object.assign(
    {},
    startsFrom ? filesWithAnswer(files, startsFrom.mission, startsFrom.answer) : mission.startingFiles,
    ...mission.coworkerCommits.map((commit) => commit.files),
    filesIn(`missions/${missionId}/answers/${answerId}`, files),
  );
}
