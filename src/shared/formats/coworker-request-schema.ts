// The exact shape of request.json. docs/coworker-request-format.md explains each field. Only the content checks run this file.

import * as z from "zod";
import { CONCERN_IDS } from "../coworker-requests.ts";
import { DEVELOPERS } from "../people.ts";

const text = z.string().trim().min(1);
/** What somebody writes in a comment. More than this, and nobody reads it. */
const comment = text.max(420);
const concern = z.enum(CONCERN_IDS);

/** A place in the first version. `line`: a piece of code that only this line contains. */
const place = z.strictObject({ file: text, line: text });

const mistake = z.strictObject({
  /** All that is right: any of these concerns, from the line with one piece of code to the line with the other. */
  counts: z.array(z.strictObject({ concerns: z.array(concern).min(1), file: text, from: text, to: text })).min(1),
  place,
  found: comment,
  noticed: comment,
  agrees: comment.optional(),
  correction: text.max(72),
});

export const coworkerRequestSchema = z.strictObject({
  format: z.literal(1),
  repository: z.string().regex(/^[a-z]+(-[a-z]+)*$/, "must look like nightly-job"),
  /** Larger than any number that the player's own pull requests reach in a day, so that Rash can tell them apart. */
  number: z.int().min(50).max(999),
  author: z.enum(DEVELOPERS),
  branch: z.string().regex(/^[\w/-]+$/, "must be the name of a branch"),
  title: text.max(72),
  text: text.max(600),
  answers: z.strictObject(Object.fromEntries(CONCERN_IDS.map((id) => [id, comment])) as Record<(typeof CONCERN_IDS)[number], typeof comment>),
  mistake: mistake.optional(),
  fine: comment.optional(),
});
