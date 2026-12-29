// SPIKE. Rash, the Rebirthed Again Shell: Bash with another name, whose files, Git, builds and database are the ones that Studio, Build Mule and Rowkeeper use.

import { Bash, defineCommand, InMemoryFs } from "just-bash/browser";
import { type DiskContents, HOME, programFor, REPO_FOLDER } from "../../shared/disk.ts";
import type { Game, OwnData } from "../../shared/parts.ts";
import { contentsOf, type DiskState, fitsOnDisk, toState } from "../disk.ts";
import { changedFiles, type DeveloperState, stagedFiles } from "../state.ts";
import { describeSeconds, secondsNow } from "../story-date.ts";
import { branchesIn, currentBranch } from "../branches.ts";
import type { Tools } from "../tools.ts";
import { type Choice, complete, type Completion, type Names } from "./complete.ts";
import { commandsIn, createGitCommand } from "./git-command.ts";
import { createHitchCommand } from "./hitch-command.ts";
import { createMuleCommand } from "./mule-command.ts";
import { createPackCommand } from "./pack-command.ts";

export const REPO = `${HOME}/${REPO_FOLDER}`;

/** The library calls itself bash in its messages. Only its errors change, never what a command prints from a file. */
const inRash = (stderr: string) => stderr
  .replace(/^bash: too many commands executed.*$/gm, "rash: That loop was never going to end. Somebody had to say it.")
  .replace(/^bash: /gm, "rash: ");

const ok = (stdout: string) => ({ stdout: stdout && !stdout.endsWith("\n") ? `${stdout}\n` : stdout, stderr: "", exitCode: 0 });
const fail = (stderr: string, exitCode = 1) => ({ stdout: "", stderr: stderr.endsWith("\n") ? stderr : `${stderr}\n`, exitCode });

/** What `cat` shows of a file that the build made. */
const COMPILED = "MZ\u0090 This program cannot be run in DOS mode. It has tried.\n";

/** What Rash uses of the player's tools. */
export type ShellTools = Pick<Tools, "repository" | "requests" | "reviews" | "ticketNumber" | "git" | "build" | "compileOrTest" | "keepOutputs" | "database" | "whenReady">;

export function createShell(game: Game, tools: ShellTools, state: () => DeveloperState, update: (change: Partial<DiskState>) => void) {
  const fs = new InMemoryFs();
  let cwd = state().terminal?.folder ?? REPO;
  let env: Record<string, string> = { HOME };
  /** The shell's copy of the home folder, as it was when the game and the shell last agreed. */
  let copied: DiskContents = { files: {}, folders: [] };
  let source: DiskState = { files: {} };
  let isFull = false;

  const inHome = (path: string) => `${HOME}/${path}`;
  const storyTime = () => new Date(secondsNow(game.getState()) * 1000);
  const isSame = (one: DiskContents["files"], other: DiskContents["files"]) => Object.keys({ ...one, ...other }).every((path) => one[path] === other[path]);

  /** The game's files are the truth. Before each command, the shell gets what has changed. */
  async function filesIn(): Promise<void> {
    source = state();
    const next = contentsOf(source);
    for (const path of [...Object.keys(copied.files), ...copied.folders].filter((old) => !Object.hasOwn(next.files, old) && !next.folders.includes(old))) {
      await fs.rm(inHome(path), { recursive: true, force: true });
    }
    const written = next.folders.filter((folder) => !copied.folders.includes(folder));
    for (const folder of written) {
      await fs.mkdir(inHome(folder), { recursive: true });
    }
    for (const [path, text] of Object.entries(next.files)) {
      if (!Object.hasOwn(copied.files, path) || copied.files[path] !== text) {
        await fs.writeFile(inHome(path), text ?? COMPILED);
        written.push(path);
      }
    }
    for (const path of written) {
      await fs.utimes(inHome(path), storyTime(), storyTime());
    }
    copied = next;
  }

  /** The home folder as the shell has it now. Everything that the last command touched gets the story's time. */
  async function readHome(): Promise<DiskContents> {
    const files: Record<string, string | null> = {};
    const folders: string[] = [];
    for (const full of fs.getAllPaths().filter((path) => path.startsWith(`${HOME}/`))) {
      const path = full.slice(HOME.length + 1);
      const about = await fs.stat(full).catch(() => null); // A link to nowhere.
      if (about?.isDirectory) {
        folders.push(path);
      } else if (about) {
        const text = await fs.readFile(full);
        files[path] = text === COMPILED && copied.files[path] === null ? null : text;
      }
      if (about && about.mtime > storyTime()) {
        await fs.utimes(full, storyTime(), storyTime());
      }
    }
    return { files, folders: folders.sort() };
  }

  /** What the shell changed goes back, unless another window changed the same files in the meantime. */
  async function filesOut(): Promise<void> {
    const [before, now] = [copied, await readHome()];
    const current = state();
    const next = toState(now.files, now.folders, current);
    const change: { -readonly [Key in keyof DiskState]?: DiskState[Key] } = {};
    if (current.files === source.files && !isSame(next.files, source.files)) {
      change.files = next.files;
    }
    if (current.home === source.home && !isSame(next.home, source.home ?? {})) {
      if (fitsOnDisk(next.home)) {
        change.home = next.home;
      } else {
        isFull = true; // The next command starts with the files from before this one.
      }
    }
    const deleted = Object.keys(before.files).filter((path) => before.files[path] === null && !Object.hasOwn(now.files, path));
    if (deleted.length > 0) {
      change.outputs = next.outputs;
    }
    if (current.folders === source.folders && now.folders.join("\n") !== contentsOf({ ...current, ...change }).folders.join("\n")) {
      change.folders = next.folders;
    }
    if (Object.keys(change).length > 0) {
      update(change);
    }
    copied = now;
    source = state();
  }

  const runGit = createGitCommand({ tools, state, isLate: () => game.getState().story.stage === "late", write: (files) => update({ files }), repo: REPO });

  /** Git works on the game's files. What the same line changed before it has to arrive first, and Git's changes come back. */
  const git = defineCommand("git", async (args, ctx) => {
    await filesOut();
    const answer = await runGit(args, ctx);
    await filesIn();
    return answer;
  });

  const runMule = createMuleCommand({ game, tools, state });

  /** Builds the game's files. What it makes, or cleans up, is in the folders for the rest of the line. */
  const mule = defineCommand("mule", async (args, ctx) => {
    await filesOut();
    const answer = await runMule(args, (name) => {
      const path = `${ctx.fs.resolvePath(ctx.cwd, name)}/`;
      return path.startsWith(`${REPO}/`) ? path.slice(REPO.length + 1, -1) : null;
    });
    await filesIn();
    return answer;
  });

  const runHitch = createHitchCommand({ game, tools, state });
  const hitch = defineCommand("hitch", (args, ctx) => runHitch(args, ctx));

  const runPack = createPackCommand({ files: () => state().files, write: (files) => update({ files }) });

  /** Changes the game's files. The rest of the line, such as `&& mule test`, has them already. */
  const pack = defineCommand("pack", async (args, ctx) => {
    await filesOut();
    const answer = runPack(args, `${ctx.cwd}/`.startsWith(`${REPO}/`));
    await filesIn();
    return answer;
  });

  const rowkeeper = defineCommand("rk", async (args, ctx) => {
    try {
      const { columns, rows } = await tools.database.service.query(args.join(" ") || String(ctx.stdin));
      return ok([columns, ...rows].map((row) => row.map((value) => value ?? "NULL").join("\t")).join("\n"));
    } catch (error) {
      return fail(`rk: ${error instanceof Error ? error.message : String(error)}`);
    }
  });

  /** A file or a folder gets the program that Files would choose. Anything else is an address for the browser. */
  const open = defineCommand("open", async ([what = "."], ctx) => {
    await filesOut();
    const full = ctx.fs.resolvePath(ctx.cwd, what);
    if (!await ctx.fs.exists(full)) {
      game.send({ type: "computer/tool-opened", tool: "browser" });
      game.send({ type: "browser/navigated", address: what });
      return ok("");
    }
    if (full !== HOME && !full.startsWith(`${HOME}/`)) {
      return fail(`open: ${what}: only files in ${HOME} have a program`);
    }
    const path = full.slice(HOME.length + 1);
    if (programFor(contentsOf(state()), path) === null) {
      return fail(`open: ${what}: this is a compiled program, and nothing here can read it`);
    }
    game.send({ type: "disk/opened", path });
    return ok("");
  });

  /** `rash script.sh` and `rash -c "..."` do what bash does. */
  const rash = defineCommand("rash", async (args, ctx) => args[0] === "--version"
    ? ok("Rash, the Rebirthed Again Shell, version 4.3\nThere is no warranty. There is an apology on page 9 of the manual.")
    : ctx.exec!("bash", { cwd: ctx.cwd, args }));

  const date = defineCommand("date", async () => ok(describeSeconds(secondsNow(game.getState()))));
  const bash = new Bash({ fs, cwd: REPO, customCommands: [git, mule, pack, hitch, rowkeeper, open, date, rash] });

  async function prepare(): Promise<void> {
    await tools.whenReady();
    await filesIn();
    if (!await fs.exists(cwd)) {
      cwd = REPO; // Another window can remove the folder, and a reload removes everything outside of the home folder.
    }
  }

  async function run(line: string): Promise<{ text: string; exitCode: number }> {
    await prepare();
    const result = await bash.exec(line, { cwd, env });
    env = result.env;
    cwd = env["PWD"] ?? cwd;
    await filesOut();
    const full = isFull ? "rash: The disk is full. Nothing outside of customer-lookup was saved.\n" : "";
    isFull = false;
    return { text: result.stdout + inRash(result.stderr) + full, exitCode: full ? 1 : result.exitCode };
  }

  const pathOf = (folder: string) => fs.resolvePath(cwd, folder.replace(/^~(?=\/)/, HOME));
  let commands: readonly Choice[] | undefined;
  const names: Names = {
    gitCommands: () => commandsIn(state()),
    branch: () => currentBranch(state()),
    requests: () => [...state().requests?.map(({ number }) => String(number)) ?? [], ...tools.reviews.all().map(({ request }) => String(request.number))],
    tickets: () => game.getState().today.flatMap((id) => {
      const progress = game.getState().missions[id];
      return progress.status === "open" && !progress.closedEarly ? game.missions[id]?.ticket.number ?? [] : [];
    }),
    branches: () => state().refs ? [...branchesIn(state(), "local").map(([name]) => name), ...branchesIn(state(), "tracked").map(([name]) => `origin/${name}`)] : [],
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
    prompt: () => ({ path: cwd.replace(HOME, "~"), branch: cwd.startsWith(REPO) ? `${currentBranch(state())}${state().merge ? "|MERGING" : ""}` : null }),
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

/** The shell of one running game. Closing its window does not end it, but turning off the computer does. */
export function shellFor(game: Game, tools: ShellTools, own: OwnData<DeveloperState>): Shell {
  let shell = allShells.get(game);
  if (!shell) {
    shell = createShell(game, tools, own.getState, (change) => own.setState({ ...own.getState(), ...change }));
    allShells.set(game, shell);
    const stop = game.listen(({ type }) => {
      if (type === "power/off" || type === "power/starting" || type === "computer/crashed") {
        allShells.delete(game);
        stop();
      }
    });
  }
  return shell;
}
