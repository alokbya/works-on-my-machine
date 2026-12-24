// The example mission, for development and for the folders' browser checks. The real website never loads this file.

import { type Mission, readMission } from "../shared/formats/mission.ts";

const files = Object.fromEntries(
  Object.entries(import.meta.glob<string>(
    ["/content/*/example/**/*", "!**/answers.json", "!**/answers/**"],
    { query: "?raw", import: "default", eager: true },
  )).map(([path, text]) => [path.replace("/content/", ""), text]),
);

export const exampleMission: Mission = readMission(files, "example");
