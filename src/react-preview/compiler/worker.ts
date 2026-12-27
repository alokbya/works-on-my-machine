// TypeScript works here, away from the game's own thread, because one check takes a noticeable moment.

import type { SourceFiles } from "../../shared/computer.ts";
import { compile } from "./compile.ts";

const jobs = {
  check: async (files: SourceFiles) => (await import("./check.ts")).check(files),
  describeName: async (files: SourceFiles, file: string, line: number, column: number) =>
    (await import("./check.ts")).describeName(files, file, line, column),
  compile: async (files: SourceFiles, view: string) => compile(files, view),
};
export type Jobs = typeof jobs;

export interface Request {
  readonly id: number;
  readonly job: keyof Jobs;
  readonly input: readonly unknown[];
}

export type Answer = { readonly id: number } & ({ readonly result: unknown } | { readonly error: string });

self.addEventListener("message", async ({ data: { id, job, input } }: MessageEvent<Request>) => {
  let answer: Answer;
  try {
    answer = { id, result: await (jobs[job] as (...input: readonly unknown[]) => Promise<unknown>)(...input) };
  } catch (error) {
    answer = { id, error: String(error) };
  }
  self.postMessage(answer);
});
