// Finds the tests in a C# file from its text alone, while the player types and without the compiler. The menu of a
// right-click has to know at once whether the cursor is in a test.

import type { SourceFiles } from "../../shared/computer.ts";

export interface CodeTest {
  readonly name: string;
  /** Where the name of the method is. Both start at 1. */
  readonly line: number;
  readonly column: number;
  /** From the line with [Test] to the end of the method. */
  readonly from: number;
  readonly to: number;
}

export interface TestClass {
  readonly name: string;
  readonly from: number;
  readonly to: number;
  readonly tests: readonly CodeTest[];
}

/** Comments, texts and characters. What is in them is no code, even if it looks like it. */
const NO_CODE = /\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$)|(?:\$@|@\$|@)"(?:[^"]|"")*(?:"|$)|\$?"(?:\\.|[^"\\\n])*(?:"|$|(?=\n))|'(?:\\.|[^'\\\n])+'/g;

/** The code with spaces in place of comments and texts, so that every line and column stays the same. */
const onlyCode = (text: string): string => text.replace(NO_CODE, (found) => found.replace(/[^\n]/g, " "));

/** The end of what the bracket at `start` opens. A bracket that nobody closed yet goes on to the end of the file. */
function endOf(code: string, start: number): number {
  let depth = 0;
  for (let at = start; at < code.length; at++) {
    depth += code[at] === "{" ? 1 : code[at] === "}" ? -1 : 0;
    if (depth === 0) {
      return at;
    }
  }
  return code.length;
}

const CLASS = /\bclass\s+(\w+)[^{;]*\{/g;
/** [Test], also next to other attributes, and then the name in front of the first bracket. */
const TEST = /\[(?:[^\]]*,)?\s*Test(?:Attribute)?\s*(?:\(\s*\))?\s*(?:,[^\]]*)?\](?:\s*\[[^\]]*\])*[^;{}()=]*?\b(\w+)\s*\([^)]*\)\s*(\{|=>)/g;

export function testsIn(text: string): readonly TestClass[] {
  const code = onlyCode(text);
  if (!code.includes("Test")) {
    return [];
  }
  const lineAt = (at: number) => code.slice(0, at).split("\n").length;
  const classes = [...code.matchAll(CLASS)].map((found) => {
    const start = found.index + found[0].length - 1;
    return { name: found[1]!, start: found.index, end: endOf(code, start), tests: [] as CodeTest[] };
  });
  for (const found of code.matchAll(TEST)) {
    const [all, name, body] = found;
    const open = found.index + all.length - body!.length;
    const at = found.index + all.lastIndexOf(name!, all.lastIndexOf("("));
    const end = body === "{" ? endOf(code, open) : Math.max(open, code.indexOf(";", open));
    // A class inside another class begins later, so the last one around the test is its own.
    classes.findLast((around) => around.start < at && at < around.end)?.tests.push({
      name: name!, line: lineAt(at), column: at - code.lastIndexOf("\n", at), from: lineAt(found.index), to: lineAt(end),
    });
  }
  return classes.filter(({ tests }) => tests.length > 0)
    .map(({ name, start, end, tests }) => ({ name, from: lineAt(start), to: lineAt(end), tests }));
}

/** The names of the test and of the class with tests around a line. Both are null outside of them. */
export function testsAt(classes: readonly TestClass[], line: number): { readonly test: string | null; readonly testClass: string | null } {
  const around = classes.findLast(({ from, to }) => from <= line && line <= to);
  const test = around?.tests.find(({ from, to }) => from <= line && line <= to);
  return { test: test ? `${around!.name}.${test.name}` : null, testClass: around?.name ?? null };
}

/** Where a test such as "DayTests.Adds" is. Null if somebody renamed or removed it. */
export function placeOfTest(files: SourceFiles, wanted: string): { readonly file: string; readonly line: number; readonly column: number } | null {
  const [className, name] = wanted.split(".");
  for (const [file, text] of Object.entries(files)) {
    const test = file.endsWith(".cs") && text.includes(name!)
      ? testsIn(text).filter((found) => found.name === className).flatMap(({ tests }) => tests).find((found) => found.name === name)
      : undefined;
    if (test) {
      return { file, line: test.line, column: test.column };
    }
  }
  return null;
}
