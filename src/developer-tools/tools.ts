// Puts the developer tools together: the services for the other folders, and what Studio, Rowkeeper and Build Mule use.

import type { CSharpBuild, SourceFiles } from "../shared/computer.ts";
import type { MissionId } from "../shared/missions.ts";
import { isInside, programFor, REPO_FOLDER } from "../shared/disk.ts";
import { useGame, useOwnData } from "../shared/hooks.ts";
import type { Game, OwnData } from "../shared/parts.ts";
import { currentMission } from "../shared/state.ts";
import { createBuildMule } from "./build-mule.ts";
import { createBuilds } from "./builds.ts";
import { createReviews } from "./coworker-requests.ts";
import { CSharp } from "./csharp/client.ts";
import { createDatabase } from "./database/client.ts";
import { applyDecisions, type Decisions } from "./git/conflicts.ts";
import { createDisk } from "./disk.ts";
import { foldersAbove } from "./paths.ts";
import { createPullRequests } from "./pull-requests.ts";
import { createReviewer } from "./review.ts";
import { createRepository, type GitAnswer, MERGE_MESSAGE } from "./repository.ts";
import { outputOf, type Project, projectsIn, versionOf } from "./projects.ts";
import { writeHistory } from "./set-up.ts";
import { changedFiles, type DeveloperState, fingerprint, FIRST_OPEN_FOLDERS, NEW_TERMINAL, passedCode, type StudioResult, type StudioState } from "./state.ts";

function createTools(game: Game, own: OwnData<DeveloperState>) {
  const csharp = new CSharp();
  let setUpDone: () => void;
  const ready = new Promise<void>((resolve) => { setUpDone = resolve; });
  const whenReady = () => ready;
  const update = (change: Partial<DeveloperState>) => own.setState({ ...own.getState(), ...change });
  const updateStudio = (change: Partial<StudioState>) => update({ studio: { ...own.getState().studio, ...change } });

  const disk = createDisk(own);
  const database = createDatabase(own.files, whenReady);
  const databases = new Map<string, Promise<Uint8Array>>();
  /** A database as it was at the start of the day. */
  function freshDatabase(seedSql: string): Promise<Uint8Array> {
    let bytes = databases.get(seedSql);
    if (!bytes) {
      bytes = database.create(seedSql);
      databases.set(seedSql, bytes);
      bytes.catch(() => databases.delete(seedSql));
    }
    return bytes;
  }

  const builds = createBuilds(game, csharp, freshDatabase);
  const repository = createRepository({
    game, own, whenReady,
    onPushed: (...news) => mule.add(...news),
    onBranchPushed: (...news) => requests.pushed(...news),
    onDeleted(branch) {
      const request = requests.openFor(branch);
      if (request) {
        requests.close(request.number); // Nobody can merge what is gone.
      }
    },
    ticketOf: (branch) => requests.ticketOf(branch),
  });
  const mule = createBuildMule({ game, own, builds, freshDatabase, filesAt: repository.service.filesAt });

  const reviewer = createReviewer({ game, own, csharp, solves: builds.solves, freshDatabase, repository, whenReady });
  const requests = createPullRequests({
    game, own, repository, whenReady,
    onPushed: (commit, mission) => mule.add(commit, undefined, mission),
    onChanged: reviewer.addRequest,
    finishBuilds: mule.finishAll,
  });

  const reviews = createReviews({ game, own });

  const keepOutputs = (outputs: NonNullable<DeveloperState["outputs"]>) => update({ outputs });

  /**
   * Compiles the code, and runs its tests with the player's own database, unlike Build Mule. Remembers which of the
   * projects in `scope` are built now. `withPages`: checks the TypeScript too. `only`: runs just these tests.
   */
  async function compileOrTest(
    kind: StudioResult["kind"], configuration: string, scope: readonly Project[], withPages: boolean, only: readonly string[] = [],
  ): Promise<CSharpBuild> {
    await whenReady();
    const { files } = own.getState();
    const compiler = withPages ? { compile: builds.compile, test: builds.test } : { compile: (code: SourceFiles) => csharp.compile(code), test: (code: SourceFiles, data: Uint8Array) => csharp.build(code, data, only) };
    const build = kind === "build" ? await compiler.compile(files) : await compiler.test(files, await database.service.copy(), only);
    const all = projectsIn(files);
    const finished = scope.filter(({ output }) => build.projects?.includes(output));
    if (finished.length > 0) {
      keepOutputs({ ...own.getState().outputs, ...Object.fromEntries(finished.map((project) => [outputOf(project, configuration), versionOf(files, project, all)])) });
    }
    return build;
  }

  async function setUp(): Promise<void> {
    const missions = game.getState().today.flatMap((id) => game.missions[id] ?? []);
    if (missions.length === 0) {
      return; // Only in tests: a game without content.
    }
    if (!own.getState().ready) {
      for (const name of own.files.names()) {
        own.files.remove(name); // Left over from a setup that a reload interrupted.
      }
      await database.reset(missions[0]!.seedSql);
      const { state, deployed } = await writeHistory(await repository.git(), missions);
      update({ ...state, ready: true });
      game.send({ type: "site/deployed", commit: deployed, solved: [] });
    }
    setUpDone();
    mule.writeOldLogs().catch((error: unknown) => console.warn("Old builds have no log yet. The next start of the game tries again.", error));
  }

  /** Tries more than once, because nothing works without the bank's code. A download can fail, or the computer can sleep. */
  async function setUpOrRetry(triesLeft = 5): Promise<void> {
    try {
      await setUp();
    } catch (error) {
      if (triesLeft === 0) {
        throw error;
      }
      console.warn("The developer tools could not be set up. Trying again.", error);
      await new Promise((resolve) => setTimeout(resolve, 2000));
      await setUpOrRetry(triesLeft - 1);
    }
  }

  /**
   * Whether the player has not committed anything yet that a coworker's change could meet (PC-11). A new branch begins at
   * the newest master. So a coworker who was faster than the player's first commit could never cause a conflict.
   */
  function isTooEarly(id: MissionId, changes: SourceFiles): boolean {
    const { files, heard, refs } = own.getState();
    return refs !== undefined && heard[id]?.["code/committed"] === undefined && Object.keys(changes).some((path) => path in files);
  }

  /** Pushes every coworker's commit that is due (docs/mission-format.md). */
  function pushCoworkersCommits(): void {
    const state = game.getState();
    const { heard, coworkerPushes } = own.getState();
    for (const id of state.today.filter((mission) => state.missions[mission].status === "open")) {
      for (const { folder, author, message, when, files } of game.missions[id]?.coworkerCommits ?? []) {
        const since = heard[id]?.[when.after];
        const name = `${id}/${folder}`;
        if (since !== undefined && state.clock.minutes >= since + when.minutes && !coworkerPushes.includes(name) && !isTooEarly(id, files)) {
          void repository.pushByCoworker(name, author, message, files);
        }
      }
    }
  }

  /** Shows a file of the bank's code in Studio. */
  function showInStudio(path: string): void {
    const { tabs, folders = FIRST_OPEN_FOLDERS } = own.getState().studio;
    updateStudio({
      tabs: tabs.includes(path) ? tabs : [...tabs, path], active: path, compared: null, merging: null,
      folders: [...new Set([...folders, ...foldersAbove(path)])],
    });
    game.send({ type: "computer/tool-opened", tool: "studio" });
  }

  return {
    csharp,
    database,
    repository,
    requests,
    reviews,
    disk,
    updateStudio,
    studioState: () => own.getState().studio,
    updateRowkeeper: (rowkeeper: DeveloperState["rowkeeper"]) => update({ rowkeeper }),
    rowkeeperState: () => own.getState().rowkeeper,
    workingFiles: () => own.getState().files,

    /** PC-11: what a new branch should be called: the number of the ticket that the player works on. */
    ticketNumber(): string | null {
      const open = currentMission(game.getState());
      return open ? game.missions[open]?.ticket.number ?? null : null;
    },

    whenReady,
    keepOutputs,
    compileOrTest,

    start(): void {
      csharp.start().catch((error: unknown) => console.warn("The C# compiler did not start. The next build tries again.", error));
      setUpOrRetry().catch((error: unknown) => console.error("The developer tools could not be set up.", error));
      mule.start();
      requests.start();
      reviewer.start();
      game.listen((event) => {
        switch (event.type) {
          case "mission/started":
          case "mission/problem-seen":
          case "code/committed":
          case "code/pushed": {
            const { today, missions, clock } = game.getState();
            const { heard } = own.getState();
            const open = event.mission ? [event.mission] : today.filter((id) => missions[id].status === "open");
            const news = open.filter((id) => heard[id]?.[event.type] === undefined);
            if (news.length > 0) {
              update({ heard: { ...heard, ...Object.fromEntries(news.map((id) => [id, { ...heard[id], [event.type]: clock.minutes }])) } });
            }
            pushCoworkersCommits();
            break;
          }
          case "clock/minute-passed":
            pushCoworkersCommits();
            break;
          case "disk/opened":
            if (event.inRash) {
              const { terminal = NEW_TERMINAL } = own.getState();
              update({ terminal: { ...terminal, goTo: event.path } });
              game.send({ type: "computer/tool-opened", tool: "terminal" });
            } else if (programFor(disk.contents(), event.path) === "studio" && isInside(event.path, REPO_FOLDER)) {
              showInStudio(event.path.slice(REPO_FOLDER.length + 1));
            }
            break;
        }
      });
    },

    edit(path: string, text: string): void {
      const { files } = own.getState();
      if (files[path] !== text) {
        update({ files: { ...files, [path]: text } });
      }
    },

    /** Writes what the player decided on the screen for conflicts into the file. */
    decide(path: string, decisions: Decisions): void {
      const { files, merge } = own.getState();
      if (merge) {
        update({ files: { ...files, [path]: applyDecisions(decisions) }, merge: { ...merge, decisions: { ...merge.decisions, [path]: decisions } } });
      }
    },

    /** The Build and Run tests buttons, one test alone, and Rash when it builds the whole solution. */
    async build(kind: StudioResult["kind"], configuration = "Debug", only: readonly string[] = []): Promise<CSharpBuild> {
      await whenReady();
      const { files } = own.getState();
      game.send({ type: "code/build-started" });
      const build = await compileOrTest(kind, configuration, projectsIn(files), true, only);
      const broken = build.outcome === "did not compile";
      const code = fingerprint(files);
      updateStudio({
        result: { kind, at: game.getState().clock.minutes, build, code, ...only.length > 0 && { only } },
        passed: build.outcome !== "passed" ? null : build.skipped ? passedCode(own.getState().studio) : code,
        panel: broken ? "problems" : kind === "tests" && build.outcome !== "stopped" ? "tests" : "output",
      });
      game.send({ type: "code/built", outcome: build.outcome, unchanged: changedFiles({ ...own.getState(), files }).length === 0, ...build.skipped && { partial: true } });
      return build;
    },

    /** Runs a Git command and keeps what it said on the screen. */
    async git(command: () => Promise<GitAnswer>): Promise<GitAnswer> {
      const mergedBefore = own.getState().merge !== null;
      let answer: GitAnswer;
      try {
        answer = await command();
      } catch (error) {
        console.error(error);
        answer = { text: `Git failed: ${error instanceof Error ? error.message : String(error)}`, good: false, next: null, outcome: "failed", before: own.getState() };
      }
      const { merge, studio: { message } } = own.getState();
      updateStudio({
        gitSaid: { text: answer.text, good: answer.good, next: answer.next },
        // A new conflict opens its screen. The message is only a start, as Git does it too.
        ...merge && !mergedBefore && { merging: merge.conflicts[0] ?? null, compared: null, message: message || (merge.message ?? MERGE_MESSAGE) },
        ...!merge && { merging: null },
      });
      return answer;
    },

    /** Puts the player's database back to how it was in the morning. */
    async restoreDatabase(): Promise<void> {
      await whenReady();
      await database.reset(game.missions[game.getState().today[0]!]!.seedSql);
    },
  };
}

export type Tools = ReturnType<typeof createTools>;

const allTools = new WeakMap<Game, Tools>();

/** The tools of one running game. They exist once, however many windows use them. */
export function toolsFor(game: Game, own: OwnData<DeveloperState>): Tools {
  let tools = allTools.get(game);
  if (!tools) {
    tools = createTools(game, own);
    allTools.set(game, tools);
  }
  return tools;
}

/** For the components of this folder. */
export function useTools(): readonly [DeveloperState, Tools] {
  const [state, own] = useOwnData<DeveloperState>("developer-tools");
  return [state, toolsFor(useGame(), own)];
}
