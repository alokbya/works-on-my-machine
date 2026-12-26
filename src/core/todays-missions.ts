// Chooses the tickets of a new day: one of each difficulty, from easy to hard. Nothing here ever reaches the screen.

import type { Mission } from "../shared/formats/mission.ts";
import { DIFFICULTIES, type MissionId } from "../shared/missions.ts";
import type { GameState } from "../shared/state.ts";

/** On how many days the player has had a ticket. */
export type Played = Readonly<Partial<Record<MissionId, number>>>;

type Missions = Readonly<Partial<Record<MissionId, Mission>>>;

/** Every ticket of a difficulty has its turn before one comes back. Chance decides between those that are left. */
export function chooseMissions(missions: Missions, played: Played, random: () => number = Math.random): MissionId[] {
  return DIFFICULTIES.flatMap((difficulty) => {
    const ids = (Object.keys(missions) as MissionId[]).filter((id) => missions[id]!.difficulty === difficulty);
    const times = (id: MissionId) => played[id] ?? 0;
    const fewest = Math.min(...ids.map(times));
    const next = ids.filter((id) => times(id) === fewest);
    return next.length > 0 ? [next[Math.floor(random() * next.length)]!] : [];
  });
}

/** Counts the tickets that the player has seen today. One that never arrived can still be a surprise. */
export function withToday(played: Played, { today, missions }: GameState): Played {
  const seen = today.filter((id) => missions[id].status !== "waiting");
  return { ...played, ...Object.fromEntries(seen.map((id) => [id, (played[id] ?? 0) + 1])) };
}
