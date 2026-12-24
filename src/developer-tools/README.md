# Developer tools

**Owner:** step 3 first, because it moves the C# compiler here and needs the first version of every tool. Then the Developer tools session (step 4).

**Covers:** PC-1 to PC-4 for Lanternworks Studio, Rowkeeper, Git and Build Mule, DAY-2, and "an infinite loop does not freeze the game" from section 11.

## Receives

- `code/pushed` from its own Git, which starts Build Mule.
- The service `react`, for type errors in `.tsx` files and for a mission's `pageChecks`.
- `game.missions`: the hidden tests and `seedSql` of each mission. `withHiddenTests` in `src/shared/formats/mission.ts` puts the hidden tests in place.
- `game.missions` also holds the starting code and the coworkers' commits. This folder sets both up by itself, so no other folder has to wait for Git.

## Provides

- `Studio`, `Rowkeeper` and `BuildMule`: the contents of three windows.
- The services `csharp`, `database` and `repository`, described in `src/shared/computer.ts`.
- Events: `code/file-opened`, `code/built`, `code/committed`, `code/pushed`, `code/pulled`, `build-mule/started`, `build-mule/finished`, `site/deployed`, `database/queried`.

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
| `builds.ts` | Compiles C# and TypeScript together, and decides whether code solves a mission |
| `build-mule.ts`, `BuildMule.tsx` | The queue, the logs and the deployment. How long a build takes is at the top of `build-mule.ts` |
| `studio/` | Lanternworks Studio. `monaco.ts` is the only file that knows Monaco |
| `csharp/`, `compiler/` | The C# compiler: [docs/compiler.md](../../docs/compiler.md) |
| `database/`, `Rowkeeper.tsx` | SQLite in a background worker |
| `browser-check.ts` | Wrong answers, endless loops, refused pushes, conflicts, the database and the pause |

## Good to know

- **A new mission needs no change here.** Its hidden tests, page checks and coworkers' commits come from its folder in `content/`.
- In a new game, `start()` commits the `startingFiles` of the first mission, fills the database with its `seedSql`, and sends `site/deployed` with the commit before the last one and `solved: []`. The last commit is Gwen's failing test, so Build Mule is red from the start.
- **Studio's tests use the player's own database, and Build Mule uses a new one.** So changing data in Rowkeeper never solves a ticket.
- A build passes only if C# and TypeScript both compile. `solves` in `builds.ts` then runs the hidden tests and the page checks.
- A coworker's commit is pushed when its `when` is due, only while its mission is open. Build Mule builds it too. [docs/mission-format.md](../../docs/mission-format.md) says why a commit that changes an existing file is due at once.
- Studio saves every change at once. A pull is refused while changes are not committed.
- The compiler and the database run in workers, which Node does not have. So `index.tsx` gives tests of the rules the services that are "not built yet".

## Not built yet

**Code completion (PC-2).** `CSharp.complete` answers with an empty list. [docs/compiler.md](../../docs/compiler.md) says what to add where.

**A screen for merge conflicts.** Now a pull with a conflict puts Git's markers into the file, and Studio lists the files under "Merge in progress". The player edits the file and commits. A commit is refused while markers are left. For a screen:

1. `state.merge.conflicts` in `state.ts` lists the files, and `repository.versionsOf(path)` returns the three versions: `base`, `ours` and `theirs`.
2. Show it in `studio/Studio.tsx` in place of the editor, as `Comparison` is now. `tools.edit(path, text)` stores the result.
3. `repository.commit` ends the merge. It needs no change.
