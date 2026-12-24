// Asks the background worker. The worker, and with it TypeScript, loads at the first question.

import type { Answer, Jobs, Request } from "./worker.ts";

interface Waiting {
  readonly resolve: (result: never) => void;
  readonly reject: (error: Error) => void;
}

let worker: Worker | undefined;
let lastId = 0;
const waiting = new Map<number, Waiting>();

function start(): Worker {
  const started = new Worker(new URL("./worker.ts", import.meta.url), { type: "module", name: "typescript" });
  started.addEventListener("message", ({ data }: MessageEvent<Answer>) => {
    const question = waiting.get(data.id);
    waiting.delete(data.id);
    if ("error" in data) {
      question?.reject(new Error(data.error));
    } else {
      question?.resolve(data.result as never);
    }
  });
  // The worker did not load, for example because the connection failed. The next question tries again.
  started.addEventListener("error", () => {
    worker = undefined;
    started.terminate();
    for (const { reject } of waiting.values()) {
      reject(new Error("TypeScript did not load."));
    }
    waiting.clear();
  });
  return started;
}

export function ask<Job extends keyof Jobs>(job: Job, ...input: Parameters<Jobs[Job]>): ReturnType<Jobs[Job]> {
  return new Promise((resolve, reject) => {
    worker ??= start();
    const id = ++lastId;
    waiting.set(id, { resolve, reject });
    worker.postMessage({ id, job, input } satisfies Request);
  }) as ReturnType<Jobs[Job]>;
}
