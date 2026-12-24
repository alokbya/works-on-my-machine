// Colors for code samples. It only has to recognise what the pages contain, so a few rules per language are enough.

export type CodeColor = "comment" | "string" | "keyword" | "number" | "type";

export interface CodePart {
  readonly text: string;
  readonly color: CodeColor | null;
}

const words = (list: string) => `\\b(?:${list.split(" ").join("|")})\\b`;

const CSHARP = words("bool decimal else false foreach get if in int new null public return set string true using var while class static");
const SCRIPT = words("any const default else export extends false function if import interface let null number return string true undefined var");
const SQL = words("AND AS BETWEEN BY COALESCE COUNT FROM GROUP IN IS JOIN NOT NULL ON OR ORDER SELECT SUM WHERE");

const TEXT = String.raw`"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'`;
const NUMBER = String.raw`\b\d+(?:\.\d+)?m?\b`;
const TYPE = String.raw`\b[A-Z][a-zA-Z]+\b`;

function rules(comment: string, keyword: string, type: string): RegExp {
  return new RegExp(`(?<comment>${comment})|(?<string>${TEXT})|(?<keyword>${keyword})|(?<number>${NUMBER})|(?<type>${type})`, "g");
}

// In a page, "Name" between two tags is text, so only what stands where a type belongs is one.
const script = rules("//.*", SCRIPT, String.raw`(?<=[:|] |interface )[A-Z][a-zA-Z]+`);
const languages: Readonly<Record<string, RegExp>> = {
  csharp: rules("//.*", CSHARP, TYPE),
  sql: rules("--.*", SQL, "(?!)"),
  js: script,
  jsx: script,
  ts: script,
  tsx: script,
};

export function colorCode(code: string, language: string): CodePart[] {
  const rule = languages[language];
  if (!rule) {
    return [{ text: code, color: null }];
  }
  const parts: CodePart[] = [];
  let end = 0;
  for (const match of code.matchAll(rule)) {
    const color = Object.entries(match.groups!).find(([, text]) => text !== undefined)![0] as CodeColor;
    parts.push({ text: code.slice(end, match.index), color: null }, { text: match[0], color });
    end = match.index + match[0].length;
  }
  parts.push({ text: code.slice(end), color: null });
  return parts.filter(({ text }) => text);
}
