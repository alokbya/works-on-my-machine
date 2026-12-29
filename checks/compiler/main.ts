// Gives checks/compiler/check.ts the game's own compilers and database, without the rest of the game.

import { createBuilds } from "../../src/developer-tools/builds.ts";
import { CSharp } from "../../src/developer-tools/csharp/client.ts";
import { createDatabase } from "../../src/developer-tools/database/client.ts";
import { namesIn, ownLines, reviewChange } from "../../src/developer-tools/review.ts";
import { reactPreview } from "../../src/react-preview/index.tsx";
import type { CSharpBuild, Diagnostic, QueryResult, ReviewRemark, SiteResponse, SourceFiles, TestResult } from "../../src/shared/computer.ts";
import type { Mission } from "../../src/shared/formats/mission.ts";
import type { Game, OwnData } from "../../src/shared/parts.ts";

export interface CompilerPage {
  start(): Promise<void>;
  /** Fills the page's database again. */
  reset(seedSql: string): Promise<void>;
  /** `only` picks tests, as a right-click in Studio does. */
  build(files: SourceFiles, only?: readonly string[]): Promise<CSharpBuild>;
  /** The mistakes that Studio underlines while the player types. */
  check(files: SourceFiles): Promise<readonly Diagnostic[]>;
  /** What Studio suggests at a place, and the call around that place. */
  complete: CSharp["complete"];
  describeCall: CSharp["describeCall"];
  /** Where Studio goes when the player asks what a name means. */
  findDefinition: CSharp["findDefinition"];
  /** What Studio says about the name under the mouse. */
  describeName: CSharp["describeName"];
  /** Who uses a name, what does its work, and what it is based on. */
  search: CSharp["search"];
  /** The code or its tests with a limit moved a little. */
  moveLimit: CSharp["moveLimit"];
  /** What Build Mule does first: compiles C# and TypeScript, and runs the tests that the player can see. */
  test(files: SourceFiles): Promise<CSharpBuild>;
  /** What Build Mule does next, to decide whether the ticket can be closed. "untested": only the test that the ticket asks for is missing. */
  solves(files: SourceFiles, mission: Mission): Promise<boolean | "untested">;
  /** What is wrong on the pages that a mission checks, as failed tests. `solves` only says yes or no. */
  checkPages(files: SourceFiles, mission: Mission): Promise<readonly TestResult[]>;
  /** What Marcus could ask about the change from the first files to the second ones. */
  review(before: SourceFiles, after: SourceFiles, mission: Mission): Promise<readonly ReviewRemark[]>;
  openPage(files: SourceFiles, path: string): Promise<SiteResponse>;
  /** The text of a page. Throws when it does not open. */
  showPage(files: SourceFiles, path: string): Promise<string>;
  query(sql: string): Promise<QueryResult>;
  /** The longest time that the page itself did not react, in milliseconds. */
  longestFreeze(): number;
}

declare global {
  interface Window {
    compilerPage: CompilerPage;
  }
}

const files = new Map<string, Uint8Array>();
const database = createDatabase({
  names: () => [...files.keys()],
  read: (name) => files.get(name),
  write: (name, bytes) => void files.set(name, bytes),
  remove: (name) => void files.delete(name),
}, async () => {});
const csharp = new CSharp();
const services = reactPreview.createServices({} as Game, {} as OwnData<null>);
const builds = createBuilds({ services }, csharp, database.create);

async function checkPages(sources: SourceFiles, { pageChecks, seedSql }: Mission): Promise<TestResult[]> {
  const failed: TestResult[] = [];
  for (const { path, shows, hides = [] } of pageChecks) {
    const fail = (exception: string, message: string, stackTrace = "") =>
      failed.push({ name: `The page ${path}`, crash: { exception, message, stackTrace }, output: "" });
    const response = await csharp.openPage(sources, await database.create(seedSql), path);
    if (response.kind !== "page") {
      if (response.kind === "crashed") {
        fail(response.crash.exception, response.crash.message, response.crash.stackTrace);
      } else {
        fail("Page check", `The page ${path} did not open: ${response.kind}`);
      }
      continue;
    }
    const { text, error } = await services.react.render(sources, response.view, response.data);
    if (error) {
      fail("Page check", error);
      continue;
    }
    for (const part of shows.filter((wanted) => !text.includes(wanted))) {
      fail("Page check", `The page ${path} does not show "${part}"`);
    }
    for (const part of hides.filter((unwanted) => text.includes(unwanted))) {
      fail("Page check", `The page ${path} shows "${part}"`);
    }
  }
  return failed;
}

let longestFreeze = 0;
let lastTick = performance.now();
setInterval(() => {
  const now = performance.now();
  longestFreeze = Math.max(longestFreeze, now - lastTick - 50);
  lastTick = now;
}, 50);

window.compilerPage = {
  start: () => csharp.start(),
  reset: database.reset,
  build: async (sources, only) => csharp.build(sources, await database.service.copy(), only),
  check: (sources) => csharp.check(sources),
  complete: (...place) => csharp.complete(...place),
  describeCall: (...place) => csharp.describeCall(...place),
  findDefinition: (...place) => csharp.findDefinition(...place),
  describeName: (...place) => csharp.describeName(...place),
  search: (...question) => csharp.search(...question),
  moveLimit: (...move) => csharp.moveLimit(...move),
  test: async (sources) => builds.test(sources, await database.service.copy()),
  solves: async (sources, mission) => await builds.solves(sources, mission) && (await builds.testsLimit(sources, mission) || "untested"),
  checkPages,
  review: (before, after, mission) => reviewChange({ csharp, solves: builds.solves, freshDatabase: database.create }, {
    before, after, lines: ownLines(before, after), names: namesIn(mission), failingTests: mission.failingTest?.file ?? "",
  }, mission),
  openPage: async (sources, path) => csharp.openPage(sources, await database.service.copy(), path),
  async showPage(sources, path) {
    const response = await csharp.openPage(sources, await database.service.copy(), path);
    if (response.kind !== "page") {
      throw new Error(`${path} did not open: ${JSON.stringify(response)}`);
    }
    const { text, error } = await services.react.render(sources, response.view, response.data);
    if (error) {
      throw new Error(error);
    }
    return text;
  },
  query: database.service.query,
  longestFreeze: () => longestFreeze,
};
