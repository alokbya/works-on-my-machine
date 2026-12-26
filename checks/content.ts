// Checks every mission file and every page of the invented web.
//   npm run check -- content

import { readContent, readWebPages } from "./files.ts";
import { missionIds, missionProblems, sharedFileProblems } from "./mission-format.ts";
import { webPageProblems } from "./web-page-format.ts";

const content = readContent();
const pages = readWebPages();
const missions = missionIds(content);
const problems = [...missions.flatMap((id) => missionProblems(content, id)), ...sharedFileProblems(content), ...webPageProblems(pages, content)];

for (const problem of problems) {
  console.log(problem);
}
console.log(`${missions.length} missions and ${Object.keys(pages).length} web pages checked, ${problems.length} mistakes`);
process.exitCode = problems.length > 0 || missions.length === 0 ? 1 : 0;
