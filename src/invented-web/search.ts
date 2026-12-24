// Lookabout's search. It knows only what a visitor can read on the pages. The header fields `usefulness`, `foundBy` and
// `leadsTo` are not in the index, so the results are as good or as misleading as the pages themselves.

import type { WebPage } from "../shared/formats/web-page.ts";
import { hostOf } from "./addresses.ts";
import { SITE_NAMES } from "./site-names.ts";
import { typingMistakes, type Word, wordsIn } from "./words.ts";

export interface SnippetPart {
  readonly text: string;
  readonly match: boolean;
}

export interface Result {
  readonly page: WebPage;
  readonly snippet: readonly SnippetPart[];
}

export interface Results {
  readonly results: readonly Result[];
  /** The query with small typing mistakes corrected, or null. */
  readonly didYouMean: string | null;
}

// How much a word counts, by where it stands.
const TITLE = 4;
const TAGS = 2;
const SITE = 1;
const TEXT = 1;
const COMMENTS = 0.5;

/** The share of the query's weight that a page must contain. Lower values bring in pages that share only a common word. */
const NEEDED_SHARE = 0.4;
/** The weight of a word that no page has. Lower than that of a rare word, so one unknown word does not empty the results. */
const UNKNOWN_WORD = 1.8;
const RESULTS_AT_MOST = 30;
const SNIPPET_WORDS = 30;

/** Markdown as a reader sees it, with one line for each paragraph, list item or line of code. */
export function plainText(markdown: string): string {
  return markdown
    .replace(/^```table\n(.*?)^```$/gms, (_, rows: string) => rows.replace(/ \| /g, ": "))
    .replace(/^```.*$/gm, "")
    .replace(/^#{1,6} (.*\w)$/gm, "$1.")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^ {0,3}(?:#{1,6}|[-*>]|\d+\.) +/gm, "")
    .replace(/\*\*|`|(?<![\w/])\*(?=\S)|(?<=\S)\*(?![\w/])/g, "")
    .replaceAll("\\|", "|")
    .replace(/\n{2,}/g, "\n")
    .trim();
}

interface IndexedPage {
  readonly page: WebPage;
  /** For each key, how often it occurs, weighted by where. */
  readonly counts: ReadonlyMap<string, number>;
  readonly length: number;
  /** Pairs of neighbouring words, to recognise a pasted error message. */
  readonly pairs: ReadonlySet<string>;
  /** The text as it is shown, cut at its spaces, with what each piece is compared by. */
  readonly text: readonly { readonly word: string; readonly keys: readonly string[] }[];
}

function indexPage(page: WebPage): IndexedPage {
  const counts = new Map<string, number>();
  const pairs = new Set<string>();
  let length = 0;
  const add = (text: string, weight: number) => {
    let previous: string | undefined;
    for (const { keys } of wordsIn(text)) {
      for (const key of keys) {
        counts.set(key, (counts.get(key) ?? 0) + weight);
      }
      pairs.add(`${previous} ${keys[0]}`);
      previous = keys[0];
      length += weight;
    }
  };
  const posts = [page, ...page.answers];
  const text = posts.map(({ body }) => plainText(body)).join("\n");
  add(page.title, TITLE);
  add((page.tags ?? []).join(" "), TAGS);
  add(SITE_NAMES[hostOf(page.address)] ?? "", SITE);
  add(text, TEXT);
  add(posts.flatMap(({ comments = [] }) => comments.map((comment) => comment.text)).join("\n"), COMMENTS);
  return { page, counts, length, pairs, text: text.split(/\s+/).map((word) => ({ word, keys: wordsIn(word).flatMap(({ keys }) => keys) })) };
}

export function createSearch(pages: readonly WebPage[]): (query: string) => Results {
  const index = pages.map(indexPage);
  const averageLength = index.reduce((sum, { length }) => sum + length, 0) / index.length;

  const pagesWith = new Map<string, number>();
  for (const { counts } of index) {
    for (const key of counts.keys()) {
      pagesWith.set(key, (pagesWith.get(key) ?? 0) + 1);
    }
  }
  /** Rare words say more than common ones. */
  const weightOf = (key: string) => {
    const found = pagesWith.get(key);
    return found ? Math.log(1 + (index.length - found + 0.5) / (found + 0.5)) : UNKNOWN_WORD;
  };

  /** Ordinary words that can replace a mistyped one, with the number of times that they occur. */
  const spellings = new Map<string, number>();
  for (const { page, text } of index) {
    for (const word of `${page.title} ${page.title} ${text.map(({ word }) => word).join(" ")}`.toLowerCase().match(/(?<![\w'’])[a-z]{4,}(?![\w'’])/g) ?? []) {
      spellings.set(word, (spellings.get(word) ?? 0) + 1);
    }
  }

  function correct(word: string): string | null {
    const typed = word.toLowerCase();
    if (!/^[a-z]{5,}$/.test(typed)) {
      return null;
    }
    const allowed = typed.length < 10 ? 1 : 2;
    let best: { spelling: string; mistakes: number; times: number } | null = null;
    for (const [spelling, times] of spellings) {
      const mistakes = typingMistakes(typed, spelling, allowed);
      if (mistakes <= allowed && times > 1 && spelling[0] === typed[0]
        && (!best || mistakes < best.mistakes || (mistakes === best.mistakes && times > best.times))) {
        best = { spelling, mistakes, times };
      }
    }
    return best?.spelling ?? null;
  }

  function didYouMean(query: string, words: readonly Word[]): string | null {
    let corrected = query;
    for (const { text, keys } of words) {
      const better = keys.some((key) => pagesWith.has(key)) ? null : correct(text);
      if (better) {
        corrected = corrected.replace(text, better);
      }
    }
    return corrected === query ? null : corrected;
  }

  function scoreOf({ page, counts, length, pairs }: IndexedPage, keys: readonly string[], neighbours: readonly string[]): number {
    let score = 0;
    let found = 0;
    let wanted = 0;
    for (const key of keys) {
      const weight = weightOf(key);
      wanted += weight;
      const count = counts.get(key);
      if (count) {
        found += weight;
        score += weight * (count * 2.4) / (count + 1.4 * (0.4 + 0.6 * length / averageLength));
      }
    }
    const share = found / wanted;
    if (share < NEEDED_SHARE) {
      return 0;
    }
    const together = neighbours.filter((pair) => pairs.has(pair)).length / Math.max(1, neighbours.length);
    // Popular pages come first, as everywhere. Popular is not the same as right.
    const votes = Math.max(0, page.votes ?? 0, ...page.answers.map((answer) => answer.votes));
    return score * share ** 2 * (1 + together) * (1 + 0.05 * Math.log(1 + votes));
  }

  return (query) => {
    const words = wordsIn(query);
    // A name that no page has, such as MyClosingDate, is searched by its parts. A number that no page has says nothing:
    // it comes from the player's own test or database.
    const keys = [...new Set(words.flatMap(({ keys: [whole = "", ...parts] }) =>
      pagesWith.has(whole) || parts.length === 0 ? [whole] : parts))].filter((key) => pagesWith.has(key) || !/^\d+$/.test(key));
    const neighbours = words.slice(1).map(({ keys: [key] }, before) => `${words[before]!.keys[0]} ${key}`);
    const results = index
      .map((entry) => ({ entry, score: scoreOf(entry, keys, neighbours) }))
      .filter(({ score }) => score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, RESULTS_AT_MOST)
      .map(({ entry }) => ({ page: entry.page, snippet: snippetOf(entry.text, keys, weightOf) }));
    return { results, didYouMean: didYouMean(query, words) };
  };
}

/** The part of the text that says most about the query, with the words that match. */
function snippetOf(text: IndexedPage["text"], keys: readonly string[], weightOf: (key: string) => number): SnippetPart[] {
  const wanted = new Set(keys);
  const words = text.map(({ word, keys: own }) => ({ word, matches: own.filter((key) => wanted.has(key)) }));
  let start = 0;
  let most = -1;
  for (let from = 0; from === 0 || from + SNIPPET_WORDS <= words.length; from++) {
    const inside = new Set(words.slice(from, from + SNIPPET_WORDS).flatMap(({ matches }) => matches));
    const weight = [...inside].reduce((sum, key) => sum + weightOf(key), 0);
    if (weight > most + 1e-9) {
      [start, most] = [from, weight];
    }
  }
  // Common words such as "the" match nearly everywhere, and marking them all would only make the snippet restless.
  const parts: SnippetPart[] = words.slice(start, start + SNIPPET_WORDS)
    .map(({ word, matches }) => ({ text: word, match: matches.some((key) => weightOf(key) > 0.7) }));
  return [
    ...(start > 0 ? [{ text: "…", match: false }] : []),
    ...parts,
    ...(start + SNIPPET_WORDS < words.length ? [{ text: "…", match: false }] : []),
  ];
}
