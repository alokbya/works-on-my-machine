// Reads a page of the invented web. The same code runs in the game and in the content checks.
// docs/web-page-format.md describes the files.

import { parse } from "yaml";
import type { z } from "zod";
import type { answerHeaderSchema, pageHeaderSchema } from "./web-page-schema.ts";

export type PageHeader = z.infer<typeof pageHeaderSchema>;
export type AnswerHeader = z.infer<typeof answerHeaderSchema>;

export interface WebAnswer extends AnswerHeader {
  /** Markdown. */
  readonly body: string;
}

export interface WebPage extends PageHeader {
  /** Markdown. */
  readonly body: string;
  readonly answers: readonly WebAnswer[];
}

/**
 * Splits a page file into its blocks. Each block starts with a header between two lines of dashes. The first block is
 * the page itself, and a block that starts with "--- answer" is an answer. Throws an Error if the lines do not add up.
 */
export function readWebPage(text: string): WebPage {
  const parts = text.replaceAll("\r\n", "\n").split(/^---(?: (\w+))? *$/m);
  // The parts are: text before the first line, then for each line the word after the dashes and the text below it.
  if (parts[0]?.trim() !== "" || parts.length < 5 || (parts.length - 1) % 4 !== 0) {
    throw new Error('every header needs a line "---" (or "--- answer") above it and a line "---" below it');
  }
  const blocks: { header: unknown; body: string }[] = [];
  for (let index = 1; index < parts.length; index += 4) {
    const [word, header = "", endWord, body = ""] = parts.slice(index, index + 4);
    if (word !== (index === 1 ? undefined : "answer") || endWord !== undefined) {
      throw new Error('the page starts with "---", and each answer starts with "--- answer"');
    }
    blocks.push({ header: parse(header), body: body.trim() });
  }
  const [page, ...answers] = blocks.map(({ header, body }) => ({ ...(header as object), body }));
  return { ...page, answers } as unknown as WebPage;
}

/** The in-game addresses that a Markdown text links to. Text inside code is left alone. */
export function linksIn(markdown: string): string[] {
  const withoutCode = markdown.replace(/^```.*?^```/gms, "").replace(/`[^`\n]*`/g, "");
  return [...withoutCode.matchAll(/!?\[[^\]]*\]\(([^)\s]*)[^)]*\)|<(https?:[^>]*)>/g)].map(([, link, bare]) => link ?? bare ?? "");
}
