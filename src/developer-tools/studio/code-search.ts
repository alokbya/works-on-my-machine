// What Studio does with the answer of "Find All References", "Go to Implementation" and "Go to Base or Interface".

import type { SourceFiles } from "../../shared/computer.ts";
import type { CodeSearch, FoundNames } from "../csharp/client.ts";
import type { Match } from "../paths.ts";
import { fingerprint } from "../state.ts";

/** The results below the code. They stay until the next search. */
export interface FoundList {
  readonly what: CodeSearch;
  readonly name: string;
  /** Without the places that only define the name, and with those that are too many to list. */
  readonly count: number;
  readonly places: readonly (Match & { readonly isDefinition: boolean })[];
  /** `fingerprint` of the code that was searched. */
  readonly code: string;
}

/** A place to go to, a list to show, or a text for a player who gets neither. */
export type SearchResult = { readonly goTo: Match } | { readonly list: FoundList } | { readonly say: string };

const MOST_PLACES = 200;

const NOTHING_FOUND: Readonly<Record<CodeSearch, (name: string) => string>> = {
  references: (name) => `No references to '${name}' found in the bank's code`,
  implementations: (name) => `No implementation of '${name}' found in the bank's code`,
  bases: (name) => `No base class or interface found for '${name}'`,
};

/** `here` is where the player asked. */
export function resultOf(
  what: CodeSearch, { name, places, elsewhere }: FoundNames | { readonly name: null; readonly places?: never; readonly elsewhere?: never },
  files: SourceFiles, here: { readonly file: string; readonly line: number },
): SearchResult {
  if (name === null) {
    return { say: "There is no C# name here" };
  }
  const found = places.slice(0, MOST_PLACES).map(({ file, line, column, endColumn, isDefinition }) => {
    const text = files[file]?.split("\n")[line - 1] ?? "";
    return {
      file, line, column, isDefinition,
      text: [text.slice(0, column - 1).trimStart(), text.slice(column - 1, endColumn - 1), text.slice(endColumn - 1)] as const,
    };
  });
  const [first, second] = found;
  if (!first) {
    return { say: what === "bases" && elsewhere ? `'${name}' is based on '${elsewhere}', which is not in the bank's code` : NOTHING_FOUND[what](name) };
  }
  if (what !== "references" && !second) {
    return first.file === here.file && first.line === here.line ? { say: `This is the only implementation of '${name}'` } : { goTo: first };
  }
  const count = what === "references" ? places.filter(({ isDefinition }) => !isDefinition).length : places.length;
  return { list: { what, name, count, places: found, code: fingerprint(files) } };
}

/** "3 references to ForCustomer" */
export function titleOf({ what, name, count }: FoundList): string {
  const [one, many, of] = ({
    references: ["reference", "references", "to"],
    implementations: ["implementation", "implementations", "of"],
    bases: ["base class or interface", "base classes and interfaces", "of"],
  } as const)[what];
  return `${count === 0 ? "No" : count} ${count === 1 ? one : many} ${of} ${name}`;
}
