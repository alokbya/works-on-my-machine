// The exact shape of the header of a page in the invented web. docs/web-page-format.md explains each field.
// Only the content checks run this file. The game uses the types and trusts files that passed the checks.

import * as z from "zod";

const text = z.string().trim().min(1);
const date = z.iso.date();

/** An in-game address without "http". Names that end in .example can never belong to a real website. */
export const address = z.string().regex(
  /^[a-z0-9-]+(\.[a-z0-9-]+)*\.example(\/[a-z0-9._~-]+)*$/,
  "must look like heapunderflow.example/questions/20417, in small letters",
);

const comment = z.strictObject({ author: text, text });

/** Who wrote something, when, and which mission answer the reader ends up with after following it. */
const post = {
  author: text,
  date,
  comments: z.array(comment).optional(),
  leadsTo: z.array(z.strictObject({
    mission: text,
    answer: text,
    /** WEB-3: what the player must change before the copied code works. Left out: nothing to copy. */
    edit: text.optional(),
  })).optional(),
};

export const pageHeaderSchema = z.strictObject({
  format: z.literal(1),
  address,
  kind: z.enum(["question", "blog", "documentation", "other"]),
  title: text,
  ...post,
  /** WEB-1. Never shown to the player. */
  usefulness: z.enum(["helpful", "outdated", "wrong", "duplicate", "unrelated"]),
  /** WEB-5: searches that must find this page, such as an exact error message. */
  foundBy: z.array(text).min(1),
  tags: z.array(text).optional(),
  /** Only for questions. */
  votes: z.int().optional(),
  /** The address of the question that this one is closed for. */
  duplicateOf: address.optional(),
});

export const answerHeaderSchema = z.strictObject({
  ...post,
  votes: z.int(),
  accepted: z.literal(true).optional(),
});
