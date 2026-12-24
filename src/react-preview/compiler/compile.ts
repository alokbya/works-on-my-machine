// Turns the TSX file of one page, and the bank's files that it imports, into JavaScript for the sandboxed frame.
// This does not look at types: like the real compiler, it also translates code with type errors.

import ts from "typescript";
import { describeDiagnostic } from "../../shared/build-text.ts";
import type { SourceFiles } from "../../shared/computer.ts";
import type { CompiledPage, PageModule } from "../frame/messages.ts";
import { stopEndlessCode } from "./stop-endless-code.ts";

interface Translated extends Pick<PageModule, "code" | "sourceMap"> {
  readonly text: string;
  readonly imports: readonly string[];
  /** Mistakes in the syntax, in TypeScript's own words. */
  readonly errors: readonly string[];
}

const translated = new Map<string, Translated>();

function translate(name: string, text: string): Translated {
  const known = translated.get(name);
  if (known?.text === text) {
    return known;
  }
  const { outputText, sourceMapText, diagnostics = [] } = ts.transpileModule(text, {
    fileName: name,
    reportDiagnostics: true,
    transformers: { before: [stopEndlessCode] },
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
      sourceMap: true,
    },
  });
  const result: Translated = {
    text,
    code: outputText.replace(/^\/\/# sourceMappingURL=.*$/m, ""),
    sourceMap: sourceMapText ?? "",
    imports: ts.preProcessFile(text).importedFiles.map(({ fileName }) => fileName),
    errors: diagnostics.map(({ start = 0, code, messageText }) => {
      const { line, character } = ts.getLineAndCharacterOfPosition(ts.createSourceFile(name, text, ts.ScriptTarget.ES2022), start);
      const message = ts.flattenDiagnosticMessageText(messageText, "\n");
      return describeDiagnostic({ file: name, line: line + 1, column: character + 1, severity: "error", code: `TS${code}`, message });
    }),
  };
  translated.set(name, result);
  return result;
}

/** The bank's file that "./Columns" means inside `importer`. */
function findImport(files: SourceFiles, importer: string, specifier: string): string | undefined {
  if (!specifier.startsWith(".")) {
    return undefined;
  }
  const path = new URL(specifier, `file:///${importer}`).pathname.slice(1);
  const name = decodeURIComponent(path);
  return [name, `${name}.ts`, `${name}.tsx`, `${name}/index.ts`, `${name}/index.tsx`]
    .find((candidate) => /\.tsx?$/.test(candidate) && candidate in files);
}

export function compile(files: SourceFiles, view: string): CompiledPage | { readonly error: string } {
  if (!(view in files)) {
    return { error: `The bank's code has no file ${view}.` };
  }
  const modules: Record<string, PageModule> = {};
  const errors: string[] = [];
  const waiting = [view];
  for (let name = waiting.pop(); name !== undefined; name = waiting.pop()) {
    if (name in modules) {
      continue;
    }
    const { code, sourceMap, imports, errors: found } = translate(name, files[name]!);
    const paths = Object.fromEntries(imports.flatMap((specifier) => {
      const file = findImport(files, name!, specifier);
      return file ? [[specifier, file]] : [];
    }));
    modules[name] = { code, sourceMap, imports: paths };
    errors.push(...found);
    waiting.push(...Object.values(paths));
  }
  return errors.length > 0 ? { error: errors.join("\n") } : { view, modules };
}
