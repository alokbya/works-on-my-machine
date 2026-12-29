// The Tab key in Rash: the rest of a command, a file or a Git word, as in Bash. It offers only names that exist.

import { findPackage, PACKAGES } from "../packages.ts";
import { HITCH_COMMANDS } from "./hitch-command.ts";
import { SWITCHES } from "./mule-command.ts";
import { PACK_COMMANDS } from "./pack-command.ts";

export interface Completion {
  readonly line: string;
  readonly cursor: number;
  /** What the word can still become, if there is more than one possibility. */
  readonly choices: readonly string[];
}

export interface Choice {
  readonly name: string;
  readonly folder?: boolean;
}

export interface Names {
  commands(): Promise<readonly Choice[]>;
  /** What is in a folder, written as the player writes it: "", "src/", "../" or "~/". */
  filesIn(folder: string): Promise<readonly Choice[]>;
  /** The same, but only what a Git command has something to do with. */
  changedIn(folder: string, command: string): readonly Choice[];
  gitCommands(): readonly string[];
  /** The branch that the player is on, and all that Git knows, such as "master" and "origin/master" (PC-11). None on an older day. */
  branch(): string;
  branches(): readonly string[];
  /** The numbers of the pull requests (PC-11). */
  requests(): readonly string[];
  /** The numbers of the player's tickets that are not closed. */
  tickets(): readonly string[];
}

/** Words that stand in front of a command, such as "then" or "NAME=value". */
const BEFORE_A_COMMAND = /^(?:\w+=.*|if|then|else|elif|do|while|until|time|!|\{)$/s;
const NEEDS_BACKSLASH = /[\s\\'"`$&|;<>()*?[\]{}!#]/g;
const NEEDS_BACKSLASH_IN_QUOTES = /[\\"`$]/g;

/** The word that ends with the line, and the words of the same command in front of it. */
function lastWord(line: string) {
  let before: string[] = [];
  let text = "";
  let start = line.length;
  let quote = "";
  let inWord = false;
  let afterArrow = false;
  for (let index = 0; index < line.length; index++) {
    const letter = line[index]!;
    if (!quote && /[\s|&;()<>]/.test(letter)) {
      if (inWord && !afterArrow) {
        before.push(text);
      }
      afterArrow = /[<>]/.test(letter) || afterArrow && !inWord && /\s/.test(letter);
      before = /[|&;()\n]/.test(letter) ? [] : before;
      [inWord, text] = [false, ""];
      continue;
    }
    if (!inWord) {
      [inWord, start] = [true, index];
    }
    if (letter === quote) {
      quote = "";
    } else if (!quote && (letter === '"' || letter === "'")) {
      quote = letter;
    } else if (letter === "\\" && (!quote || quote === '"' && /[\\"`$]/.test(line[index + 1] ?? ""))) {
      text += line[++index] ?? "";
    } else {
      text += letter;
    }
  }
  while (before[0] !== undefined && BEFORE_A_COMMAND.test(before[0])) {
    before.shift();
  }
  return { before, text, start: inWord ? start : line.length, quote, afterArrow };
}

const words = (...names: readonly string[]): Choice[] => names.map((name) => ({ name }));

/** Everything that can stand here. The word itself is not compared yet. */
async function choicesFor({ before: [command, ...args], text, afterArrow }: ReturnType<typeof lastWord>, folder: string, names: Names): Promise<readonly Choice[]> {
  if (afterArrow) {
    return names.filesIn(folder);
  }
  if (command === undefined) {
    return folder ? names.filesIn(folder) : names.commands();
  }
  if (command === "mule") {
    if (/^[-/]\w*(:|$)/.test(text)) {
      return words(...SWITCHES.map((name) => text.startsWith("-") ? `-${name}` : name));
    }
    const projects = (await names.filesIn(folder)).filter(({ name, folder: isFolder }) => isFolder || /\.(sln|csproj)$/.test(name));
    return args.length === 0 && !folder ? [...words("build", "test"), ...projects] : projects;
  }
  if (command === "hitch") {
    if (args[0] === "ticket") {
      return args.length === 1 ? words("close") : args[1] === "close" && args.length === 2 ? words(...names.tickets()) : [];
    }
    return args.length === 0 ? words(...HITCH_COMMANDS) : args.length === 1 ? words(...names.requests()) : [];
  }
  if (command === "pack") {
    const [what, name] = args;
    return words(...what === undefined ? PACK_COMMANDS
      : !["show", "update"].includes(what) ? []
      : name === undefined ? PACKAGES.map(({ id }) => id)
      : what === "update" && args.length === 2 ? findPackage(name)?.versions.map(({ version }) => version) ?? [] : []);
  }
  if (command === "git") {
    /** The branches, from the last slash on, like the files. */
    const branches = words(...names.branches().filter((name) => name.startsWith(folder)).map((name) => name.slice(folder.length)));
    switch (args[0]) {
      case undefined:
        return words(...names.gitCommands());
      case "push":
      case "pull": {
        const target = args[0] === "push" ? names.branch() : "master";
        return words(["origin", target][args.filter((arg) => !arg.startsWith("-")).length - 1] ?? "").filter(({ name }) => name);
      }
      case "branch":
      case "merge":
        return branches;
      case "fetch":
        return words("origin");
      case "add":
      case "checkout":
      case "diff":
      case "reset": {
        const changed = [...args[0] === "checkout" || args[0] === "diff" && text ? branches : [], ...names.changedIn(folder, args[0])];
        return changed.some((choice) => fits(choice, text.slice(folder.length))) ? changed : names.filesIn(folder);
      }
    }
  }
  const files = await names.filesIn(folder);
  return command === "cd" || command === "rmdir" ? files.filter((choice) => choice.folder) : files;
}

/** Small and capital letters are the same here. Hidden files come only after a dot. */
const fits = ({ name }: Choice, start: string) =>
  name.toLowerCase().startsWith(start.toLowerCase()) && (start.startsWith(".") || !name.startsWith("."));

function commonStart(one: string, other: string): string {
  let length = 0;
  while (length < one.length && one[length]!.toLowerCase() === other[length]?.toLowerCase()) {
    length++;
  }
  return one.slice(0, length);
}

export async function complete(line: string, cursor: number, names: Names): Promise<Completion> {
  const word = lastWord(line.slice(0, cursor));
  const folder = word.text.slice(0, word.text.lastIndexOf("/") + 1);
  const start = word.text.slice(folder.length);
  const found = (await choicesFor(word, folder, names)).filter((choice) => fits(choice, start))
    .sort((one, other) => one.name.localeCompare(other.name, "en"));
  if (found.length === 0) {
    return { line, cursor, choices: [] };
  }
  const only = found.length === 1 ? found[0] : undefined;
  const text = folder + found.map(({ name }) => name).reduce(commonStart) + (only?.folder ? "/" : "");
  const { quote } = word;
  const written = quote === "'" ? quote + text : quote ? quote + text.replace(NEEDS_BACKSLASH_IN_QUOTES, "\\$&") : text.replace(NEEDS_BACKSLASH, "\\$&");
  const rest = line.slice(cursor);
  const end = only && !only.folder ? quote + (rest.startsWith(" ") ? "" : " ") : "";
  const done = line.slice(0, word.start) + written + end;
  return { line: done + rest, cursor: done.length, choices: only ? [] : found.map(({ name, folder: isFolder }) => isFolder ? `${name}/` : name) };
}

/** A list of names in columns that are read from top to bottom. */
export function inColumns(names: readonly string[], width = 80): string {
  const wide = Math.max(...names.map((name) => name.length)) + 2;
  const rows = Math.ceil(names.length / Math.max(1, Math.floor(width / wide)));
  return Array.from({ length: rows }, (_, row) =>
    `${names.filter((_name, index) => index % rows === row).map((name) => name.padEnd(wide)).join("").trimEnd()}\n`).join("");
}
