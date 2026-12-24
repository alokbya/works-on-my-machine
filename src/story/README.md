# Story

**Owner:** steps 3 and 5. Section 10 of INTENT.md gives these scenes to no step 4 session, so no step 4 session changes this folder.

**Covers:** DAY-1, DAY-3, DAY-4 (the form), DAY-5, DAY-8, DAY-10, STU-1, STU-2, STU-3, and the order of the missions.

## Receives

- The stage of the day in `state.story`, and `story/stage-entered` when it changes.
- `site/page-opened` and `code/file-opened`, to compare with a mission's `problemSeenWhen`.
- The services `repository` and `database`, to set up the bank's code and to push a coworker's change.

## Provides

- `Scene`: covers the office with the current scene, and shows nothing while the player is free to move.
- Events: `story/commute-finished`, `story/signature-created`, `story/introduction-chosen`, `story/stayed-late`, `story/left-office`, `story/update-given`, `story/score-given`, `mission/started`, `mission/problem-seen`.

## May not touch

Every other folder. The rules that decide which stage comes next are in `src/core/rules.ts`.
