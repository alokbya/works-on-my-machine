import { expect, test } from "vitest";
import type { Game } from "../../shared/parts.ts";
import { withBranch } from "../branches.ts";
import { type DeveloperState, newDeveloperState } from "../state.ts";
import { inColumns } from "./complete.ts";
import { createShell, type ShellTools } from "./shell.ts";

const committed = {
  "README.md": "", "Bank.sln": "", ".gitignore": "", "Notes for Sam.txt": "",
  "src/Bank.Core/Money.cs": "", "src/Bank.Core/Month.cs": "", "src/Bank.Server/Program.cs": "", "tests/Bank.Tests/MoneyTests.cs": "",
};

function openShell(files: Record<string, string> = committed, more: (state: DeveloperState) => Partial<DeveloperState> = () => ({})) {
  let state: DeveloperState = { ...newDeveloperState(), files, committed };
  state = { ...state, ...more(state) };
  const game = { getState: () => ({ player: { fullName: "Alex Doe" }, clock: { day: "tuesday", minutes: 9 * 60 } }) } as unknown as Game;
  return createShell(game, { whenReady: async () => {} } as unknown as ShellTools, () => state, (change) => { state = { ...state, ...change }; });
}

/** "^" is the cursor. */
async function tab(shell: ReturnType<typeof openShell>, text: string) {
  const { line, cursor, choices } = await shell.complete(text.replace("^", ""), text.indexOf("^"));
  return [`${line.slice(0, cursor)}^${line.slice(cursor)}`, ...choices];
}

test.each([
  ["a command", "ech^", "echo ^"],
  ["one of the game's commands", "mul^", "mule ^"],
  ["a command after another one", "cat README.md | gre^", "cat README.md | grep ^"],
  ["a command after then", "if true; then ech^", "if true; then echo ^"],
  ["a file", "cat REA^", "cat README.md ^"],
  ["a file, whatever the capital letters", "cat rea^", "cat README.md ^"],
  ["a folder, ready for the next name", "ls te^", "ls tests/^"],
  ["a file in a folder", "cat src/Bank.Server/^", "cat src/Bank.Server/Program.cs ^"],
  ["a file from another folder", "cat ./src/../REA^", "cat ./src/../README.md ^"],
  ["a file from the home folder", "cat ~/customer-lookup/REA^", "cat ~/customer-lookup/README.md ^"],
  ["a file after an arrow", "echo hi >> REA^", "echo hi >> README.md ^"],
  ["a program by its folder", "src/Bank.Server/P^", "src/Bank.Server/Program.cs ^"],
  ["a name with spaces", "cat Not^", "cat Notes\\ for\\ Sam.txt ^"],
  ["a name with spaces, further on", "cat Notes\\ f^", "cat Notes\\ for\\ Sam.txt ^"],
  ["a name in quotes", 'cat "Notes f^', 'cat "Notes for Sam.txt" ^'],
  ["a hidden file after a dot", "cat .g^", "cat .gitignore ^"],
  ["a word in the middle of the line", "cat REA^ | sort", "cat README.md^ | sort"],
  ["nothing for an unknown name", "cat zebra^", "cat zebra^"],
  ["only folders after cd", "cd B^", "cd B^"],
  ["a Git command", "git sta^", "git status ^"],
  ["a pack command", "pack up^", "pack update ^"],
  ["a package", "pack update ru^", "pack update Rungs ^"],
  ["a version of a package", "pack update Rungs 2^", "pack update Rungs 2.1.0 ^"],
  ["nothing after pack list", "pack list R^", "pack list R^"],
  ["the server and the branch", "git push o^", "git push origin ^"],
  ["the branch", "git push origin ^", "git push origin master ^"],
  ["what mule can do", "mule bu^", "mule build ^"],
  ["a solution for mule", "mule Ba^", "mule Bank.sln ^"],
  ["a target of mule", "mule Bank.sln /t:R^", "mule Bank.sln /t:Rebuild ^"],
  ["a property of mule after a hyphen", "mule Bank.sln -p:Configuration=r^", "mule Bank.sln -p:Configuration=Release ^"],
  ["any file for Git, if none has changed", "git diff REA^", "git diff README.md ^"],
])("Tab completes %s", async (_what, before, after) => {
  expect(await tab(openShell(), before)).toEqual([after]);
});

test("Tab names the possibilities, without hidden files", async () => {
  expect(await tab(openShell(), "ls ^")).toEqual(["ls ^", "Bank.sln", "Notes for Sam.txt", "README.md", "src/", "tests/"]);
  expect(await tab(openShell(), "cd ^")).toEqual(["cd ^", "src/", "tests/"]);
  expect(await tab(openShell(), "mule ^")).toEqual(["mule ^", "Bank.sln", "build", "src/", "test", "tests/"]);
  expect(await tab(openShell(), "mule src/Bank.Core/^")).toEqual(["mule src/Bank.Core/^"]);
  expect(await tab(openShell(), "ls src/b^")).toEqual(["ls src/Bank.^", "Bank.Core/", "Bank.Server/"]);
  expect(await tab(openShell(), "gre^")).toEqual(["grep ^"]);
  expect(await tab(openShell(), "g^")).toEqual(["g^", "getopts", "git", "grep", "gunzip", "gzip"]);
  expect(await tab(openShell(), "cat src/bank.core/m^")).toEqual(["cat src/bank.core/m^"]);
  expect(await tab(openShell(), "cat src/Bank.Core/m^")).toEqual(["cat src/Bank.Core/Mon^", "Money.cs", "Month.cs"]);
});

test("Tab knows the branches", async () => {
  const shell = openShell({ ...committed, "New.cs": "" }, (state) => {
    const all = { ...state, ...withBranch(state, "local", "TP-1041", "1") };
    return withBranch({ ...all, refs: { ...all.refs!, current: "TP-1041" } }, "tracked", "TP-1041", "1");
  });
  expect(shell.prompt().branch).toBe("TP-1041");
  expect(await tab(shell, "git push -u o^")).toEqual(["git push -u origin ^"]);
  expect(await tab(shell, "git push -u origin ^")).toEqual(["git push -u origin TP-1041 ^"]);
  expect(await tab(shell, "git pull origin ^")).toEqual(["git pull origin master ^"]);
  expect(await tab(shell, "git checkout m^")).toEqual(["git checkout master ^"]);
  expect(await tab(shell, "git checkout ^")).toEqual(["git checkout ^", "master", "New.cs", "origin/master", "origin/TP-1041", "TP-1041"]);
  expect(await tab(shell, "git merge origin/m^")).toEqual(["git merge origin/master ^"]);
  expect(await tab(shell, "git branch -d t^")).toEqual(["git branch -d TP-1041 ^"]);
  expect(await tab(shell, "git fet^")).toEqual(["git fetch ^"]);
});

test("on a day from before branches, Tab does not offer them", async () => {
  const shell = openShell(committed, () => ({ refs: undefined }));
  expect(await tab(shell, "git fet^")).toEqual(["git fet^"]);
  expect(await tab(shell, "git checkout mas^")).toEqual(["git checkout mas^"]);
  expect(await tab(shell, "git push origin ^")).toEqual(["git push origin master ^"]);
});

test("Tab offers Git only files that changed", async () => {
  const shell = openShell({ ...committed, "src/Bank.Core/Money.cs": "changed", "New.cs": "" });
  expect(await tab(shell, "git add ^")).toEqual(["git add ^", "New.cs", "src/"]);
  expect(await tab(shell, "git add s^")).toEqual(["git add src/^"]);
  expect(await tab(shell, "git add src/^")).toEqual(["git add src/Bank.Core/^"]);
  expect(await tab(shell, "git add src/Bank.Core/^")).toEqual(["git add src/Bank.Core/Money.cs ^"]);
  await shell.run("cd src/Bank.Core");
  expect(await tab(shell, "git add M^")).toEqual(["git add Money.cs ^"]);
  expect(await tab(shell, "git add ../../N^")).toEqual(["git add ../../New.cs ^"]);
});

test("Tab knows the folder that the player is in, and files that a command made", async () => {
  const shell = openShell();
  await shell.run("cd src/Bank.Server && echo hello > notes.txt && mkdir empty");
  expect(await tab(shell, "cat n^")).toEqual(["cat notes.txt ^"]);
  expect(await tab(shell, "cd e^")).toEqual(["cd empty/^"]);
  expect(await tab(shell, "cat ../Bank.Core/Mone^")).toEqual(["cat ../Bank.Core/Money.cs ^"]);
});

test("the list has columns, read from top to bottom", () => {
  expect(inColumns(["a", "b", "ccc", "d", "e"], 12)).toBe("a    d\nb    e\nccc\n");
});
