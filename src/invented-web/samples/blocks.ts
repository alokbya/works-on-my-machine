// Gives the tests in this folder the code blocks of the pages, so that a changed page is a changed test.

import { pageAt, pages } from "../pages.ts";

const blocksOf = (address: string) => {
  const page = pageAt(address);
  if (!page) {
    throw new Error(`There is no page ${address}`);
  }
  const text = [page.body, ...page.answers.map(({ body }) => body)].join("\n");
  return [...text.matchAll(/^```(\w+)\n(.*?)^```$/gms)].map(([, language, code]) => ({ language: language!, code: code! })).filter(({ language }) => language !== "table");
};

const used = new Set<string>();

/** The code blocks of a page that are written in these languages, in order. Tables do not count. */
export function readBlocks(address: string, ...languages: readonly string[]): readonly string[] {
  const found = blocksOf(address).filter(({ language }) => languages.includes(language));
  languages.forEach((language) => used.add(`${address} ${language}`));
  return found.map(({ code }) => code);
}

/** Pages with code in one of these languages that no test in the same file has read. */
export const untested = (...languages: readonly string[]): readonly string[] =>
  pages.flatMap(({ address }) => [...new Set(blocksOf(address).map(({ language }) => language))]
    .filter((language) => languages.includes(language) && !used.has(`${address} ${language}`))
    .map((language) => `${address} ${language}`));

/** Everything that a reader finds on a page, comments included. */
export function allText(address: string): string {
  const page = pageAt(address)!;
  return [page.title, page.body, ...(page.comments ?? []).map(({ text }) => text), ...page.answers.flatMap(({ body, comments = [] }) => [body, ...comments.map(({ text }) => text)])].join("\n");
}
