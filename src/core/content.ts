// Loads the missions that exist. The website leaves out the example and every answer.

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
