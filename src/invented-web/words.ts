// Cuts text into words that can be compared, for the search engine.

/** Words, and the few symbols that a programmer may search for, such as ?? and =>. "c#" stays one word. */
const WORD = /[cC]#(?!\w)|[\p{L}\p{N}_]+(?:['’]s\b)?|\?\?|\?\.|=>|<{7}|>{7}/gu;

/** Brings forms of a word together: dates → dat, closing and closed → clos. Only used for comparing, never shown. */
function stem(word: string): string {
  if (word.length < 4 || /[\d#]/.test(word)) {
    return word;
  }
  let short = word
    .replace(/ies$/, "y")
    .replace(/(?<=[^aeiou]..?)(?:ing|ed)$/, "")
    .replace(/(?<=ss|sh|ch|x)es$/, "")
    .replace(/(?<![sui])s$/, "");
  if (short !== word) {
    short = short.replace(/([bdgmnprt])\1$/, "$1");
  }
  return short.length > 3 ? short.replace(/e$/, "") : short;
}

/** "GetValueOrDefault" → Get Value Or Default, "closed_on" → closed on. One part for an ordinary word. */
const partsOf = (word: string): string[] =>
  word.split(/_|(?<=[\p{Ll}\p{N}])(?=\p{Lu})|(?<=\p{Lu})(?=\p{Lu}\p{Ll})/u).filter(Boolean);

export interface Word {
  /** The word as it stands in the text. */
  readonly text: string;
  /** For comparing. A name such as GetValueOrDefault also counts as each of its parts. */
  readonly keys: readonly string[];
}

export function wordsIn(text: string): Word[] {
  return [...text.matchAll(WORD)].flatMap(([found]) => {
    const word = found.replace(/['’]s$/, "");
    const lower = word.toLowerCase();
    if (/^\d{1,2}$/.test(word)) {
      return []; // Line numbers and days of a month match everything.
    }
    const parts = partsOf(word).map((part) => stem(part.toLowerCase()));
    const whole = stem(lower === "csharp" ? "c#" : lower);
    return [{ text: word, keys: parts.length > 1 ? [whole, ...parts] : [whole] }];
  });
}

/**
 * How many typing mistakes separate two words: a wrong, missing or extra letter, or two letters in the wrong order.
 * Stops counting above `limit`.
 */
export function typingMistakes(a: string, b: string, limit: number): number {
  if (Math.abs(a.length - b.length) > limit) {
    return limit + 1;
  }
  let beforeLast: number[] = [];
  let last = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1];
      let cost = Math.min(last[j]! + 1, row[j - 1]! + 1, last[j - 1]! + (same ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        cost = Math.min(cost, beforeLast[j - 2]! + 1);
      }
      row.push(cost);
    }
    beforeLast = last;
    last = row;
  }
  return last[b.length]!;
}
