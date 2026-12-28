# Developer tools

**Owner:** step 3 first, because it moves the C# compiler here and needs the first version of every tool. Then the Developer tools session (step 4).

**Covers:** PC-1 to PC-4 for Lanternworks Studio, Rowkeeper, Git and Build Mule, DAY-2, what a right-click offers in these windows (PC-10), and "an infinite loop does not freeze the game" from section 11.

## Receives

- `code/pushed` from its own Git, which starts Build Mule.
- The service `react`, for type errors in `.tsx` files and for a mission's `pageChecks`.
- `game.missions`: the hidden tests and `seedSql` of each mission. `withHiddenTests` in `src/shared/formats/mission.ts` puts the hidden tests in place.
- `game.missions` also holds the starting code and the coworkers' commits. This folder sets both up by itself, so no other folder has to wait for Git.

## Provides

- `Studio`, `Rowkeeper`, `BuildMule` and `Terminal`: the contents of four windows.
- The services `csharp`, `database` and `repository`, described in `src/shared/computer.ts`, and `disk`, described in `src/shared/disk.ts`.
- Events: `code/file-opened`, `code/build-started`, `code/built`, `code/committed`, `code/pushed`, `code/pulled`, `build-mule/started`, `build-mule/finished`, `site/deployed`, `code/reviewed`, `database/queried`.

`site/deployed` decides whether a ticket can be closed. Build Mule sends it after a build that passes, with every mission whose hidden checks pass too.

## May not touch

Every other folder. The desktop, the window frames and the test site belong to Computer.

## Files

| File | What it does |
|---|---|
| `tools.ts` | Puts everything together, once for each game: services, setup, coworkers' commits, the buttons of Studio |
| `state.ts` | What this folder saves, next to Git's objects and the database in `own.files` |
| `set-up.ts` | The bank's history before today, and the first two builds |
| `repository.ts`, `git/` | Commit, push, pull and merge, with real Git objects from isomorphic-git |
| `disk.ts` | The player's files in one place (PC-8): the bank's code from `files`, and everything else from `home` and `folders` |
| `paths.ts` | Folders, file names, and the search in all files |
| `projects.ts` | Reads the solution and its projects, and knows which built files are out of date |
| `builds.ts` | Compiles C# and TypeScript together, and decides whether code solves a mission |
| `build-mule.ts`, `BuildMule.tsx` | The queue, the logs and the deployment. How long a build takes is at the top of `build-mule.ts` |
| `review.ts` | Finds what Marcus will ask about the change that solved a ticket (PPL-7). `compiler/host/CodeReview.cs` reads the C#, and `Coverage.cs` finds lines that no test reaches |
| `studio/` | Lanternworks Studio. `monaco.ts` is the only file that knows Monaco, `MergeScreen.tsx` is the screen for conflicts, `FileTree.tsx` and `SearchPanel.tsx` find files, `visits.ts` remembers the places for Back and Forward, `code-search.ts` decides how to show references and implementations, and `tests-in-code.ts` finds the test under the mouse |
| `csharp/`, `compiler/` | The C# compiler: [docs/compiler.md](../../docs/compiler.md) |
| `database/`, `Rowkeeper.tsx` | SQLite in a background worker |
| `terminal/` | Rash, an optional terminal and still a prototype. `shell.ts` connects the shell from `just-bash` to the game's files, `git-command.ts` and `git-words.ts` answer like a real Git, `mule-command.ts` is the build tool on the command line, `complete.ts` is the Tab key, and `scrollback.ts` says how much of the window is saved |
| `browser-check.ts` | Wrong answers, folders, search, suggestions, endless loops, refused pushes, conflicts, the database, the pause, and the menus of a right-click |

## Good to know

- **A new mission needs no change here.** Its hidden tests, page checks and coworkers' commits come from its folder in `content/`.
- In a new game, `start()` commits the `startingFiles` of the day's three missions, fills the database with its `seedSql`, and sends `site/deployed` with the commit before the last one and `solved: []`. The last commit is the `failingTest` of the easy mission, so Build Mule is red from the start.
- **Studio's tests use the player's own database, and Build Mule uses a new one.** So changing data in Rowkeeper never solves a ticket.
- A build passes only if C# and TypeScript both compile. `solves` in `builds.ts` then runs the hidden tests and the page checks.
- After `site/deployed` with a ticket solved, `review.ts` compares that commit with the code from when the ticket arrived, and sends `code/reviewed`. For that it also runs the tests twice, with the change and with the old C#. It does the same after every later push until the next ticket is solved.
- A coworker's commit is pushed when its `when` is due, only while its mission is open. Build Mule builds it too. [docs/mission-format.md](../../docs/mission-format.md) says why a commit that changes an existing file is due at once.
- Studio saves every change at once. A pull is refused while changes are not committed.
- Every answer from Git (`GitAnswer` in `repository.ts`) can name the button that goes on from there, and the Git panel highlights that button.
- The result of a build keeps a `fingerprint` of its code. When the code changes, Studio says that the result is from before the last change.
- **A run of only some tests is no complete run.** Then `build.skipped` counts the others, `code/built` has `partial`, and `passedCode` in `state.ts` still names the code of the last complete run that passed. Ask `passedCode`, and not `result`, whether the player may commit.
- The code editor has a menu of its own, and `offerMenu` in `studio/monaco.ts` adds to it. Every other place uses `useContextMenu()`.
- The compiler and the database run in workers, which Node does not have. So `index.tsx` gives tests of the rules the services that are "not built yet".
- Rash's text, folder and earlier commands are saved with the day (`terminal` in `state.ts`). Its shell runs as long as the page is open, so variables and files outside of `/home/dev` end with a reload, and when the player turns off the computer.
- `mule` compiles a project together with the projects it refers to. `outputs` in `state.ts` remembers which version of the code each built file came from, so `Build` can skip it. The files in `bin/` only exist in Rash and in Files: Git, Studio and Build Mule never see them.

## Merge conflicts

```
pull ──► conflicts ──► decide each one ──► test ──► commit ──► push
                        (screen or editor)
```

- **Git's marks in the player's file decide what is still open.** The screen (`studio/MergeScreen.tsx`) writes each decision into the file at once, so the player can switch between the screen and the editor at any time. Deleting the marks by hand works as before.
- `merge.decisions` in `state.ts` keeps what was chosen, so that a decision can still be changed after a reload. As soon as the player edits the file outside of the screen, the decisions that no longer fit are forgotten, and the file counts.
- `git/conflicts.ts` reads the marks and has no other job. `studio/merge-progress.ts` decides which step is next, for the screen and the Git panel.

## Left out

**Suggestions for the pages (`.tsx`).** TypeScript runs in the worker of React preview, and the service `react` only offers `check` and `render`. Real suggestions need a third call there and in `src/shared/computer.ts`. For now, the editor suggests words that are already in the same file.
