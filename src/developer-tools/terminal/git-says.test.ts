// SPIKE. Plays git-says.txt in Rash, and compares every answer with what a real Git said to the same commands.
// git-says-branches.txt is the same for branches (PC-11); its first lines tell where those answers come from.

import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import type { SourceFiles } from "../../shared/computer.ts";
import type { Game, OwnData } from "../../shared/parts.ts";
import { createRepository, type GitAnswer } from "../repository.ts";
import { type DeveloperState, newDeveloperState, stagedFiles } from "../state.ts";
import { coworker, secondsNow } from "../story-date.ts";
import { createShell, type ShellTools } from "./shell.ts";

const START: SourceFiles = {
  "A.cs": `class A\n{\n${[..."abcdefgh"].map((name) => `    int ${name};\n`).join("")}}\n`,
  "B.cs": "one\ntwo\nthree\n",
  "tests/T.cs": "class T { }\n",
};
const LONG = Array.from({ length: 120 }, (_, index) => `line ${index}\n`).join("");

const game = {
  getState: () => ({ player: { fullName: "Alex Doe" }, clock: { day: "tuesday", minutes: 9 * 60 }, story: { stage: "work" } }),
  send: () => {},
} as unknown as Game;

/** A day from before branches (PC-11), where everybody pushes to master. */
function oldState(): DeveloperState {
  const { refs: _refs, requests: _requests, ...state } = newDeveloperState();
  return state;
}

async function openShell(start: DeveloperState = oldState()) {
  let state = start;
  const bytes = new Map<string, Uint8Array>();
  const own = {
    getState: () => state,
    setState: (next: DeveloperState) => { state = next; },
    files: { names: () => [...bytes.keys()], read: (name: string) => bytes.get(name), write: (name: string, data: Uint8Array) => void bytes.set(name, data), remove: (name: string) => void bytes.delete(name) },
  } as unknown as OwnData<DeveloperState>;
  const whenReady = async () => {};
  const repository = createRepository({
    game, own, whenReady, onPushed: () => {}, onDeleted: () => {}, ticketOf: () => undefined,
    onBranchPushed: (branch) => { pushed.add(branch); },
  });
  const pushed = new Set<string>();
  const first = await (await repository.git()).commit(START, [], "Start", coworker("sam", secondsNow(game.getState())));
  own.setState({ ...state, files: START, committed: START, branches: { master: first, origin: first, server: first } });
  const tools = {
    repository, whenReady, git: (command: () => Promise<GitAnswer>) => command(), requests: { openFor: (branch: string) => pushed.has(branch) ? { number: 1 } : undefined }, ticketNumber: () => null,
  } as unknown as ShellTools;
  const newShell = () => createShell(game, tools, own.getState, (change) => own.setState({ ...state, ...change }));
  return { own, repository, newShell, shell: newShell() };
}

const storiesIn = (file: string) =>
  readFileSync(new URL(file, import.meta.url), "utf8").split(/^# /m).slice(1).map((story) => [story.split("\n")[0]!, story] as const);

test.each([
  ...storiesIn("git-says.txt").map((story) => [...story, oldState] as const),
  ...storiesIn("git-says-branches.txt").map((story) => [...story, newDeveloperState] as const),
])("%s", async (_title, story, stateOf) => {
  const { repository, shell } = await openShell(stateOf());
  const steps = story.split(/^(?=[$@] )/m).slice(1);
  const answers: string[] = [];
  for (const [index, step] of steps.entries()) {
    const line = step.split("\n")[0]!;
    if (line.startsWith("@")) {
      const [message, ...rest] = line.slice(2).split(" | ").map((part) => part.replace(/^ +| +$/g, ""));
      const files = Object.fromEntries(rest.flatMap((path, at) => at % 2 === 0 ? [[path, rest[at + 1] === "LONG" ? LONG : rest[at + 1]!.replaceAll("\\n", "\n")]] : []));
      await repository.pushByCoworker(stateOf === oldState ? String(index) : `sam-${index}`, "sam", message!, files);
      answers.push(`${line}\n`);
    } else {
      const { text, exitCode } = await shell.run(line.slice(2));
      answers.push(`${line}\n${text.replace(/\u001b\[\d*m/g, "")}[${exitCode}]\n`);
    }
  }
  expect(answers.join("")).toBe(steps.join(""));
});

test("Studio commits every change, also the ones that Rash has not staged", async () => {
  const { own, repository, shell } = await openShell();
  await shell.run("sed -i 's/one/1/' B.cs && git add B.cs && echo new > C.cs");
  expect((await repository.commit("From Studio")).outcome).toBe("committed");
  expect(own.getState()).toMatchObject({ staged: null, committed: { "B.cs": "1\ntwo\nthree\n", "C.cs": "new\n" } });
  expect((await shell.run("git status")).text).toContain("nothing to commit, working directory clean");
});

test("Undo in Studio also takes the file out of the staging area", async () => {
  const { own, repository, shell } = await openShell();
  await shell.run("sed -i 's/one/1/' B.cs && echo new > C.cs && git add .");
  repository.discard("B.cs");
  expect(own.getState().staged).toEqual({ ...START, "C.cs": "new\n" });
  repository.discard("C.cs");
  expect(own.getState().staged).toBeNull();
});

test("a save from before the staging area still works, also in the middle of a merge", async () => {
  const { own, repository, shell } = await openShell();
  const forget = () => {
    const { staged: _staged, ...older } = own.getState();
    own.setState(older);
  };
  forget();
  expect(stagedFiles(own.getState())).toEqual(START);
  await repository.pushByCoworker("sam", "sam", "Zero", { "B.cs": "0\ntwo\nthree\n", "D.cs": "class D { }\n" });
  await shell.run("sed -i 's/one/1/' B.cs && git commit -am One && git pull");
  forget();
  const { text } = await shell.run("git status");
  expect(text).toContain("both modified:   B.cs");
  expect(text).toContain("new file:   D.cs");
  expect((await shell.run("sed -i '/^[<=>]\\{7\\}/d' B.cs && git add B.cs && git commit -m Both && git push")).exitCode).toBe(0);
  expect(own.getState()).toMatchObject({ merge: null, staged: null, files: { "B.cs": "1\n0\ntwo\nthree\n" } });
});

test("a folder without files stays until the next command, and has the time of the story", async () => {
  const { shell } = await openShell();
  await shell.run("mkdir -p docs/old");
  expect((await shell.run("cd docs/old && pwd")).text).toBe("/home/dev/customer-lookup/docs/old\n");
  expect((await shell.run("git status")).text).toContain("nothing to commit");
  expect((await shell.run("echo plan > plan.txt && git add . && git status")).text).toContain("new file:   plan.txt");
  expect((await shell.run("cd ../.. && ls -ld docs docs/old tests")).text).not.toContain("2026");
  await shell.run("git reset && rm docs/old/plan.txt && rmdir docs/old");
  expect((await shell.run("ls docs")).text).toBe("");
});

test("after a reload, the player is in the same folder, unless it is gone", async () => {
  const { own, newShell } = await openShell();
  const reloadIn = (folder: string) => {
    own.setState({ ...own.getState(), terminal: { entries: [], lines: [], folder } });
    return newShell();
  };
  const tests = reloadIn("/home/dev/customer-lookup/tests");
  expect(tests.prompt().path).toBe("~/customer-lookup/tests");
  expect((await tests.run("ls")).text).toBe("T.cs\n");
  expect((await reloadIn("/home/dev/customer-lookup/gone").run("pwd")).text).toBe("/home/dev/customer-lookup\n");
});

test("two commands at the same time run one after the other", async () => {
  const { own, shell } = await openShell();
  await Promise.all([shell.run("sleep 0.05; echo 1 > C.cs"), shell.run("cat C.cs > D.cs")]);
  expect(own.getState().files["D.cs"]).toBe("1\n");
});
