// Type checks the bank's .ts and .tsx files with the real TypeScript compiler (PC-2, PC-3).

import ts from "typescript";
import type { Diagnostic, SourceFiles } from "../../shared/computer.ts";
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

// Reading the type definitions takes most of the time of the first check, so every file is read once per text.
const parsed = new Map<string, ts.SourceFile>();
let previousProgram: ts.Program | undefined;

function createHost(bank: ReadonlyMap<string, string>): ts.CompilerHost {
  const read = (path: string) => bank.get(path) ?? typeDefinitions[path];
  return {
    fileExists: (path) => read(path) !== undefined,
    readFile: read,
    getSourceFile(path, languageVersion) {
      const text = read(path);
      const known = parsed.get(path);
      if (text === undefined || known?.text === text) {
        return text === undefined ? undefined : known;
      }
      const file = ts.createSourceFile(path, text, languageVersion);
      parsed.set(path, file);
      return file;
    },
    getDefaultLibFileName: () => `${LIBRARY_FOLDER}/lib.es2023.d.ts`,
    getDefaultLibLocation: () => LIBRARY_FOLDER,
    getCurrentDirectory: () => "/",
    getCanonicalFileName: (path) => path,
    useCaseSensitiveFileNames: () => true,
    getNewLine: () => "\n",
    writeFile() {},
  };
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
  const bank = new Map(Object.entries(files).map(([name, text]) => [`/${name}`, text]));
  const names = [...bank.keys()].filter((path) => /\.tsx?$/.test(path)).sort();
  const program = ts.createProgram({
    rootNames: [...names, NAMES_FROM_2015],
    options,
    host: createHost(bank),
    ...(previousProgram && { oldProgram: previousProgram }),
  });
  previousProgram = program;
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
