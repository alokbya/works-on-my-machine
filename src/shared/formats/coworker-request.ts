// Puts a coworker's pull request together from its files. The same code runs in the game and in the content checks.
// docs/coworker-request-format.md describes the files.

import type { z } from "zod";
import type { CoworkerRequest } from "../coworker-requests.ts";
import type { coworkerRequestSchema } from "./coworker-request-schema.ts";
import { type ContentFiles, filesIn } from "./mission.ts";

export type CoworkerRequestFile = z.infer<typeof coworkerRequestSchema>;

export const COWORKER_REQUESTS_FOLDER = "coworker-requests";

/** The number of the only line that contains this piece of code, or 0. A number in the file itself would soon be wrong. */
export function lineWith(text: string | undefined, piece: string): number {
  const found = (text ?? "").split("\n").flatMap((line, index) => line.includes(piece) ? [index + 1] : []);
  return found.length === 1 ? found[0]! : 0;
}

/** Reads content that has passed `npm run check -- content`. */
export function readCoworkerRequest(files: ContentFiles, id: string): CoworkerRequest {
  const folder = `${COWORKER_REQUESTS_FOLDER}/${id}`;
  const { format: _format, mistake, ...request } = JSON.parse(files[`${folder}/request.json`] ?? "") as CoworkerRequestFile;
  const before = filesIn(`${folder}/before`, files);
  const after = { ...before, ...filesIn(`${folder}/change`, files) };
  const { place, counts, ...words } = mistake ?? {};
  return {
    ...request, id, before, after,
    ...place && counts && {
      mistake: {
        ...words as Omit<NonNullable<typeof mistake>, "place" | "counts">,
        counts: counts.map(({ concerns, file, from, to }) => ({ concerns, file, from: lineWith(after[file], from), to: lineWith(after[file], to) })),
        file: place.file,
        line: lineWith(after[place.file], place.line),
        corrected: { ...after, ...filesIn(`${folder}/correction`, files) },
      },
    },
  };
}
