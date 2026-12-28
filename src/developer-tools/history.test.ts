// The bank's history before today, and what older days need.

import { expect, it } from "vitest";
import { readFolder } from "../../checks/files.ts";
import { readMission, startingFiles } from "../shared/formats/mission.ts";
import type { MissionId } from "../shared/missions.ts";
import { createGitObjects } from "./git/objects.ts";
import { fitToLayout } from "./repository.ts";
import { writeHistory } from "./set-up.ts";

const files = new Map<string, Uint8Array>();
const git = createGitObjects({
  names: () => [...files.keys()],
  read: (name) => files.get(name),
  write: (name, bytes) => void files.set(name, bytes),
  remove: (name) => void files.delete(name),
});

const content = readFolder("content");
const TESTS = "tests/CustomerLookup.Tests";

it.each<[test: string, today: MissionId[]]>([
  ["CustomerPageTests.cs", ["mission-1", "mission-2", "mission-3"]],
  ["BranchPageTests.cs", ["mission-4", "mission-5", "mission-6"]],
])("ends with everything but Gwen's %s on the test site", async (name, today) => {
  const missions = today.map((id) => readMission(content, id));
  const all = startingFiles(missions);
  const { deployed, state: { branches: { master }, builds } } = await writeHistory(git, missions);
  const { [`${TESTS}/${name}`]: gwens, ...others } = all;
  expect(gwens).toBeDefined();
  expect(await git.filesAt(deployed)).toEqual(others);
  expect(await git.filesAt(master)).toEqual(all);
  expect(builds.map(({ status, deployed: runs }) => [status, runs])).toEqual([["passed", true], ["tests failed", false]]);

  const log = await git.log(master);
  expect(log.map(({ author }) => author.name.split(" ")[0])).toEqual(
    ["Gwen", "Sam", "Marcus", "Marcus", "Sam", "Sam", "Sam", "Marcus", "Sam", "Sam", "Marcus", "Marcus", "Marcus"]);
  expect(log.map(({ author }) => author.timestamp)).toEqual(log.map(({ author }) => author.timestamp).toSorted((one, other) => other - one));
  // No commit forgets a file, or the one before Gwen's would add it.
  const [, last, before] = log;
  const added = Object.keys(await git.filesAt(last!.commit));
  const old = Object.keys(await git.filesAt(before!.commit));
  expect(added.filter((path) => !old.includes(path))).toEqual([`${TESTS}/StatementTests.cs`]);
});

it("puts a coworker's page into the only folder of a day from before the bank had projects", () => {
  const change = { "src/CustomerLookup.Pages/pages/CustomerList.tsx": 'import Layout from "../components/Layout";\n', "tests/New.cs": "" };
  expect(fitToLayout({ "CustomerList.tsx": "" }, change)).toEqual({ "CustomerList.tsx": 'import Layout from "./Layout";\n', "tests/New.cs": "" });
  expect(fitToLayout({ "src/Core/Core.csproj": "" }, change)).toEqual(change);
});
