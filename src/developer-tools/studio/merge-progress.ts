// How far the player is with a merge. The Git panel and the screen for conflicts show the same next step.

import { findConflicts, hasMarks } from "../git/conflicts.ts";
import { type DeveloperState, fingerprint, passedCode } from "../state.ts";

export interface MergeProgress {
  readonly files: readonly {
    readonly path: string;
    /** Conflicts that nobody decided yet. */
    readonly left: number;
    readonly finished: boolean;
  }[];
  readonly step: "decide" | "test" | "commit";
  /** The last test run was about this code, and something was wrong. */
  readonly failed: boolean;
}

export function mergeProgress({ files, merge, studio }: Pick<DeveloperState, "files" | "merge" | "studio">): MergeProgress | null {
  if (!merge) {
    return null;
  }
  const progress = merge.conflicts.map((path) => {
    const text = files[path] ?? "";
    return { path, left: findConflicts(text).filter((piece) => typeof piece !== "string").length, finished: !hasMarks(text) };
  });
  const code = fingerprint(files);
  return {
    files: progress,
    step: progress.some(({ finished }) => !finished) ? "decide" : passedCode(studio) === code ? "commit" : "test",
    failed: studio.result?.code === code && studio.result.build.outcome !== "passed",
  };
}
