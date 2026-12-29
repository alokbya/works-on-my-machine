import type { BuildOutcome } from "./computer.ts";
import type { MissionId, MissionProgress } from "./missions.ts";

export interface JobStatus {
  readonly number: number;
  readonly commit: string;
  readonly mission?: MissionId;
  readonly branch?: string;
  readonly status: "waiting" | "running" | BuildOutcome;
  readonly deployed: boolean;
}
export interface RequestStatus {
  readonly number: number;
  readonly ticket?: MissionId;
  readonly head: string;
  readonly read?: string;
  readonly status: "open" | "closed" | "merged";
  readonly merged?: { readonly commit: string };
}
export interface WorkFacts {
  readonly builds: readonly JobStatus[];
  readonly requests: readonly RequestStatus[];
  readonly local?: { readonly outcome: BuildOutcome; readonly scope: string; readonly current: boolean };
}
export interface WorkFeed {
  snapshot(): WorkFacts;
  subscribe(changed: () => void): () => void;
}
export const emptyWork: WorkFacts = { builds: [], requests: [] };
export const inFlight = (build: JobStatus) => build.status === "running" || build.status === "waiting";
export const short = (commit?: string | null) => commit?.slice(0, 7) || "No deployment yet";

export function cardStatus(id: MissionId, mission: MissionProgress, work: WorkFacts) {
  if (mission.status === "closed") return mission.solved ? "Done" : "Closed · check latest deployment";
  const requests = work.requests.filter((r) => r.ticket === id);
  const open = requests.filter((r) => r.status === "open");
  if (open.length) return "In review · " + open.map((r) => "#" + r.number).join(", ");
  const merge = requests.findLast((r) => r.status === "merged")?.merged;
  const build = merge && work.builds.findLast((b) => !b.branch && b.commit === merge.commit);
  if (merge && (!build || inFlight(build))) return "Merged · awaiting deployment";
  if (build && !build.deployed) return "Merged · " + build.status;
  if (mission.inReview) return "In review";
  if (mission.solved) return "Ready to close";
  if (merge && mission.untested) return "Needs the requested test";
  if (requests.at(-1)?.status === "closed") return "Request closed · still open";
  return merge ? "Needs work" : "Open";
}
