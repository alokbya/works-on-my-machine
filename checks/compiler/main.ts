// Gives checks/compiler/check.ts the game's own compilers and database, without the rest of the game.

import { createBuilds } from "../../src/developer-tools/builds.ts";
import { CSharp } from "../../src/developer-tools/csharp/client.ts";
import { createDatabase } from "../../src/developer-tools/database/client.ts";
import { reactPreview } from "../../src/react-preview/index.tsx";
import type { CSharpBuild, Diagnostic, QueryResult, SiteResponse, SourceFiles } from "../../src/shared/computer.ts";
import type { Mission } from "../../src/shared/formats/mission.ts";
import type { Game, OwnData } from "../../src/shared/parts.ts";

export interface CompilerPage {
  start(): Promise<void>;
  /** Fills the page's database again. */
  reset(seedSql: string): Promise<void>;
  build(files: SourceFiles): Promise<CSharpBuild>;
  /** The mistakes that Studio underlines while the player types. */
  check(files: SourceFiles): Promise<readonly Diagnostic[]>;
  /** What Studio suggests at a place, and the call around that place. */
  complete: CSharp["complete"];
  describeCall: CSharp["describeCall"];
  /** What Build Mule does first: compiles C# and TypeScript, and runs the tests that the player can see. */
  test(files: SourceFiles): Promise<CSharpBuild>;
  /** What Build Mule does next, to decide whether the ticket can be closed. */
  solves(files: SourceFiles, mission: Mission): Promise<boolean>;
  openPage(files: SourceFiles, path: string): Promise<SiteResponse>;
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
  build: async (sources) => csharp.build(sources, await database.service.copy()),
  check: (sources) => csharp.check(sources),
  complete: (...place) => csharp.complete(...place),
  describeCall: (...place) => csharp.describeCall(...place),
  test: async (sources) => builds.test(sources, await database.service.copy()),
  solves: builds.solves,
  openPage: async (sources, path) => csharp.openPage(sources, await database.service.copy(), path),
  query: database.service.query,
  longestFreeze: () => longestFreeze,
};
