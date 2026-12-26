// The bank's history before today, and what older days need.

import { expect, it } from "vitest";
import { readFolder } from "../../checks/files.ts";
import { readMission } from "../shared/formats/mission.ts";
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

it("ends with everything but Gwen's failing test on the test site", async () => {
  const mission = readMission(readFolder("content"), "mission-1");
  const { deployed, state: { branches: { master } } } = await writeHistory(git, mission);
  const test = "tests/CustomerLookup.Tests/CustomerPageTests.cs";
  const { [test]: gwens, ...others } = mission.startingFiles;
  expect(gwens).toBeDefined();
  expect(await git.filesAt(deployed)).toEqual(others);
  expect(await git.filesAt(master)).toEqual(mission.startingFiles);

  const log = await git.log(master);
  expect(log.map(({ author }) => author.name.split(" ")[0])).toEqual(["Gwen", "Sam", "Marcus", "Marcus", "Sam", "Sam", "Marcus", "Marcus", "Marcus"]);
  expect(log.map(({ author }) => author.timestamp)).toEqual(log.map(({ author }) => author.timestamp).toSorted((one, other) => other - one));
});

it("puts a coworker's page into the only folder of a day from before the bank had projects", () => {
  const change = { "src/CustomerLookup.Pages/pages/CustomerList.tsx": 'import Layout from "../components/Layout";\n', "tests/New.cs": "" };
  expect(fitToLayout({ "CustomerList.tsx": "" }, change)).toEqual({ "CustomerList.tsx": 'import Layout from "./Layout";\n', "tests/New.cs": "" });
  expect(fitToLayout({ "src/Core/Core.csproj": "" }, change)).toEqual(change);
});
