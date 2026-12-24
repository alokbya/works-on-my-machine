// Writes what the player's React code threw, with the player's own files and lines (PC-2).

import type { PageModule, Thrown } from "./frame/messages.ts";

/** A place in the JavaScript, and the same place in the player's file. All numbers start at 0. */
interface Mapping {
  readonly column: number;
  readonly sourceLine: number;
  readonly sourceColumn: number;
}

const DIGITS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

/** Reads one entry of a source map: numbers in base 32, lowest digits first, with the sign in the lowest bit. */
function readNumbers(text: string): number[] {
  const numbers: number[] = [];
  let value = 0;
  let shift = 0;
  for (const character of text) {
    const digit = DIGITS.indexOf(character);
    value += (digit & 31) << shift;
    shift += 5;
    if ((digit & 32) === 0) {
      numbers.push(value & 1 ? -(value >> 1) : value >> 1);
      value = 0;
      shift = 0;
    }
  }
  return numbers;
}

/** The places of each line of the JavaScript, in order. Every number in the map counts from the one before it. */
function readSourceMap(json: string): Mapping[][] {
  const { mappings } = JSON.parse(json) as { mappings: string };
  let sourceLine = 0;
  let sourceColumn = 0;
  return mappings.split(";").map((line) => {
    let column = 0;
    return line.split(",").filter(Boolean).map((entry) => {
      const [columns = 0, , lines = 0, sourceColumns = 0] = readNumbers(entry);
      column += columns;
      sourceLine += lines;
      sourceColumn += sourceColumns;
      return { column, sourceLine, sourceColumn };
    });
  });
}

/** "CustomerList.tsx:12:5" for a place in the JavaScript, where lines and columns start at 1. */
function playersPlace(name: string, module: PageModule, line: number, column: number): string {
  // The frame puts one line above the code.
  const place = readSourceMap(module.sourceMap)[line - 2]?.findLast((mapping) => mapping.column <= column - 1);
  return place ? `${name}:${place.sourceLine + 1}:${place.sourceColumn + 1}` : name;
}

// The website contains React's small build, which replaces its error messages with numbers. These are the messages that
// a mistake in a page of the bank can cause, in React's own words. %s stands for a detail.
const REACT_MESSAGES: Readonly<Record<string, string>> = {
  31: "Objects are not valid as a React child (found: %s). If you meant to render a collection of children, use an array instead.",
  130: "Element type is invalid: expected a string (for built-in components) or a class/function (for composite components) but got: %s.%s",
  185: "Maximum update depth exceeded. This can happen when a component repeatedly calls setState inside componentWillUpdate or componentDidUpdate. React limits the number of nested updates to prevent infinite loops.",
  301: "Too many re-renders. React limits the number of renders to prevent an infinite loop.",
};

function inFull(message: string): string {
  const [found, code = "", query = ""] = /Minified React error #(\d+); visit \S+?(\?\S+)? for the full message/.exec(message) ?? [];
  const full = REACT_MESSAGES[code];
  if (!found || !full) {
    return message;
  }
  const details = new URLSearchParams(query).getAll("args[]");
  return `Error: ${full.replaceAll("%s", () => details.shift() ?? "")}`;
}

/** The lines of a stack that belong to the player's files, such as "at lastContacted (CustomerList.tsx:12:31)". */
function playersLines(stack: string, modules: Readonly<Record<string, PageModule>>): string[] {
  const lines = stack.split("\n").flatMap((line) => {
    // "at name (file:1:2)" or "at file:1:2" in Chrome and Edge, "name@file:1:2" in Firefox and Safari.
    const [, called, calledFirst, name = "", row, column] = /^\s*(?:at (?:(.+) \()?|(.*)@)(.+?):(\d+):(\d+)\)?$/.exec(line) ?? [];
    const module = Object.hasOwn(modules, name) ? modules[name] : undefined;
    if (!module) {
      return [];
    }
    const place = playersPlace(name, module, Number(row), Number(column));
    const functionName = called ?? calledFirst;
    return functionName && functionName !== "eval" ? `   at ${functionName} (${place})` : `   at ${place}`;
  });
  return [...new Set(lines)];
}

/**
 * The message, and then one line for each of the player's functions that were running:
 *
 *     TypeError: Cannot read properties of null (reading 'substring')
 *        at lastContacted (CustomerList.tsx:12:31)
 */
export function describeThrown({ message, stack, componentStack }: Thrown, modules: Readonly<Record<string, PageModule>>): string {
  const lines = playersLines(stack, modules);
  return [inFull(message), ...(lines.length > 0 ? lines : playersLines(componentStack, modules))].join("\n");
}
