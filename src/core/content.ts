// Loads the missions and the coworkers' pull requests that exist. The website leaves out the example and every answer.

import type { CoworkerRequest } from "../shared/coworker-requests.ts";
import { COWORKER_REQUESTS_FOLDER, readCoworkerRequest } from "../shared/formats/coworker-request.ts";
import { type Mission, readMission } from "../shared/formats/mission.ts";
import { MISSION_IDS, type MissionId } from "../shared/missions.ts";

const files = Object.fromEntries(
  Object.entries(import.meta.glob<string>(
    ["/content/**/*", "!**/example/**", "!**/answers.json", "!**/answers/**"],
    { query: "?raw", import: "default", eager: true, exhaustive: true }, // Also .gitignore, which has no name before its dot.
  )).map(([path, text]) => [path.replace("/content/", ""), text]),
);

export async function loadMissions(): Promise<Partial<Record<MissionId, Mission>>> {
  const missions = Object.fromEntries(
    MISSION_IDS.filter((id) => `missions/${id}/mission.json` in files).map((id) => [id, readMission(files, id)]),
  );
  if (import.meta.env.MODE !== "production" && !missions["mission-1"]) {
    const { exampleMission } = await import("./example-mission.ts");
    return { ...missions, "mission-1": exampleMission };
  }
  return missions;
}

/** PC-14, by the name of their folder. */
export function loadCoworkerRequests(): Readonly<Record<string, CoworkerRequest>> {
  const ids = Object.keys(files).flatMap((path) => path.startsWith(`${COWORKER_REQUESTS_FOLDER}/`) && path.endsWith("/request.json") ? [path.split("/")[1]!] : []);
  return Object.fromEntries(ids.map((id) => [id, readCoworkerRequest(files, id)]));
}
