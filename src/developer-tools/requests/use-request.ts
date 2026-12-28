import { useState } from "react";
import { useGameState } from "../../shared/hooks.ts";
import { checksOf, type PullRequest, whatIsMissing } from "../pull-requests.ts";
import { useTools } from "../tools.ts";
import { useLoaded } from "./use-loaded.ts";

/** An open pull request on its way to the merge, for its page and for Studio. */
export function useRequest(request: PullRequest) {
  const [{ builds, branches: { server } }, tools] = useTools();
  const isLate = useGameState(({ story }) => story.stage === "late");
  const [merging, setMerging] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const conflicts = useLoaded(`${server} ${request.head}`, () => tools.repository.conflictsWithMaster(request.head));
  return {
    checks: checksOf(request, builds, conflicts, isLate),
    missing: whatIsMissing(request, builds, conflicts, isLate),
    hasConflicts: conflicts !== null && conflicts.length > 0,
    /** Why the last try to merge did not work. */
    problem,
    merging,
    async merge(): Promise<void> {
      setMerging(true);
      setProblem(await tools.requests.merge(request.number));
      setMerging(false);
    },
  };
}
