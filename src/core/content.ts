// Loads the missions that exist. The website leaves out the example and every answer.

import { type Mission, readMission } from "../shared/formats/mission.ts";
import { MISSION_IDS, type MissionId } from "../shared/missions.ts";

const files = Object.fromEntries(
  Object.entries(import.meta.glob<string>(
    ["/content/**/*", "!**/example/**", "!**/answers.json", "!**/answers/**"],
    { query: "?raw", import: "default", eager: true },
  )).map(([path, text]) => [path.replace("/content/", ""), text]),
);

export function loadMissions(): Partial<Record<MissionId, Mission>> {
  return Object.fromEntries(
    MISSION_IDS.filter((id) => `missions/${id}/mission.json` in files).map((id) => [id, readMission(files, id)]),
  );
}
