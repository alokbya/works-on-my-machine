# A desk of your own · branch notes

Play **Works on My Machine** on `codex/desk-of-your-own`. This experiment builds on the published `origin/main` at `d77de4f`. The separate Windows checkout mentioned in the [plan](office-follow-up.md) was unavailable to this build. The test branch leaves the production site alone.

## Try the branch from a second device

Use Node 22.18 or newer and the .NET 10 SDK. The browser compiler passed here with SDK 10.0.405. Version 10.0.102 hit a stack overflow in the original build on this Mac. The commands below use a disposable checkout and a separate browser address to keep another local game’s save independent.

```sh
git clone --single-branch --branch codex/desk-of-your-own https://github.com/alokbya/works-on-my-machine.git womm-desk
cd womm-desk
npm ci
npm run build
npm exec -- vite preview --host 127.0.0.1 --port 5016 --strictPort --open
```

Use the same browser and address to resume. There are no accounts or cross-device saves. To try a clean day without erasing anything, use a separate browser profile.

## Five things to try

1. **Make the pass yours.** Skip the commute or enjoy it. Fill in the signature. Open **Building pass**, try a hair style, glasses and a shirt, then apply. Time stops only for the photograph and standard pauses. Leave the optional remember box off to keep the look for this day alone.
2. **Make a small mess.** After standup, sit down and open **My desk**. Unpack the box, turn the pot, try a picture and switch on the lamp. Ask for a color name strip. You can collect the monochrome print or let Facilities deliver it during the staffed shift. Gwen’s blue mug is worth turning over.
3. **Leave yourself a thought.** Pin one sentence. Select a line in Studio and look up with **F9**. In the chair, **B** opens the details, **Esc** closes them and **E** returns to the monitor. Type over the selection and undo. At the wall or printer use the nearby prompt. The buttons also work without WebGL.
4. **Compare two versions.** Push a branch and open **Build slip**. Read the job number and revision beside the test site’s revision. If the job is still running, try Deskside with Diane. After a result, tell her what really happened. Pick another arrived ticket on the team board and check that the first ticket kept its note. On a walk, invite Sam to your desk.
5. **Stay late or go home.** Check the paper strip and your Wednesday keepsake. Then start another day after at least one ticket has arrived. Open **Training notes → Sam’s printer test**. Send two new jobs with the same filename. Try a second sequence with two filenames followed by a retry of the first job. Compare the trays, keep a failing example and replay it. Neither decoration nor the printer exercise changes the score.

## Where to continue

| Plan | Delivered behavior | Main implementation |
|---|---|---|
| 01–02 | Published base, format 1 to 2 upgrade, private version 2 to 3 migration, original retained in the same IndexedDB transaction, opt-in local appearance only | `src/core/save.ts`, `browser-storage.ts`, `src/app/main.tsx`, `src/people-and-time/index.tsx` |
| 03–05 | Optional layered staff portrait, chat, desk box, lamp, plant, frame, cup, timed strip and Wednesday keepsake | `src/shared/StaffPhoto.tsx`, `src/story/panels`, `src/office/Desk.tsx`, `DeskStill.tsx`, `scene/Belongings.tsx` |
| 06–08 | Per-ticket pins and drafts, explicit duck and Blotter handoff, local and installed versions, build log links, live board, subject choice, editor focus and selection | `src/core/desk.ts`, `src/shared/work.ts`, `src/developer-tools/work-feed.ts`, `studio/Studio.tsx`, `src/computer` |
| 09–10 | One captured build for Diane, invitation to Sam, optional mug story and changing notice | `src/people-and-time/progress.ts`, `day.ts`, `talks.ts`, `src/office/scene/signs.ts` |
| 11–12 | Repeat-day printer exercise, saved counterexample, revised tray, batched scenery and reusable illustrations | `src/shared/printer.ts`, `src/invented-web/notebook/PrinterPractice.tsx`, `src/office/scene/shapes.ts` |

The implementation uses a single saved `DeskState` and checked actions. The original signature event still works for older callers. The close view is illustrated, so the controls can be read by keyboard and used on machines without 3D. The walkable office retains the existing seated camera with revised framing. The edge shows a current job and a pin indicator when relevant. The desk also gives seated access to the board and the printer, so walking remains optional.

The plan is a design record. The optional commute tint, a bespoke Sam turning animation, individual outlines for each 3D prop and a new camera recenter button remain outside this build. The scene uses existing colleague movement and the close view has outlined controls. No new dependency or imported art was needed. The original owner brief stays intact.

## What Works in Simulation can borrow

| Reuse first | Change at the lab boundary |
|---|---|
| Portrait layers, palette IDs, prop slots, staged Apply and Cancel | Use the lab’s own art, badge and storage keys. Never carry over names or work notes. |
| Monitor sizing, saved selection, interrupted drafts and fallback controls | Replace the monitor contents with the chip editor and trace viewer. Preserve a selected cycle across a trip to the bench. |
| The read-only work snapshot and explicit subject | Key evidence to a specific block, stimulus and submitted revision. Distinguish the editable design from the simulation result and the device that was programmed. |
| Ordered inputs, independent reference rule and first divergence | Use a held input signal, release and second press. Let a player save any sequence exposing the discrepancy. |
| Copy-on-upgrade and the two-tab browser test | Create separate IndexedDB, preference and lock names. Keep the bank’s compiler, review rules, scoring and calendar in WoMM. |

Build a lab-specific example before extracting a common package. The most useful shared test is whether the player can walk away and return to the exact evidence that made them suspicious.

## Verification

The initial all-at-once run encountered macOS shortcut differences and timeouts. The editor harness now uses native select-all, navigation and undo keys. The game also handles a keyboard menu when the browser does not supply the event. Rechecks were split by group. Testing used local Chrome on macOS with software rendering, the project lockfile and a temporary SDK. Each browser check used a disposable profile.

| Scope | Evidence |
|---|---|
| `npm run build` and `npm run check -- types tests content` | Production build and types passed. 1,062 tests in 52 files passed. Eight mission definitions including the example and 82 pages validated. |
| Compiler and libraries | 310 compiler checks and 9 library checks passed. |
| `npm run check -- missions whole-day` | 71 mission checks and 10 full-day checks passed. The latter played the original three tickets through review, conflict resolution, early departure and scoring. |
| Website | 22 checks passed including save upgrade, second reload, stored original, no storage, second tab, incompatible version and exclusion of the test API and reference solutions. |
| Browser groups | 61 developer-tool checks, 43 computer checks, 40 office and story checks combined, and 58 checks for the other four groups. Each group run includes its own startup check. |
| Personal route | Tested appearance, lamp, staff duck photo, printer, pin, versions, reload, evening and Wednesday in Chrome. A no-WebGL route also starts a new day, demonstrates the counterexample and replays it. |

After building the test site once with `npm run check -- website`, rerun a browser group with `node checks/folder-browser.ts office story` or use `npm run check -- folders office story` to rebuild first. The branch push alone does not trigger the repository’s main-only push workflow.

### Same-machine comparison

Sampled the built check sites in separate fresh Chrome profiles. The viewport was 1366 × 768 during the turning test. Both versions kept a 1130 × 608 monitor and 882 × 322 code area in this layout. The monitor and code rectangles also matched at 1440 × 900, 1920 × 1080 and 1024 × 930.

| Measurement | Published base | Branch |
|---|---:|---:|
| Resource body bytes observed by the top page through sitting down | 3,356,475 | 3,368,364 |
| Median time between rendered frames over 32 turning samples | 16.7 ms | 16.7 ms |
| Median WebGL draw calls per sampled frame | 21 | 23 |
| Draw calls while idle at the monitor for 1.5 seconds | 0 | 0 |
| JavaScript heap in MiB after collection, before / 5 / 10 returns | 24 / 26 / 27 | 25 / 26 / 28 |
| Median time from the return action until focus was available | 44 ms with a click | 14 ms with automatic focus |

The byte count excludes worker traffic. The focus test includes a click on the original game, so it measures the interaction as played. These are short local observations. Longer memory runs, 200% zoom across all panels, native Windows and a human playtest remain unverified. For the playtest, hand someone a ticket without a tour. Watch for the moment they can say which version is installed and what they will try after a break. Then ask them for a second example of a failed printer rule.
