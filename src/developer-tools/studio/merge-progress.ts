// How far the player is with a merge. The Git panel and the screen for conflicts show the same next step.

import { findConflicts, hasMarks } from "../git/conflicts.ts";
import { type DeveloperState, fingerprint } from "../state.ts";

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

export function mergeProgress({ files, merge, studio: { result } }: Pick<DeveloperState, "files" | "merge" | "studio">): MergeProgress | null {
  if (!merge) {
    return null;
  }
  const progress = merge.conflicts.map((path) => {
    const text = files[path] ?? "";
    return { path, left: findConflicts(text).filter((piece) => typeof piece !== "string").length, finished: !hasMarks(text) };
  });
  const tested = result?.code === fingerprint(files);
  return {
    files: progress,
    step: progress.some(({ finished }) => !finished) ? "decide" : tested && result.build.outcome === "passed" ? "commit" : "test",
    failed: tested && result.build.outcome !== "passed",
  };
}
