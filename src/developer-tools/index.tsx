import { lazy, Suspense } from "react";
import type { CSharpCompiler, Repository } from "../shared/computer.ts";
import { notBuiltYet } from "../shared/not-built.ts";
import type { DeveloperToolsPart } from "../shared/parts.ts";
import { BuildMule } from "./BuildMule.tsx";
import { createDisk } from "./disk.ts";
import { PullRequests } from "./requests/PullRequests.tsx";
import { Rowkeeper } from "./Rowkeeper.tsx";
import { type DeveloperState, newDeveloperState } from "./state.ts";
import { workFeed } from "./work-feed.ts";
import { toolsFor } from "./tools.ts";

/** Tests of the rules run without a browser. The compiler and the database cannot run there. */
const hasWorkers = typeof Worker !== "undefined";

/** Monaco is large, so it loads when the player opens Studio for the first time. */
const LazyStudio = lazy(() => import("./studio/Studio.tsx"));

const LazyTerminal = lazy(() => import("./terminal/Terminal.tsx"));

export const developerTools: DeveloperToolsPart<DeveloperState> = {
  id: "developer-tools",
  stateVersion: 3,
  newState: newDeveloperState,
  createServices(game, own) {
    if (!hasWorkers) {
      return {
        csharp: notBuiltYet<CSharpCompiler>("csharp", { start: async () => {} }),
        database: notBuiltYet("database"),
        repository: notBuiltYet<Repository>("repository", {work:workFeed(own)}),
        disk: createDisk(own),
      };
    }
    const { csharp, database, repository, disk } = toolsFor(game, own);
    return { csharp, database: database.service, repository: { ...repository.service, work: workFeed(own) }, disk };
  },
  start(game, own) {
    if (hasWorkers) {
      toolsFor(game, own).start();
    }
  },
  Studio: () => <Suspense fallback={<p>Lanternworks Studio is starting…</p>}><LazyStudio /></Suspense>,
  Rowkeeper,
  BuildMule,
  PullRequests,
  Terminal: () => <Suspense fallback={<p>Rash is starting…</p>}><LazyTerminal /></Suspense>,
};
