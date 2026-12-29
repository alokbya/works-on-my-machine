import type { OwnData } from "../shared/parts.ts";
import type { WorkFacts, WorkFeed } from "../shared/work.ts";
import { fingerprint, type DeveloperState } from "./state.ts";

// React requires a stable snapshot. Ignore edits to window layout, cursor, logs and unrelated tools.
export function workFeed(own: OwnData<DeveloperState>): WorkFeed {
  let last: DeveloperState | undefined;
  let cached: WorkFacts;
  return {
    subscribe: (changed) => own.subscribe(changed),
    snapshot() {
      const next = own.getState();
      const {
        builds,
        requests,
        studio: { result },
        files,
      } = next;
      if (last && last.builds === builds && last.requests === requests && last.studio.result === result && last.files === files)
        return cached;
      last = next;
      cached = {
        builds: builds.map(({ number, commit, mission, branch, status, deployed }) => ({
          number,
          commit,
          mission,
          branch,
          status,
          deployed,
        })),
        requests: (requests ?? []).map(({ number, ticket, head, read, status, merged }) => ({
          number,
          ticket,
          head,
          read,
          status,
          merged,
        })),
        local: result
          ? {
              outcome: result.build.outcome,
              scope: result.kind === "build" ? "Build" : result.build.skipped || result.only?.length ? "Selected tests" : "Run tests",
              current: result.code === fingerprint(files),
            }
          : undefined,
      };
      return cached;
    },
  };
}
