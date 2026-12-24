# Story

**Owner:** steps 3 and 5. Section 10 of INTENT.md gives these scenes to no step 4 session, so no step 4 session changes this folder.

**Covers:** DAY-1, DAY-3, DAY-4 (the form), DAY-5, DAY-8, DAY-10, STU-1, STU-2, STU-3, and the order of the missions.

## Receives

- The stage of the day in `state.story`, and `story/stage-entered` when it changes.
- `site/page-opened` and `code/file-opened`, to compare with a mission's `problemSeenWhen`.
- The services `repository` and `database`, to set up the bank's code and to push a coworker's change.
- `canLeaveOffice` from `src/shared/state.ts`: whether the player can go home now.

## Provides

- `Scene`: covers the office with the current scene. While the player is free to move, it shows nothing except a small way to go home, and that only when `canLeaveOffice` allows it (DAY-8, DAY-10).
- Events: `story/commute-finished`, `story/signature-created`, `story/introduction-chosen`, `story/stayed-late`, `story/left-office`, `story/update-given`, `story/score-given`, `mission/started`, `mission/problem-seen`, and once `site/deployed` for the starting code.

## May not touch

Every other folder. The rules that decide which stage comes next are in `src/core/rules.ts`.

## Good to know

- A new game needs the starting code on the test site: call `repository.reset(files)`, then send `site/deployed` with that commit and `solved: []`. Every later `site/deployed` comes from Build Mule.
- Push a coworker's commit when its `when` is due, with `repository.pushAsCoworker`. [docs/mission-format.md](../../docs/mission-format.md) says why a commit that changes an existing file is due at once.
