// SPIKE. Rash, the Rebirthed Again Shell: Bash with another name, whose files, Git, builds and database are the ones that Studio, Build Mule and Rowkeeper use.

import { Bash, defineCommand, InMemoryFs } from "just-bash/browser";
import { describeBuild } from "../../shared/build-text.ts";
import type { SourceFiles } from "../../shared/computer.ts";
import type { Game, OwnData } from "../../shared/parts.ts";
import { countProblems, countTests } from "../builds.ts";
import { foldersAbove } from "../paths.ts";
import { changedFiles, type DeveloperState, stagedFiles } from "../state.ts";
import { describeSeconds, secondsNow } from "../story-date.ts";
import { FIRST_OPEN_FOLDERS } from "../studio/FileTree.tsx";
import type { Tools } from "../tools.ts";
import { type Choice, complete, type Completion, type Names } from "./complete.ts";
import { COMMANDS, createGitCommand } from "./git-command.ts";

const HOME = "/home/dev";
export const REPO = `${HOME}/customer-lookup`;

/** The library calls itself bash in its messages. Only its errors change, never what a command prints from a file. */
const inRash = (stderr: string) => stderr
  .replace(/^bash: too many commands executed.*$/gm, "rash: That loop was never going to end. Somebody had to say it.")
  .replace(/^bash: /gm, "rash: ");

const ok = (stdout: string) => ({ stdout: stdout && !stdout.endsWith("\n") ? `${stdout}\n` : stdout, stderr: "", exitCode: 0 });
const fail = (stderr: string, exitCode = 1) => ({ stdout: "", stderr: stderr.endsWith("\n") ? stderr : `${stderr}\n`, exitCode });

/** What Rash uses of the player's tools. */
export type ShellTools = Pick<Tools, "repository" | "git" | "build" | "database" | "studioState" | "updateStudio" | "whenReady">;

export function createShell(game: Game, tools: ShellTools, state: () => DeveloperState, write: (files: SourceFiles) => void) {
  const fs = new InMemoryFs();
  let cwd = state().terminal?.folder ?? REPO;
  let env: Record<string, string> = {};
  /** The game's files that the shell's copy was made from. */
  let copied: SourceFiles = {};

  /** Everything in the shell's copy of the repository, without the repository itself. */
  const pathsInRepo = () => fs.getAllPaths().filter((path) => path.startsWith(`${REPO}/`));

  /** The game's files are the truth. The shell gets a copy before each command. */
  async function filesIn(): Promise<void> {
    // The game knows only files, so folders without files stay here.
    const before = pathsInRepo();
    const empty = before.filter((path) => !before.some((other) => other.startsWith(`${path}/`)) && !(path.slice(REPO.length + 1) in copied));
    if (await fs.exists(REPO)) {
      await fs.rm(REPO, { recursive: true, force: true });
    }
    await fs.mkdir(REPO, { recursive: true });
    copied = state().files;
    for (const [name, text] of Object.entries(copied)) {
      await fs.writeFile(`${REPO}/${name}`, text);
    }
    for (const folder of empty) {
      await fs.mkdir(folder, { recursive: true });
    }
    const when = new Date(secondsNow(game.getState()) * 1000);
    for (const path of [REPO, ...pathsInRepo()]) {
      await fs.utimes(path, when, when);
    }
  }

  /** What the shell changed goes back, unless the editor changed the files in the meantime. */
  async function filesOut(): Promise<void> {
    const before = copied;
    if (state().files !== before) {
      return; // The editor's version is newer than the shell's copy.
    }
    const now: Record<string, string> = {};
    for (const path of pathsInRepo()) {
      if ((await fs.stat(path)).isFile) {
        now[path.slice(REPO.length + 1)] = await fs.readFile(path);
      }
    }
    const names = new Set([...Object.keys(now), ...Object.keys(before)]);
    if ([...names].some((name) => now[name] !== before[name])) {
      write(now);
      copied = state().files;
    }
  }

  const runGit = createGitCommand({ tools, state, write, repo: REPO });

  /** Git works on the game's files. What the same line changed before it has to arrive first, and Git's changes come back. */
  const git = defineCommand("git", async (args, ctx) => {
    await filesOut();
    const answer = await runGit(args, ctx);
    if (state().files !== copied) {
      await filesIn();
    }
    return answer;
  });

  const mule = defineCommand("mule", async ([command]) => {
    if (command !== "build" && command !== "test") {
      return fail("usage: mule build | mule test");
    }
    await filesOut();
    const build = await tools.build(command === "build" ? "build" : "tests");
    const text = describeBuild(build)
      .replace(/^PASS/gm, "\u001b[32mPASS\u001b[0m").replace(/^FAIL/gm, "\u001b[31mFAIL\u001b[0m");
    const summary = command === "test" && build.outcome !== "did not compile" ? countTests(build) : countProblems(build.diagnostics);
    return { stdout: `${text ? `${text}\n` : ""}${summary}\n`, stderr: "", exitCode: build.outcome === "passed" ? 0 : 1 };
  });

  const rowkeeper = defineCommand("rk", async (args, ctx) => {
    try {
      const { columns, rows } = await tools.database.service.query(args.join(" ") || String(ctx.stdin));
      return ok([columns, ...rows].map((row) => row.map((value) => value ?? "NULL").join("\t")).join("\n"));
    } catch (error) {
      return fail(`rk: ${error instanceof Error ? error.message : String(error)}`);
    }
  });

  const open = defineCommand("open", async ([what = ""], ctx) => {
    await filesOut();
    const file = ctx.fs.resolvePath(ctx.cwd, what).slice(REPO.length + 1);
    if (state().files[file] !== undefined) {
      const { tabs, folders = FIRST_OPEN_FOLDERS } = tools.studioState();
      tools.updateStudio({
        tabs: tabs.includes(file) ? tabs : [...tabs, file], active: file, compared: null, merging: null,
        folders: [...new Set([...folders, ...foldersAbove(file)])],
      });
      game.send({ type: "computer/tool-opened", tool: "studio" });
    } else {
      game.send({ type: "computer/tool-opened", tool: "browser" });
      game.send({ type: "browser/navigated", address: what });
    }
    return ok("");
  });

  /** `rash script.sh` and `rash -c "..."` do what bash does. */
  const rash = defineCommand("rash", async (args, ctx) => args[0] === "--version"
    ? ok("Rash, the Rebirthed Again Shell, version 4.3\nThere is no warranty. There is an apology on page 9 of the manual.")
    : ctx.exec!("bash", { cwd: ctx.cwd, args }));

  const date = defineCommand("date", async () => ok(describeSeconds(secondsNow(game.getState()))));
  const bash = new Bash({ fs, cwd: REPO, customCommands: [git, mule, rowkeeper, open, date, rash] });

  async function prepare(): Promise<void> {
    await tools.whenReady();
    await filesIn();
    if (!await fs.exists(cwd)) {
      cwd = REPO; // After a reload, the shell knows only the folders with the game's files.
    }
  }

  async function run(line: string): Promise<{ text: string; exitCode: number }> {
    await prepare();
    const result = await bash.exec(line, { cwd, env });
    env = result.env;
    cwd = env["PWD"] ?? cwd;
    await filesOut();
    return { text: result.stdout + inRash(result.stderr), exitCode: result.exitCode };
  }

  const pathOf = (folder: string) => fs.resolvePath(cwd, folder.replace(/^~(?=\/)/, HOME));
  let commands: readonly Choice[] | undefined;
  const names: Names = {
    gitCommands: COMMANDS,
    async commands() {
      if (!commands) {
        const { stdout } = await bash.exec("compgen -A command; compgen -A builtin; compgen -k");
        // Without signs such as "[[", and without the library's own "html-to-markdown".
        commands = [...new Set(stdout.split("\n"))].filter((name) => /^[a-z]\w*$/.test(name)).map((name) => ({ name }));
      }
      return commands;
    },
    async filesIn(folder) {
      const path = pathOf(folder);
      if (!await fs.exists(path) || !(await fs.stat(path)).isDirectory) {
        return [];
      }
      return Promise.all((await fs.readdir(path)).map(async (name) => ({ name, folder: (await fs.stat(fs.resolvePath(path, name))).isDirectory })));
    },
    changedIn(folder, command) {
      const { files, committed } = state();
      const staged = stagedFiles(state());
      const path = pathOf(folder);
      const below = changedFiles(command === "reset" ? { files: staged, committed } : { files, committed: staged })
        .map((change) => `${REPO}/${change.path}`).filter((file) => file.startsWith(`${path}/`)).map((file) => file.slice(path.length + 1).split("/"));
      return [...new Map(below.map(([name, ...more]) => [name!, { name: name!, folder: more.length > 0 }])).values()];
    },
  };

  let last: Promise<unknown> = Promise.resolve();
  /** One at a time, also when the player closes the window during a command and opens it again. */
  function inTurn<T>(action: () => Promise<T>): Promise<T> {
    const answer = last.then(action);
    last = answer.catch(() => {});
    return answer;
  }
  return {
    folder: () => cwd,
    prompt: () => ({ path: cwd.replace(HOME, "~"), branch: cwd.startsWith(REPO) ? state().merge ? "master|MERGING" : "master" : null }),
    run: (line: string) => inTurn(() => run(line)),
    /** What the Tab key makes of the line. */
    complete: (line: string, cursor: number): Promise<Completion> => inTurn(async () => {
      await prepare();
      return complete(line, cursor, names);
    }),
  };
}

export type Shell = ReturnType<typeof createShell>;

const allShells = new WeakMap<Game, Shell>();

/** The shell of one running game. Closing its window does not end it. */
export function shellFor(game: Game, tools: ShellTools, own: OwnData<DeveloperState>): Shell {
  let shell = allShells.get(game);
  if (!shell) {
    shell = createShell(game, tools, own.getState, (files) => own.setState({ ...own.getState(), files }));
    allShells.set(game, shell);
  }
  return shell;
}
