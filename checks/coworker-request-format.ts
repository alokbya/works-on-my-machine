// Finds mistakes in the files of the coworkers' pull requests (PC-14). Returns one readable line per mistake. The lines
// name no solution, because the owner plays the game, too.

import * as z from "zod";
import { diffLines } from "../src/developer-tools/git/diff-lines.ts";
import { type CoworkerRequest, isRight } from "../src/shared/coworker-requests.ts";
import { COWORKER_REQUESTS_FOLDER, lineWith, readCoworkerRequest } from "../src/shared/formats/coworker-request.ts";
import { coworkerRequestSchema } from "../src/shared/formats/coworker-request-schema.ts";
import { type ContentFiles, filesIn } from "../src/shared/formats/mission.ts";
import { textProblems } from "./content-text.ts";
import { foldersIn, parseJson } from "./mission-format.ts";

/** answers/proof.json: pages of the finished program, and texts that they show in this order. */
export const proofSchema = z.strictObject({
  pages: z.array(z.strictObject({ path: z.string().regex(/^\//), inOrder: z.array(z.string().min(1)).min(1) })).min(1),
});
export type Proof = z.infer<typeof proofSchema>;

export const coworkerRequestIds = (files: ContentFiles): string[] => foldersIn(COWORKER_REQUESTS_FOLDER, files);
export const readCoworkerRequests = (files: ContentFiles): Record<string, CoworkerRequest> =>
  Object.fromEntries(coworkerRequestIds(files).map((id) => [id, readCoworkerRequest(files, id)]));

export function coworkerRequestProblems(files: ContentFiles, id: string): string[] {
  const problems: string[] = [];
  const folder = `${COWORKER_REQUESTS_FOLDER}/${id}`;
  const report = (problem: string) => problems.push(`content/${folder}/${problem}`);
  const found: string[] = [];
  const file = parseJson(files, `${folder}/request.json`, coworkerRequestSchema, found);
  if (files[`${folder}/answers/proof.json`] !== undefined) {
    parseJson(files, `${folder}/answers/proof.json`, proofSchema, found);
  }
  problems.push(...found.map((problem) => `content/${problem}`));
  if (!file) {
    return problems;
  }

  const { mistake, fine } = file;
  if (id !== `${file.repository}-${file.number}`) {
    report(`request.json: the folder has to be called ${file.repository}-${file.number}`);
  }
  if ((mistake === undefined) === (fine === undefined)) {
    report("request.json: needs either mistake or fine, and not both");
  }
  if (mistake && (mistake.agrees === undefined) !== (file.author === "marcus")) {
    report("request.json: mistake.agrees: Marcus agrees with everybody except for himself");
  }

  const [before, change, correction] = ["before", "change", "correction"].map((name) => filesIn(`${folder}/${name}`, files)) as [ContentFiles, ContentFiles, ContentFiles];
  const texts = [
    file.title, file.text, ...Object.values(file.answers), fine ?? "",
    ...mistake ? [mistake.found, mistake.noticed, mistake.agrees ?? "", mistake.correction] : [],
    ...[before, change, correction].flatMap((version) => Object.values(version)),
  ];
  // Code has braces of its own, so only the names of brands count there.
  problems.push(...texts.flatMap((text) => textProblems(text).filter((problem) => !text.includes("\n    ") || !problem.includes("placeholder"))
    .map((problem) => `content/${folder}: "${text.slice(0, 60)}…" ${problem}`)));

  for (const [path, text] of Object.entries(change).filter(([name, now]) => before[name] === now)) {
    report(`change/${path}: is the same as before, ${text.length} letters`);
  }
  for (const path of Object.keys(before).filter((name) => !(name in change) && !(name in correction))) {
    report(`before/${path}: nobody ever sees it, because nothing changes it`);
  }
  if (Object.keys(change).length === 0) {
    report("change: is empty");
  }
  if ((mistake !== undefined) !== (Object.keys(correction).length > 0)) {
    report("correction: belongs to a pull request with a mistake, and only there");
  }
  if (Object.keys(filesIn(`${folder}/answers`, files)).every((path) => !path.startsWith("proof"))) {
    report("answers: needs proof.json or proof/, or nobody knows whether the texts are true");
  }

  if (mistake) {
    const after = { ...before, ...change };
    const pieces = [mistake.place, ...mistake.counts.flatMap(({ file: path, from, to }) => [{ file: path, line: from }, { file: path, line: to }])];
    for (const { file: path, line } of pieces.filter((piece) => lineWith(after[piece.file], piece.line) === 0)) {
      report(`request.json: mistake: ${path} needs exactly one line with "${line}"`);
    }
    const request = readCoworkerRequest(files, id);
    if (request.mistake!.counts.some(({ from, to }) => from > to)) {
      report("request.json: mistake.counts: from has to come before to");
    }
    const { file: path, line } = request.mistake!;
    if (!request.mistake!.counts[0]!.concerns.every((concern) => isRight(request, { file: path, line, concern }))) {
      report("request.json: mistake.place: the first entry of counts has to contain it");
    }
    if (!diffLines(before[path] ?? "", after[path] ?? "").flat().some(({ kind, now }) => kind === "added" && now === line)) {
      report("request.json: mistake.place: has to be a line that changes");
    }
  }

  const known = /^(request\.json|(before|change|correction)\/.+|answers\/(proof\.json|seed\.sql|(proof|program)\/.+))$/;
  for (const path of Object.keys(filesIn(folder, files)).filter((name) => !known.test(name))) {
    report(`${path}: does not belong here`);
  }
  return problems;
}
