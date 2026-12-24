// The page's side of the C# compiler: starts its background worker, asks it one thing at a time, and replaces it when
// the player's code hangs.

import type {
  Completion, CSharpBuild, CSharpCompiler, Diagnostic, SiteResponse, SourceFiles, TestResult,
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

/** Only the C# files, in two lists, because that is what .NET can receive. */
function sources(files: SourceFiles): { names: string[]; texts: string[] } {
  const code = Object.entries(files).filter(([name]) => name.endsWith(".cs"));
  return { names: code.map(([name]) => name), texts: code.map(([, text]) => text) };
}

const diagnosticsOf = ({ compiled }: Done): readonly Diagnostic[] =>
  (compiled as unknown as { diagnostics: readonly Diagnostic[] }).diagnostics;

export class CSharp implements CSharpCompiler {
  #worker: Worker | undefined;
  #ready: Promise<void> | undefined;
  #queue: Promise<unknown> = Promise.resolve();

  start(): Promise<void> {
    this.#ready ??= this.#startWorker().catch((error: unknown) => {
      this.#replaceWorker();
      throw error;
    });
    return this.#ready;
  }

  async build(files: SourceFiles, database: Uint8Array): Promise<CSharpBuild> {
    const started = performance.now();
    const answer = await this.#ask({ type: "build", ...sources(files), database });
    const milliseconds = performance.now() - started;
    if (answer.type === "stopped") {
      return { outcome: "stopped", diagnostics: [], tests: [], reason: answer.reason, milliseconds };
    }
    const diagnostics = diagnosticsOf(answer);
    if (!answer.ran) {
      return { outcome: "did not compile", diagnostics, tests: [], reason: null, milliseconds };
    }
    const { success, tests } = answer.ran as unknown as { success: boolean; tests: readonly TestResult[] };
    return { outcome: success ? "passed" : "tests failed", diagnostics, tests, reason: null, milliseconds };
  }

  async openPage(files: SourceFiles, database: Uint8Array, path: string): Promise<SiteResponse> {
    const answer = await this.#ask({ type: "open page", ...sources(files), database, path });
    if (answer.type === "stopped") {
      return { kind: "stopped", reason: answer.reason };
    }
    return answer.ran
      ? answer.ran as unknown as SiteResponse
      : { kind: "did not compile", diagnostics: diagnosticsOf(answer) };
  }

  /** The mistakes in the code, without running anything. The code editor asks this while the player types. */
  async check(files: SourceFiles): Promise<readonly Diagnostic[]> {
    const answer = await this.#ask({ type: "check", ...sources(files) });
    return answer.type === "stopped" ? [] : diagnosticsOf(answer);
  }

  complete(): Promise<readonly Completion[]> {
    // Not built yet: docs/compiler.md lists the options. An empty list means that the editor suggests nothing.
    return Promise.resolve([]);
  }

  /** Asks the worker one question, after all earlier ones are answered. */
  #ask(request: CSharpRequest): Promise<Done | Stopped> {
    const answer = this.#queue.then(async () => {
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
            stopAfter(RUN_LIMIT_MS, TOO_LONG);
            break;
          case "done":
            // Full memory sometimes ends as an ordinary exception. .NET is damaged after it, and the next build would fail.
            if (JSON.stringify(data.ran).includes("OutOfMemoryException")) {
              stop(RUNTIME_BROKE);
              break;
            }
            clearTimeout(timer);
            resolve(data);
            break;
          case "broken":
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
