# Story

**Owner:** the Story session, which works at the same time as step 3. Section 10 of INTENT.md gives these scenes to no step 4 session.

**Covers:** DAY-1, DAY-2 (waiting for the compiler), DAY-3, DAY-4 (the form), DAY-5, DAY-8, DAY-10, STU-1, STU-2, STU-3, and the order of the missions.

## Receives

- The stage of the day in `state.story`, and `story/stage-entered` when it changes.
- `site/page-opened` and `code/file-opened`, to compare with a mission's `problemSeenWhen`.
- `mission/ticket-closed`, `mission/in-review` and `mission/closed-early`, to start the next mission (`NEXT_WHILE_IN_REVIEW` in `day.ts`).
- `pull-request/morning-over`: what Marcus did with open pull requests before Wednesday's standup. It comes on every day. The final standup waits for it, and Marcus says it there, also which closed tickets are open again (`reopened`).
- `game.services.csharp.start()`: resolves when the compiler is ready, which is when the player may skip the commute (DAY-1). It rejects if the download fails, and the next call tries again. Until step 3 has built the compiler, it resolves at once.
- `canLeaveOffice` from `src/shared/state.ts`: whether the player can go home now.

## Provides

- `Scene`: the scene for the current stage. The commute and the score cover the whole view. The signature form and the 5 pm choice are panels over the darkened office. Both standups are a panel in the bottom third of the view. While the player is free to move, it shows nothing except a small way to go home in the top right corner, and that only when `canLeaveOffice` allows it (DAY-8, DAY-10).
- Events: `story/commute-finished`, `story/signature-created`, `story/introduction-chosen`, `story/stayed-late`, `story/left-office`, `story/update-given`, `story/score-given`, `mission/started`, `mission/problem-seen`, and `opinion/changed` for the introduction.

## May not touch

Every other folder. The rules that decide which stage comes next are in `src/core/rules.ts`.

## Files

| File | What it holds |
|---|---|
| `day.ts` | What runs without being on the screen: the order of the missions, seeing the problem, the opinion after the introduction, the facts for the recap |
| `conversations.ts` | Every line of both standups, the recap's updates, and the comment on the score |
| `score.ts` | The score, with its formula at the top |
| `commute/` | The four scenes. Each one draws the picture for one moment, so that a pause and a reload need nothing special |
| `panels/` | Everything else that the player sees |

`browser-check.ts` plays from the commute to the score, with the keyboard, with the mouse, and with a compiler that does not load. The other checks can skip any scene by sending its event, such as `story/commute-finished`.

## Good to know

- `game.missions` holds only the three missions of today, in the order of `today` in the state. A mission that is not there never starts.
- Developer tools sets up the bank's code and database, and pushes coworkers' commits. Story does nothing with code.
- Office shows the standup area and the coworkers in it. Story shows what they say.
- The introduction has effects in two folders: Story makes unfinished tickets cost more after the confident one, and People and time does the rest (check-ins, the free clue, the extra chat).
- The clock stands still during the commute and the final standup, so `clock/minute-passed` does not arrive there. Use your own timers, and stop them while `state.clock.paused` is true.
- The introduction event ends the first standup, so Story sends it after the team has reacted. Until then the choice is in Story's own data.
- A ticket that was closed before the merge (`closedEarly`) lets the player go home, but only a ticket with the status `closed` counts in the score. Marcus merges before the standup, so most of them are closed by then.
- The final score counts the missions in `game.missions`. A day with one written mission gives all 60 points for its ticket.
- Keys: Space or Enter goes on, 1 to 3 choose, and H asks about going home while the player looks around the room. Office must not use H, and no other folder may listen to keys while `STAGES[stage].free` is false.
- "Start a new day" on the score presses the button with the same name in the page's frame (`src/app/Shell.tsx`), because folders have no event for it. The browser check fails if that button is renamed.

## Building pass and keepsake

`panels/Signature.tsx` opens the optional `BuildingPass`. A draft lives in the saved desk, which lets the clock hold survive a reload. Applying the appearance returns to the ordinary form. The existing signature event commits any opt-in preference in the app. `ScoreScreen` reads the portrait, selected props, strip and saved printer example after review. Leave score computation independent of those fields.
