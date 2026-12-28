// The page's side of the C# compiler: starts its background worker, asks it one thing at a time, and replaces it when
// the player's code hangs.

import type {
  Completion, CSharpBuild, CSharpCompiler, Diagnostic, NameDescription, ReviewRemark, SiteResponse, SourceFiles, TestResult,
} from "../../shared/computer.ts";
import type { CSharpAnswer, CSharpRequest } from "./worker.ts";

const RUN_LIMIT_MS = 3000;
const COMPILE_LIMIT_MS = 30_000;
const START_LIMIT_MS = 120_000;

const TOO_LONG = `The code was still running after ${RUN_LIMIT_MS / 1000} seconds, so it was stopped. Look for a loop that never ends.`;
const RUNTIME_BROKE = "The code broke the .NET runtime, so it was stopped. "
  + "This happens when a method keeps calling itself, or when a loop fills the memory.";

type Done = Extract<CSharpAnswer, { type: "done" }>;
interface Stopped { readonly type: "stopped"; readonly reason: string }

/** The versions of a method, for the player who is writing a call. */
export interface CallDescription {
  readonly signatures: readonly { readonly label: string; readonly parameters: readonly string[] }[];
  /** The version that fits best so far. */
  readonly active: number;
  /** The parameter at the cursor. Counts from 0. */
  readonly parameter: number;
}

/** A place in the bank's code. Lines and columns start at 1. */
export interface CodePlace {
  readonly file: string;
  readonly line: number;
  readonly column: number;
  readonly endColumn: number;
}

/** What the player can ask about a name: who uses it, what does its work, and what it overrides, implements or inherits from. */
export type CodeSearch = "references" | "implementations" | "bases";

export interface FoundNames {
  readonly name: string;
  readonly places: readonly (CodePlace & { readonly isDefinition: boolean })[];
  /** A result that has no file in the bank's code, such as "Controller". */
  readonly elsewhere: string | null;
}

/** Whether a file is C#, or belongs to a C# project. */
export const isCSharp = (path: string): boolean => /(\.cs|\.csproj|(^|\/)(App|packages)\.config)$/.test(path);

/** Only the C# files and what belongs to their projects, in two lists, because that is what .NET can receive. */
function sources(files: SourceFiles): { names: string[]; texts: string[] } {
  const code = Object.entries(files).filter(([name]) => isCSharp(name));
  return { names: code.map(([name]) => name), texts: code.map(([, text]) => text) };
}

/** `projects` has the files that the finished projects became, such as "CustomerLookup.Data.dll". */
const compiledOf = ({ compiled }: Done) =>
  compiled as unknown as { readonly diagnostics: readonly Diagnostic[]; readonly projects: readonly string[] };

/** The player's change, for a review. */
export interface CodeChange {
  /** The code without the player's work. */
  readonly before: SourceFiles;
  readonly after: SourceFiles;
  /** The lines that the player wrote, counted from 0. */
  readonly lines: Readonly<Record<string, readonly number[]>>;
  /** Names of customers and branches in the ticket. */
  readonly names: readonly string[];
  /** The file with the test that came with the ticket, or "". */
  readonly failingTests: string;
}

/** What the tests do with a change. */
export interface TestedChange {
  readonly tests: readonly TestResult[];
  /** The tests that the player wrote or changed. */
  readonly ownTests: readonly Omit<ReviewRemark, "kind" | "other">[];
  /** In each of the bank's methods, the first of the player's lines that no test reached. */
  readonly notRun: readonly Omit<ReviewRemark, "kind" | "other">[];
}

/** The player's lines in the C# files, in two lists for .NET. */
function linesIn(names: readonly string[], lines: CodeChange["lines"]): { changed: string[]; lines: string[] } {
  const changed = names.filter((name) => lines[name]?.length);
  return { changed, lines: changed.map((name) => lines[name]!.join(",")) };
}

type AtCursor = "complete" | "describe call" | "find definition" | "describe name" | `find ${CodeSearch}`;

export class CSharp implements CSharpCompiler {
  #worker: Worker | undefined;
  #ready: Promise<void> | undefined;
  #queue: Promise<unknown> = Promise.resolve();
  /** The newest question of each type about the place of the cursor. */
  readonly #atCursor: { [Type in AtCursor]?: object } = {};

  start(): Promise<void> {
    this.#ready ??= this.#startWorker().catch((error: unknown) => {
      this.#replaceWorker();
      throw error;
    });
    return this.#ready;
  }

  /** Compiles the files, and runs nothing. */
  compile(files: SourceFiles): Promise<CSharpBuild> {
    return this.#build({ type: "compile", ...sources(files) });
  }

  /** `only` picks tests: one as "DayTests.Adds", or a whole class as "DayTests". An empty list runs all of them. */
  build(files: SourceFiles, database: Uint8Array, only: readonly string[] = []): Promise<CSharpBuild> {
    return this.#build({ type: "build", ...sources(files), database, only: [...only] });
  }

  async #build(request: CSharpRequest & { readonly type: "compile" | "build" }): Promise<CSharpBuild> {
    const started = performance.now();
    const answer = await this.#ask(request);
    const milliseconds = performance.now() - started;
    if (answer.type === "stopped") {
      return { outcome: "stopped", diagnostics: [], tests: [], reason: answer.reason, milliseconds };
    }
    const { diagnostics, projects } = compiledOf(answer);
    if (!answer.ran) {
      const outcome = request.type === "compile" && !diagnostics.some(({ severity }) => severity === "error") ? "passed" : "did not compile";
      return { outcome, projects, diagnostics, tests: [], reason: null, milliseconds };
    }
    const { success, skipped, tests } = answer.ran as unknown as { success: boolean; skipped: number; tests: readonly TestResult[] };
    return { outcome: success ? "passed" : "tests failed", projects, diagnostics, tests, ...skipped > 0 && { skipped }, reason: null, milliseconds };
  }

  async openPage(files: SourceFiles, database: Uint8Array, path: string): Promise<SiteResponse> {
    const answer = await this.#ask({ type: "open page", ...sources(files), database, path });
    if (answer.type === "stopped") {
      return { kind: "stopped", reason: answer.reason };
    }
    return answer.ran
      ? answer.ran as unknown as SiteResponse
      : { kind: "did not compile", diagnostics: compiledOf(answer).diagnostics };
  }

  /** The mistakes in the code, without running anything. The code editor asks this while the player types. */
  async check(files: SourceFiles): Promise<readonly Diagnostic[]> {
    const answer = await this.#ask({ type: "check", ...sources(files) });
    return answer.type === "stopped" ? [] : compiledOf(answer).diagnostics;
  }

  /** Names at the cursor, from the compiler. A newer question replaces one that still waits, so fast typing never piles up. */
  async complete(files: SourceFiles, file: string, line: number, column: number): Promise<readonly Completion[]> {
    const { completions } = await this.#askAtCursor<{ completions: readonly Completion[] }>("complete", files, file, line, column) ?? {};
    return completions ?? [];
  }

  /** The parameters of the call around the cursor. Null outside of a call. */
  async describeCall(files: SourceFiles, file: string, line: number, column: number): Promise<CallDescription | null> {
    const call = await this.#askAtCursor<CallDescription>("describe call", files, file, line, column);
    return call && call.signatures.length > 0 ? call : null;
  }

  /** Where the bank's code writes down the name at the cursor. Null for a name that is not from the bank's own code. */
  async findDefinition(files: SourceFiles, file: string, line: number, column: number): Promise<CodePlace | null> {
    const place = await this.#askAtCursor<CodePlace | { readonly file: null }>("find definition", files, file, line, column);
    return place?.file ? place : null;
  }

  /** What the name at a place is, and its type. Null if there is no name. */
  async describeName(files: SourceFiles, file: string, line: number, column: number): Promise<NameDescription | null> {
    const name = await this.#askAtCursor<NameDescription | { readonly signature: null }>("describe name", files, file, line, column);
    return name?.signature ? name : null;
  }

  /** Searches all projects for a name. `name` is null if there is none at the place. Null when a newer search replaced this one. */
  search(what: CodeSearch, files: SourceFiles, file: string, line: number, column: number): Promise<FoundNames | { readonly name: null } | null> {
    return this.#askAtCursor(`find ${what}`, files, file, line, column);
  }

  /** What a colleague would ask about the C# in a change. Runs nothing. */
  async review({ before, after, lines, names, failingTests }: CodeChange): Promise<readonly ReviewRemark[]> {
    const { names: oldNames, texts: oldTexts } = sources(before);
    const code = sources(after);
    const answer = await this.#ask({ type: "review", oldNames, oldTexts, ...code, ...linesIn(code.names, lines), customers: [...names], failingTests });
    if (answer.type === "stopped") {
      throw new Error(answer.reason);
    }
    return (answer.ran as unknown as { readonly remarks: readonly ReviewRemark[] }).remarks;
  }

  /** Runs the tests of a change, and finds the lines that they do not reach. Null if the code does not compile. */
  async testChange({ after, lines }: CodeChange, database: Uint8Array): Promise<TestedChange | null> {
    const code = sources(after);
    const answer = await this.#ask({ type: "test change", ...code, ...linesIn(code.names, lines), database });
    if (answer.type === "stopped") {
      throw new Error(answer.reason);
    }
    return answer.ran as unknown as TestedChange | null;
  }

  /** The code with a limit that is a step too high or too low, in its tests or everywhere else. Null if its C# does not have this limit there. */
  async moveLimit(files: SourceFiles, where: "code" | "tests", limit: number, step: number): Promise<SourceFiles | null> {
    const answer = await this.#ask({ type: "move limit", ...sources(files), inTests: where === "tests", limit: String(limit), step: String(step) });
    if (answer.type === "stopped") {
      throw new Error(answer.reason);
    }
    const changed = (answer.ran as unknown as { readonly files: SourceFiles }).files;
    return Object.keys(changed).length > 0 ? { ...files, ...changed } : null;
  }

  /** Null when the question was replaced by a newer one of the same type, or when the compiler had to be stopped. */
  async #askAtCursor<Answer>(
    type: AtCursor, files: SourceFiles, file: string, line: number, column: number,
  ): Promise<Answer | null> {
    const question = {};
    this.#atCursor[type] = question;
    const answer = await this.#ask({ type, ...sources(files), file, line, column }, () => this.#atCursor[type] !== question);
    return answer.type === "done" ? answer.ran as Answer : null;
  }

  /** Asks the worker one question, after all earlier ones are answered. */
  #ask(request: CSharpRequest, isOutdated = () => false): Promise<Done | Stopped> {
    const answer = this.#queue.then(async (): Promise<Done | Stopped> => {
      if (isOutdated()) {
        return { type: "stopped", reason: "Nobody needs the answer anymore." };
      }
      await this.start();
      return this.#send(request, COMPILE_LIMIT_MS);
    });
    this.#queue = answer.catch(() => {});
    return answer;
  }

  async #startWorker(): Promise<void> {
    this.#worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
    // The page's own address, because .NET's files keep their names in every host's folder.
    const runtime = new URL("compiler/dotnet.js", document.baseURI).href;
    const answer = await this.#send({ type: "start", runtime }, START_LIMIT_MS);
    if (answer.type === "stopped") {
      throw new Error(`The C# compiler did not start. ${answer.reason}`);
    }
  }

  #send(request: CSharpRequest, limit: number): Promise<Done | Stopped> {
    return new Promise((resolve, reject) => {
      const worker = this.#worker!;
      let timer: ReturnType<typeof setTimeout>;
      let playerCodeRan = false;
      // Player code cannot be interrupted from inside .NET, so the whole worker goes and a new one starts.
      const stop = (reason: string) => {
        clearTimeout(timer);
        resolve({ type: "stopped", reason });
        if (request.type !== "start") {
          this.#replaceWorker();
          this.start().catch(() => {}); // The next question tries again, and reports it.
        }
      };
      const stopAfter = (milliseconds: number, reason: string) => {
        clearTimeout(timer);
        timer = setTimeout(() => stop(reason), milliseconds);
      };
      stopAfter(limit, "The compiler took too long.");
      worker.onerror = (event) => {
        clearTimeout(timer);
        reject(new Error(event.message || "The C# compiler did not download."));
      };
      worker.onmessage = ({ data }: MessageEvent<CSharpAnswer>) => {
        switch (data.type) {
          case "running":
            playerCodeRan = true;
            stopAfter(RUN_LIMIT_MS, TOO_LONG);
            break;
          case "done":
            // Full memory sometimes ends as an ordinary exception. .NET is damaged after it, and the next build would fail.
            // A list of suggestions may hold the same name without any harm.
            if (playerCodeRan && JSON.stringify(data.ran).includes("OutOfMemoryException")) {
              stop(RUNTIME_BROKE);
              break;
            }
            clearTimeout(timer);
            resolve(data);
            break;
          case "broken":
            if ("file" in request) {
              console.error(`The C# compiler broke on ${request.file}, line ${request.line}, column ${request.column}: ${data.message}`);
            }
            stop(request.type === "start" ? data.message : RUNTIME_BROKE);
            break;
        }
      };
      worker.postMessage(request);
    });
  }

  #replaceWorker(): void {
    this.#worker?.terminate();
    this.#worker = undefined;
    this.#ready = undefined;
  }
}
