# Developer tools

**Owner:** step 3 first, because it moves the C# compiler here and needs the first version of every tool. Then the Developer tools session (step 4).

**Covers:** PC-1 to PC-4 for Lanternworks Studio, Rowkeeper, Git and Build Mule, branches and pull requests (PC-11), the player's review of coworkers' pull requests (PC-14), DAY-2, what a right-click offers in these windows (PC-10), and "an infinite loop does not freeze the game" from section 11.

## Receives

- `code/pushed` and `code/branch-pushed` from its own Git, which start Build Mule.
- `pull-request/commented`, for what Marcus says about a pull request. People and time decides what he says and when, and whether he asks for a change (`asksForChange`). An open request blocks the merge until the player pushes or sends `pull-request/replied`.
- `state.coworkerRequests` and `game.coworkerRequests`: the pull requests of coworkers, and how far each one is. People and time decides when they open, and everything that the coworkers say and do.
- `story/left-office`: Marcus reads and merges what is open, and `pull-request/morning-over` lets Story begin the standup.
- The service `react`, for type errors in `.tsx` files and for a mission's `pageChecks`.
- `game.missions`: the hidden tests and `seedSql` of each mission. `withHiddenTests` in `src/shared/formats/mission.ts` puts the hidden tests in place.
- `game.missions` also holds the starting code and the coworkers' commits. This folder sets both up by itself, so no other folder has to wait for Git.

## Provides

- `Studio`, `Rowkeeper`, `BuildMule` and `Terminal`: the contents of four windows.
- `PullRequests`: the website of Hitching Post. The Browser window shows it at `REQUESTS_SITE`. The command `hitch` in Rash does the same.
- The services `csharp`, `database` and `repository`, described in `src/shared/computer.ts`, and `disk`, described in `src/shared/disk.ts`.
- Events: `code/file-opened`, `code/build-started`, `code/built`, `code/committed`, `code/pushed` (something new is on the server's `master`), `code/branch-pushed`, `code/pulled`, `pull-request/opened`, `pull-request/reviewed`, `pull-request/replied`, `pull-request/merged`, `pull-request/morning-over`, `mission/in-review`, `mission/needs-work`, `mission/closed-early`, `mission/ticket-closed`, `build-mule/started`, `build-mule/finished`, `site/deployed`, `code/reviewed`, `database/queried`, `coworker-request/reviewed`.

`site/deployed` decides whether a ticket can be closed. Build Mule sends it after a build that passes, with every mission whose hidden checks pass too. If only the test is missing that a ticket asks for, the mission is under `untested`. Then `pull-requests.ts` closes the tickets of merged pull requests that are solved, and sends `mission/needs-work` for the others.

## May not touch

Every other folder. The desktop, the window frames and the test site belong to Computer.

## Files

| File | What it does |
|---|---|
| `tools.ts` | Puts everything together, once for each game: services, setup, coworkers' commits, the buttons of Studio |
| `state.ts` | What this folder saves, next to Git's objects and the database in `own.files` |
| `set-up.ts` | The bank's history before today, and the first two builds |
| `repository.ts`, `git/` | Commit, push, pull, merge and everything about branches, with real Git objects from isomorphic-git |
| `branches.ts` | Reads and changes the names of branches: on the player's computer, on the server, and what the player's computer last heard from the server |
| `pull-requests.ts`, `requests/` | The rules for a merge into `master`, which ticket a pull request closes, Wednesday morning, and the website of Hitching Post |
| `coworker-requests.ts` | The player's review of a coworker's pull request, for the website and for Rash: the remarks that are not sent yet, what can be marked, and what stands on the page in which order. `requests/CoworkerRequest.tsx` has what only its page has. `requests/RequestPage.tsx` is the layout for both kinds of pull requests, `requests/reviewers.ts` says what each reviewer has done, and `requests/ChangedFiles.tsx` shows a change |
| `disk.ts` | The player's files in one place (PC-8): the bank's code from `files`, and everything else from `home` and `folders` |
| `paths.ts` | Folders, file names, and the search in all files |
| `projects.ts` | Reads the solution and its projects, and knows which built files are out of date |
| `builds.ts` | Compiles C# and TypeScript together, and decides whether code solves a mission |
| `limit-test.ts` | Finds out whether the player's tests know the new limit of a ticket |
| `packages.ts` | The packages that Packhouse has, and what changes in a project for another version. The Packages tab and `pack` both use it |
| `build-mule.ts`, `BuildMule.tsx` | The queue, the logs and the deployment. How long a build takes is at the top of `build-mule.ts` |
| `review.ts` | Finds what Marcus will ask about a pull request, or, on a day without them, about the change that solved a ticket (PPL-7). `compiler/host/CodeReview.cs` reads the C#, and `Coverage.cs` finds lines that no test reaches |
| `studio/` | Lanternworks Studio. `monaco.ts` is the only file that knows Monaco, `MergeScreen.tsx` is the screen for conflicts, `BranchBar.tsx` has everything about branches, `RequestBox.tsx` has the pull request of the branch and the change that Marcus asks for, `FileTree.tsx` and `SearchPanel.tsx` find files, `PackagePanel.tsx` changes the version of a package, `visits.ts` remembers the places for Back and Forward, `code-search.ts` decides how to show references and implementations, and `tests-in-code.ts` finds the test under the mouse |
| `csharp/`, `compiler/` | The C# compiler: [docs/compiler.md](../../docs/compiler.md) |
| `database/`, `Rowkeeper.tsx` | SQLite in a background worker |
| `terminal/` | Rash, an optional terminal and still a prototype. `shell.ts` connects the shell from `just-bash` to the game's files, `git-command.ts`, `git-branches.ts` and `git-words.ts` answer like a real Git, `hitch-command.ts` is Hitching Post on the command line, and closes tickets, `mule-command.ts` is the build tool on the command line, `pack-command.ts` lists and updates packages, `complete.ts` is the Tab key, and `scrollback.ts` says how much of the window is saved |
| `browser-check.ts` | Wrong answers, folders, search, suggestions, endless loops, branches and a pull request, refused pushes and conflicts on an old day, the database, the pause, and the menus of a right-click |

## Good to know

- **A new mission needs no change here.** Its hidden tests, page checks and coworkers' commits come from its folder in `content/`.
- In a new game, `start()` commits the `startingFiles` of the day's three missions, fills the database with its `seedSql`, and sends `site/deployed` with the commit before the last one and `solved: []`. The last commit is the `failingTest` of the easy mission, so Build Mule is red from the start.
- **Studio's tests use the player's own database, and Build Mule uses a new one.** So changing data in Rowkeeper never solves a ticket.
- A build passes only if C# and TypeScript both compile. `solves` in `builds.ts` then runs the hidden tests and the page checks.
- **A day without `refs` in `state.ts` began before PC-11**, and works as it did then: `master` takes pushes, Rash says that IT has switched branches off, and there are no pull requests. `makeOldDay` in `checks/window-game.ts` makes such a day for a check.
- `branches.master`, `branches.origin` and `branches.server` in `state.ts` are the three versions of `master` that every day has. `refs` has all other branches, and which one the player is on. Read both with `branches.ts`.
- **More than one ticket can be open**, because the next one arrives while the last one is in review. `currentMission` in `src/shared/state.ts` says which one the player works on. Events about commits, pushes and builds have a `mission`, except on an old day and for coworkers.
- **A ticket that the player closed before the merge is still `open` in the state**, with `closedEarly`. Show its status with `describeStatus` in `src/shared/missions.ts`. `mission/needs-work` with `reopened` says that such a ticket is open again. `hasRequest` says whether the ticket has an open pull request, also when its build failed and `inReview` is false. Days from before this have no `hasRequest`, and then `inReview` counts.
- A day from the first version of PC-11 has pull requests without `ticket`, `reviewers` and `repository`. `start` in `pull-requests.ts` adds the ticket to the open ones.
- **Coworkers' pull requests are not in `state.requests`.** They have no branch, no build and no commits, only two or three versions of a few files from `content/coworker-requests`. `reviewDrafts` in `state.ts` keeps the remarks until the player sends them. Neither the page nor Rash may show whether a remark is right: the answer of the author does that.
- When a pull request is opened or gets a new commit, `review.ts` compares it with the place where its branch left `master`, and sends `pull-request/reviewed`. On an old day: after `site/deployed` with a ticket solved, it compares that commit with the code from when the ticket arrived, and sends `code/reviewed`, and does the same after every later push until the next ticket is solved. In both cases it runs the tests twice, with the change and with the old C#.
- A coworker's commit is pushed when its `when` is due, only while its mission is open. Build Mule builds it too. [docs/mission-format.md](../../docs/mission-format.md) says why a commit that changes an existing file waits for the player's first one.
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
update from master ──► conflicts ──► decide each one ──► test ──► commit ──► push ──► the pull request can be merged
                                     (screen or editor)
```

- **Git's marks in the player's file decide what is still open.** The screen (`studio/MergeScreen.tsx`) writes each decision into the file at once, so the player can switch between the screen and the editor at any time. Deleting the marks by hand works as before.
- `merge.decisions` in `state.ts` keeps what was chosen, so that a decision can still be changed after a reload. As soon as the player edits the file outside of the screen, the decisions that no longer fit are forgotten, and the file counts.
- `git/conflicts.ts` reads the marks and has no other job. `studio/merge-progress.ts` decides which step is next, for the screen and the Git panel.

## Left out

**Suggestions for the pages (`.tsx`).** TypeScript runs in the worker of React preview, and the service `react` only offers `check` and `render`. Real suggestions need a third call there and in `src/shared/computer.ts`. For now, the editor suggests words that are already in the same file.

## Work visible from the office

`work-feed.ts` projects local checks, builds and request heads through `repository.work`. Its snapshot is stable across unrelated window changes. It never starts a build. The desk asks Build Mule to open an existing build by number. `studio/Studio.tsx` remembers the focused file across a look around and restores typing after Monaco restores its view. The browser check replaces a selected line after F9 and then undoes the edit.
