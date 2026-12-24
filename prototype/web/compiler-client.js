// The page's side of the compiler worker: starts it, sends builds to it, and replaces it when player code hangs.

const RUN_LIMIT_MS = 3000;
const COMPILE_LIMIT_MS = 30000;

export class CompilerClient {
  #worker;
  #ready;
  #settle;
  #timer;
  #nextId = 1;

  /** @param onStarted called with the startup measurements each time a worker becomes ready */
  constructor({ onStarted }) {
    this.onStarted = onStarted;
    this.#start();
  }

  /**
   * Compiles the files and, if they compile, runs their tests against a copy of the database.
   * Resolves to { outcome, compiled?, tested?, reason?, milliseconds }.
   */
  async build(files, databaseBytes) {
    await this.#ready;
    const id = this.#nextId++;
    const started = performance.now();
    const result = await new Promise((resolve) => {
      this.#settle = resolve;
      this.#stopAfter(COMPILE_LIMIT_MS, "The compiler took too long.");
      this.#worker.postMessage({ type: "build", id, files, databaseBytes });
    });
    clearTimeout(this.#timer);
    this.#settle = undefined;
    return { ...result, milliseconds: performance.now() - started };
  }

  #start() {
    const started = performance.now();
    const worker = new Worker(new URL("./compiler-worker.js", import.meta.url), { type: "module" });
    this.#worker = worker;
    this.#ready = new Promise((resolve, reject) => {
      let compiled;
      worker.onerror = (event) => reject(new Error(event.message || "The compiler worker did not load."));
      worker.onmessage = ({ data }) => {
        switch (data.type) {
          case "ready":
            resolve();
            this.onStarted({ ...data, total: performance.now() - started });
            break;
          case "failed":
            reject(new Error(data.message));
            break;
          case "compiled":
            compiled = data.compiled;
            if (!compiled.success) {
              this.#settle?.({ outcome: "did not compile", compiled });
            }
            break;
          case "running":
            this.#stopAfter(RUN_LIMIT_MS, `The code was still running after ${RUN_LIMIT_MS / 1000} seconds.`, compiled);
            break;
          case "tested":
            this.#settle?.({ outcome: data.tested.success ? "passed" : "tests failed", compiled, tested: data.tested });
            break;
          case "crashed":
            this.#stop(`The code broke the .NET runtime: ${data.message}`, compiled);
            break;
        }
      };
    });
    this.#ready.catch((error) => {
      this.onStarted({ error });
    });
  }

  #stopAfter(limit, reason, compiled) {
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => this.#stop(reason, compiled), limit);
  }

  /** Player code cannot be interrupted from inside .NET, so the whole worker goes and a new one starts. */
  #stop(reason, compiled) {
    clearTimeout(this.#timer);
    this.#worker.terminate();
    this.#settle?.({ outcome: "stopped", compiled, reason });
    this.#start();
  }
}
