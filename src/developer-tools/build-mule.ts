// Build Mule: takes every push, builds and tests it for real, and puts it on the test site if all is well. A branch (PC-11)
// is only built and tested, because the test site gets what is on master.

import { describeCrash, describeDiagnostic } from "../shared/build-text.ts";
import type { BuildOutcome, CommitId, CSharpBuild, SourceFiles } from "../shared/computer.ts";
import type { MissionId } from "../shared/missions.ts";
import type { Game, OwnData } from "../shared/parts.ts";
import { clockPace, TEST_SITE } from "../shared/state.ts";
import { LATEST } from "../shared/time.ts";
import { type Builds, countProblems, countTests, describeProject, printedBy } from "./builds.ts";
import type { CommitInfo } from "./git/objects.ts";
import type { DeveloperState, MuleBuild } from "./state.ts";
import { describeSeconds } from "./story-date.ts";

/** In story minutes. The real build takes a fraction of a second, but nobody would believe a build server that fast. */
const WAITS = 0.15;
const TAKES = 0.9;

interface Finished {
  readonly outcome: BuildOutcome;
  readonly log: string;
  readonly solved: readonly MissionId[];
  /** Right, but without the test that the ticket asks for. */
  readonly untested: readonly MissionId[];
}

const indent = (text: string) => text.replace(/^/gm, "    ");

/** The whole log of one build. */
function writeLog({ number, commit, branch, author, message }: MuleBuild, files: SourceFiles, build: CSharpBuild): string {
  const { outcome, projects = [], diagnostics, tests, reason } = build;
  const lines = [
    `Build #${number}: ${commit.slice(0, 7)} by ${author}`,
    `"${message.split("\n")[0]}"`,
    "",
    "[1/4] Fetch",
    indent(`${Object.keys(files).length} files from the branch ${branch ?? "master"}`),
    indent("Database: a new copy of last night's backup. What you change in Rowkeeper stays on your machine."),
    "",
    "[2/4] Compile",
    ...projects.map((project) => indent(describeProject(project))),
    ...diagnostics.map((diagnostic) => indent(describeDiagnostic(diagnostic))),
    indent(countProblems(diagnostics)),
  ];
  if (outcome !== "did not compile") {
    lines.push("", "[3/4] Test");
    for (const test of tests) {
      lines.push(indent(`${test.crash ? "FAIL" : "PASS"}  ${test.name}`));
      if (test.crash) {
        lines.push(indent(indent(describeCrash(test.crash))));
      }
      const printed = printedBy(test);
      if (printed !== null) {
        lines.push(indent(indent(`printed: ${printed}`)));
      }
    }
    lines.push(indent(reason ?? countTests(build)));
  }
  lines.push("", ...outcome === "passed"
    ? ["[4/4] Deploy", indent(branch ? "Skipped. Only master goes to the test site." : `Now on ${TEST_SITE}`), "", "Result: passed"]
    : ["The rest was skipped, and the test site stays as it is.", "", `Result: ${outcome}`]);
  return lines.join("\n");
}

interface Options {
  readonly game: Game;
  readonly own: OwnData<DeveloperState>;
  readonly builds: Builds;
  freshDatabase(seedSql: string): Promise<Uint8Array>;
  filesAt(commit: CommitId): Promise<SourceFiles>;
}

export function createBuildMule({ game, own, builds, freshDatabase, filesAt }: Options) {
  /** The build that is being worked on. After a reload it starts again, because its result was not saved. */
  let current: { readonly number: number; readonly running: Promise<Finished>; finished?: Finished } | undefined;

  function change(number: number, change: Partial<MuleBuild>): void {
    const state = own.getState();
    own.setState({ ...state, builds: state.builds.map((build) => build.number === number ? { ...build, ...change } : build) });
  }

  const missions = game.getState().today.flatMap((id) => game.missions[id] ? [{ id, mission: game.missions[id] }] : []);

  async function test(build: MuleBuild): Promise<{ files: SourceFiles; result: CSharpBuild; log: string }> {
    const files = await filesAt(build.commit);
    const result = await builds.test(files, await freshDatabase(missions[0]!.mission.seedSql));
    return { files, result, log: writeLog(build, files, result) };
  }

  async function run(build: MuleBuild): Promise<Finished> {
    const { files, result, log } = await test(build);
    const solved: MissionId[] = [];
    const untested: MissionId[] = [];
    if (result.outcome === "passed" && !build.branch) {
      for (const { id, mission } of missions) {
        if (await builds.solves(files, mission)) {
          (await builds.testsLimit(files, mission) ? solved : untested).push(id);
        }
      }
    }
    return { outcome: result.outcome, log, solved, untested };
  }

  function work(build: MuleBuild): void {
    const running = run(build);
    const mine: typeof current = { number: build.number, running };
    current = mine;
    running.then(
      (finished) => { mine.finished = finished; },
      (error: unknown) => {
        // Not the player's fault, such as a compiler that did not download. Try again a little later.
        console.warn("Build Mule could not build.", error);
        change(build.number, { endsAt: Math.min(LATEST, game.getState().clock.minutes + TAKES) });
        setTimeout(() => { current = undefined; }, 5000);
      },
    );
  }

  const about = ({ commit, branch, mission }: MuleBuild) => ({ commit, ...branch && { branch }, ...mission && { mission } });

  function finish(build: MuleBuild, { outcome, log, solved, untested }: Finished): void {
    current = undefined;
    const deployed = outcome === "passed" && !build.branch;
    change(build.number, { status: outcome, log, deployed });
    game.send({ type: "build-mule/finished", ...about(build), outcome });
    if (deployed) {
      game.send({ type: "site/deployed", commit: build.commit, solved, ...untested.length > 0 && { untested } });
    }
  }

  /** Runs several times per second while the clock runs, so builds wait while the game is paused. */
  function tick(): void {
    const build = own.getState().builds.find(({ status }) => status === "waiting" || status === "running");
    const { minutes } = game.getState().clock;
    if (!build || minutes < build.startsAt) {
      return;
    }
    if (build.status === "waiting") {
      change(build.number, { status: "running" });
      work(build);
      game.send({ type: "build-mule/started", ...about(build) });
      return;
    }
    if (current?.number !== build.number) {
      work(build);
    } else if (current.finished && minutes >= build.endsAt) {
      finish(build, current.finished);
    }
  }

  return {
    /** Adds a build for a new commit on the server. Without a branch, it is on master. */
    add({ commit, author, message }: CommitInfo, branch?: string, mission?: MissionId): void {
      const state = own.getState();
      const last = state.builds.at(-1);
      const now = game.getState();
      const pace = clockPace(now);
      const startsAt = Math.min(LATEST, Math.max(now.clock.minutes, last?.endsAt ?? 0) + WAITS * pace);
      const build: MuleBuild = {
        number: (last?.number ?? 0) + 1, commit, ...branch && { branch }, ...mission && { mission }, author: author.name, message, pushed: describeSeconds(author.timestamp),
        startsAt, endsAt: Math.min(LATEST, startsAt + TAKES * pace), status: "waiting", deployed: false, log: null,
      };
      own.setState({ ...state, builds: [...state.builds, build] });
    },

    /**
     * PC-11: finishes every build without the clock, which stands still from the moment when the player goes home. Build
     * Mule worked through the night.
     */
    async finishAll(): Promise<void> {
      const next = () => own.getState().builds.find(({ status }) => status === "waiting" || status === "running");
      for (let build = next(); build; build = next()) {
        const finished = await (current?.number === build.number ? current.running : run(build));
        if (next()?.number === build.number) {
          finish(build, finished);
        }
      }
    },

    /** Writes the logs of builds from before today, by really building them. */
    async writeOldLogs(): Promise<void> {
      for (const build of own.getState().builds.filter(({ status, log }) => log === null && status !== "waiting" && status !== "running")) {
        const { result, log } = await test(build);
        change(build.number, { status: result.outcome, log });
      }
    },

    start(): void {
      game.subscribe(tick);
    },
  };
}
