// Gives checks/compiler/check.ts the game's own C# compiler and database, without the rest of the game.

import { CSharp } from "../../src/developer-tools/csharp/client.ts";
import { createDatabase } from "../../src/developer-tools/database/client.ts";
import type { CSharpBuild, QueryResult, SiteResponse, SourceFiles } from "../../src/shared/computer.ts";

export interface CompilerPage {
  start(): Promise<void>;
  /** Fills the page's database again. */
  reset(seedSql: string): Promise<void>;
  build(files: SourceFiles): Promise<CSharpBuild>;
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
  openPage: async (sources, path) => csharp.openPage(sources, await database.service.copy(), path),
  query: database.service.query,
  longestFreeze: () => longestFreeze,
};
