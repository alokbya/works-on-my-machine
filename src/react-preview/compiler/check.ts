// Type checks the bank's .ts and .tsx files with the real TypeScript compiler (PC-2, PC-3), and describes the names in them.

import ts from "typescript";
import type { Diagnostic, NameDescription, SourceFiles } from "../../shared/computer.ts";
import { LIBRARY_FOLDER, NAMES_FROM_2015, typeDefinitions } from "./type-definitions.ts";

/**
 * How strict the bank is. Mission 3 and the invented web's pages about it depend on `strict`:
 * - It refuses JavaScript that was pasted from a blog (TS7006), until the player adds the missing type.
 * - A player who writes `string | null` is reminded of the customers who were never contacted (TS18047).
 * - A player who writes `string` or `any` is not. The type is only a promise, and TypeScript never sees the data.
 */
const options: ts.CompilerOptions = {
  strict: true,
  target: ts.ScriptTarget.ES2022,
  lib: ["lib.es2023.d.ts", "lib.dom.d.ts"],
  module: ts.ModuleKind.CommonJS,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  jsx: ts.JsxEmit.ReactJSX,
  types: [],
  noEmit: true,
  skipLibCheck: true,
};

/** The files of the last question, by their absolute path in an imaginary file system. */
let bank: ReadonlyMap<string, string> = new Map();
let names: readonly string[] = [];
const read = (path: string) => bank.get(path) ?? typeDefinitions[path];

// Reading the type definitions takes most of the time of the first check. The service keeps them, and everything else
// that did not change since the last question.
const service = ts.createLanguageService({
  getCompilationSettings: () => options,
  getScriptFileNames: () => [...names, NAMES_FROM_2015],
  getScriptVersion: (path) => read(path) ?? "", // A file with another text is another version.
  getScriptSnapshot(path) {
    const text = read(path);
    return text === undefined ? undefined : ts.ScriptSnapshot.fromString(text);
  },
  fileExists: (path) => read(path) !== undefined,
  readFile: read,
  getDefaultLibFileName: () => `${LIBRARY_FOLDER}/lib.es2023.d.ts`,
  getCurrentDirectory: () => "/",
  useCaseSensitiveFileNames: () => true,
});

function open(files: SourceFiles): ts.Program {
  bank = new Map(Object.entries(files).map(([name, text]) => [`/${name}`, text]));
  names = [...bank.keys()].filter((path) => /\.tsx?$/.test(path)).sort();
  return service.getProgram()!;
}

function toDiagnostic({ file, start = 0, category, code, messageText }: ts.Diagnostic): Diagnostic {
  const { line, character } = file ? ts.getLineAndCharacterOfPosition(file, start) : { line: 0, character: 0 };
  return {
    file: file?.fileName.slice(1) ?? "",
    line: line + 1,
    column: character + 1,
    severity: category === ts.DiagnosticCategory.Warning ? "warning" : "error",
    code: `TS${code}`,
    message: ts.flattenDiagnosticMessageText(messageText, "\n"),
  };
}

export function check(files: SourceFiles): Diagnostic[] {
  const program = open(files);
  // Like the tsc command: while a file cannot be read at all, only that is reported.
  const syntax = program.getSyntacticDiagnostics();
  const found = syntax.length > 0
    ? syntax
    : [
        ...program.getOptionsDiagnostics(),
        ...program.getGlobalDiagnostics(),
        ...names.flatMap((name) => program.getSemanticDiagnostics(program.getSourceFile(name))),
      ];
  return ts.sortAndDeduplicateDiagnostics(found).map(toDiagnostic);
}

/** Only the first paragraph, without links and the marks for bold text. Studio shows it as plain text. */
const plainText = (documentation: string): string => documentation
  .replaceAll(/\{@link(?:code|plain)?\s+(\S+?)(?:[\s|]+([^}]+))?\}/g, (_link, target: string, label?: string) => label ?? target)
  .replaceAll(/\[([^\]]+)\]\([^)]*\)/g, (_link, label: string) => label === "MDN Reference" ? "" : label)
  .replaceAll(/\*\*|`/g, "")
  .trim()
  .split(/\n\s*\n/)[0]!
  .replaceAll(/\s+/g, " ");

/** What a name is and which type it has, in TypeScript's own words. Null if there is no name at the place. */
export function describeName(files: SourceFiles, file: string, line: number, column: number): NameDescription | null {
  const source = open(files).getSourceFile(`/${file}`);
  if (!source || line > source.getLineStarts().length) {
    return null;
  }
  const start = source.getPositionOfLineAndCharacter(line - 1, 0);
  const found = service.getQuickInfoAtPosition(source.fileName, Math.min(start + column - 1, source.getLineEndOfPosition(start)));
  if (!found?.displayParts?.length) {
    return null;
  }
  const { character } = source.getLineAndCharacterOfPosition(found.textSpan.start);
  return {
    signature: ts.displayPartsToString(found.displayParts),
    documentation: plainText(ts.displayPartsToString(found.documentation)),
    column: character + 1,
    endColumn: character + found.textSpan.length + 1,
  };
}
