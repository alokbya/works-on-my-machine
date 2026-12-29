// Chooses the tickets of a new day: one of each difficulty, from easy to hard. Also the pull requests that coworkers open
// (PC-14): one for each of the other programs. Nothing here ever reaches the screen.

import type { CoworkerRequest } from "../shared/coworker-requests.ts";
import type { Mission } from "../shared/formats/mission.ts";
import { DIFFICULTIES, type MissionId } from "../shared/missions.ts";
import type { GameState } from "../shared/state.ts";

/** On how many days the player has had a ticket, or a coworker's pull request. */
export type Played = Readonly<Record<string, number>>;

type Missions = Readonly<Partial<Record<MissionId, Mission>>>;

/** Each has its turn before one comes back. Chance decides between those that are left. */
function chooseOne<Id extends string>(ids: readonly Id[], played: Played, random: () => number): Id[] {
  const times = (id: Id) => played[id] ?? 0;
  const fewest = Math.min(...ids.map(times));
  const next = ids.filter((id) => times(id) === fewest);
  return next.length > 0 ? [next[Math.floor(random() * next.length)]!] : [];
}

export function chooseMissions(missions: Missions, played: Played, random: () => number = Math.random): MissionId[] {
  return DIFFICULTIES.flatMap((difficulty) =>
    chooseOne((Object.keys(missions) as MissionId[]).filter((id) => missions[id]!.difficulty === difficulty), played, random));
}

/** One for each program, in the order in which they open today. Whether something is wrong with them plays no part. */
export function chooseCoworkerRequests(requests: Readonly<Record<string, CoworkerRequest>>, played: Played, random: () => number = Math.random): string[] {
  const programs = [...new Set(Object.values(requests).map(({ repository }) => repository))].sort();
  const chosen = programs.flatMap((program) => chooseOne(Object.keys(requests).filter((id) => requests[id]!.repository === program), played, random));
  return random() < 0.5 ? chosen : chosen.reverse();
}

/** Counts what the player has seen today. What never arrived can still be a surprise. */
export function withToday(played: Played, { today, missions, coworkerRequests = [] }: GameState): Played {
  const seen = [
    ...today.filter((id) => missions[id].status !== "waiting"),
    ...coworkerRequests.filter(({ status }) => status !== "planned").map(({ id }) => id),
  ];
  return { ...played, ...Object.fromEntries(seen.map((id) => [id, (played[id] ?? 0) + 1])) };
}
