// Puts the developer tools together: the services for the other folders, and what Studio, Rowkeeper and Build Mule use.

import type { CSharpBuild } from "../shared/computer.ts";
import { useGame, useOwnData } from "../shared/hooks.ts";
import { MISSION_IDS } from "../shared/missions.ts";
import type { Game, OwnData } from "../shared/parts.ts";
import { createBuildMule } from "./build-mule.ts";
import { createBuilds } from "./builds.ts";
import { CSharp } from "./csharp/client.ts";
import { createDatabase } from "./database/client.ts";
import { applyDecisions, type Decisions } from "./git/conflicts.ts";
import { createRepository, type GitAnswer, MERGE_MESSAGE } from "./repository.ts";
import { writeHistory } from "./set-up.ts";
import { type DeveloperState, fingerprint, type StudioResult, type StudioState } from "./state.ts";

function createTools(game: Game, own: OwnData<DeveloperState>) {
  const csharp = new CSharp();
  let setUpDone: () => void;
  const ready = new Promise<void>((resolve) => { setUpDone = resolve; });
  const whenReady = () => ready;
  const update = (change: Partial<DeveloperState>) => own.setState({ ...own.getState(), ...change });
  const updateStudio = (change: Partial<StudioState>) => update({ studio: { ...own.getState().studio, ...change } });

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
  const repository = createRepository({ game, own, whenReady, onPushed: (commit) => mule.add(commit) });
  const mule = createBuildMule({ game, own, builds, freshDatabase, filesAt: repository.service.filesAt });
  const firstMission = () => MISSION_IDS.map((id) => game.missions[id]).find((mission) => mission !== undefined);

  async function setUp(): Promise<void> {
    const mission = firstMission();
    if (!mission) {
      return; // Only in tests: a game without content.
    }
    if (!own.getState().ready) {
      for (const name of own.files.names()) {
        own.files.remove(name); // Left over from a setup that a reload interrupted.
      }
      await database.reset(mission.seedSql);
      const { state, deployed } = await writeHistory(await repository.git(), mission);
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

  /** Pushes every coworker's commit that is due (docs/mission-format.md). */
  function pushCoworkersCommits(): void {
    const state = game.getState();
    const { heard, coworkerPushes } = own.getState();
    for (const id of MISSION_IDS.filter((mission) => state.missions[mission].status === "open")) {
      for (const { folder, author, message, when, files } of game.missions[id]?.coworkerCommits ?? []) {
        const since = heard[id]?.[when.after];
        const name = `${id}/${folder}`;
        if (since !== undefined && state.clock.minutes >= since + when.minutes && !coworkerPushes.includes(name)) {
          void repository.pushByCoworker(name, author, message, files);
        }
      }
    }
  }

  return {
    csharp,
    database,
    repository,
    updateStudio,
    studioState: () => own.getState().studio,
    updateRowkeeper: (rowkeeper: DeveloperState["rowkeeper"]) => update({ rowkeeper }),
    rowkeeperState: () => own.getState().rowkeeper,
    workingFiles: () => own.getState().files,
    whenReady,

    start(): void {
      csharp.start().catch((error: unknown) => console.warn("The C# compiler did not start. The next build tries again.", error));
      setUpOrRetry().catch((error: unknown) => console.error("The developer tools could not be set up.", error));
      mule.start();
      game.listen((event) => {
        switch (event.type) {
          case "mission/started":
          case "mission/problem-seen":
          case "code/committed":
          case "code/pushed": {
            const { missions, clock } = game.getState();
            const { heard } = own.getState();
            const open = "mission" in event ? [event.mission] : MISSION_IDS.filter((id) => missions[id].status === "open");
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

    /** The Build and Run tests buttons. Tests here use the player's own database, unlike in Build Mule. */
    async build(kind: StudioResult["kind"]): Promise<CSharpBuild> {
      await whenReady();
      const { files } = own.getState();
      const build = kind === "build" ? await builds.compile(files) : await builds.test(files, await database.service.copy());
      const broken = build.outcome === "did not compile";
      updateStudio({
        result: { kind, at: game.getState().clock.minutes, build, code: fingerprint(files) },
        panel: broken ? "problems" : kind === "tests" && build.outcome !== "stopped" ? "tests" : "output",
      });
      game.send({ type: "code/built", outcome: build.outcome });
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
        answer = { text: `Git failed: ${error instanceof Error ? error.message : String(error)}`, good: false, next: null, outcome: "failed", before: own.getState().branches };
      }
      const { merge, studio: { message } } = own.getState();
      updateStudio({
        gitSaid: { text: answer.text, good: answer.good, next: answer.next },
        // A new conflict opens its screen. The message is only a start, as Git does it too.
        ...merge && !mergedBefore && { merging: merge.conflicts[0] ?? null, compared: null, message: message || MERGE_MESSAGE },
        ...!merge && { merging: null },
      });
      return answer;
    },

    /** Puts the player's database back to how it was in the morning. */
    async restoreDatabase(): Promise<void> {
      await whenReady();
      await database.reset(firstMission()!.seedSql);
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
