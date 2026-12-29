# Works on My Machine · A desk of your own

**Implementation plan for the WoMM agent**  
A follow-up to the playable bank game. The aim is to make the office feel personal, help the player pick up a debugging thought after an interruption, and make a second playthrough teach something new.

## 1. Assignment

Work in the owner's active **Works on My Machine** checkout. Keep the current day playable at every milestone. Implement in the order below, subject to the scope the owner assigns. If asked for a first build, deliver **M1**. If asked for the full plan, continue through **M4**. Record findings as you go. No implementation in *Works in Simulation* is part of this assignment.

**First demonstration.** Create a building pass, go straight to standup, unpack a desk and print a paper name strip. Write one sentence about a real ticket, start a real build and walk away for coffee. Come back to that sentence and the actual build status. Resume typing at the same place. Leave on time or stay late. On Wednesday, see your name on a permanent plate, even if you finished nothing.

| Milestone | Work items | What the player gains | Depends on |
|---|---|---|---|
| M1 · A desk that remembers | 01–06 | A personal desk, a useful interruption and a small ending | Existing playable day |
| M2 · A room that follows the work | 07–08 | A live board, clear revision history and a reliable subject for conversations | M1 desk controls and work facts |
| M3 · People you want to visit | 09–10 | An honest promise to Diane, small gestures and an optional office story | M2 build identity and ticket focus |
| M4 · A reason to come back | 11–12 | An experiment in finding counterexamples, finishing art and release checks | M1–M3 integrated |

The item numbers describe player-facing outcomes. Some items require several small changes in different folders. Keep those changes separate under the repository’s contribution rules. Check off an item only after its **Proof** passes. Record failures, skipped checks and unresolved observations separately.

**When to read more.** Read sections 2–3 before the first edit. Use the matching milestone for each implementation pass. Section 8 defines what should be easy to borrow. Section 9 contains the verification commands, playtest and delivery report. The optional interactive desk sketch is a visual reference with fictional data. This document governs behavior.

### Preserve the game people already like

- Keep Tuesday 17 November 2015, Wednesday’s closing standup and the existing route to the score. Training is over. This is the player's first day writing code. Preserve the skippable commute and signature → standup transition. Wednesday requires no new playable shift.
- Keep original dialogue, fictional products, real local compilation, behavior-based grading, the existing ticket pool and rotation, and the 60/25/15 score allocation on the reference build. Keep all work in the browser. No remote processing of code, names or notes. No AI inside the game.
- Preserve the blocky people, simple lighting, muted partitions, bank green, wheat gold and November sky. Detail should come from shape, wear and behavior. Keep the single large flat editor sharp.
- Every personal object and side story is optional. A player can ignore them and still receive the same assignments, necessary clues, break effects and score opportunities. Keep the normal work clock running during exploration. Pause it only where specified.
- Leave free furniture placement, full-body character creation, needs meters, daily chores, a second playable day and an office engine for later consideration. Do not turn a side activity into a fourth required ticket.

## 2. Establish the baseline

### 01 · Confirm the checkout and save a reproducible starting point

- [ ] Record the repository, branch, full HEAD, working-tree status and test environment. The inspected [public reference](https://github.com/alokbya/works-on-my-machine/tree/d77de4f985ff04601ad4ee5fac8ac6e178aa0e87) is `d77de4f985ff04601ad4ee5fac8ac6e178aa0e87`. Earlier planning cited a separate local revision `efd2018`. Its contents are unverified here. Use the active checkout, preserve newer changes and map moved symbols by behavior. Never reset to the reference to follow this document.
- [ ] Read local agent instructions, `README.md`, `INTENT.md` §§2–4 and 8–12, relevant entries in `DECISIONS.md` and `docs/how-it-fits-together.md`. Then read each affected folder’s README. Treat desk decoration as the follow-up anticipated by OFF-3. Preserve owner decisions such as DAY-5 and DAY-12. If a feature already exists, test its behavior and implement only the missing parts.
- [ ] Use a throwaway browser profile and a local origin. Install from the checkout’s lockfile and run the baseline commands in §9. Capture the monitor, seated room, fallback office, signature and recap. Record the editor rectangle, focus/selection after F9 and the idle rendering behavior on the same machine used for comparison.
- [ ] Create synthetic fixtures with the existing game and test helpers. Include an unfinished signature, a paused desk with edited code and an active ticket, two open tickets with one request under review, a late day, and a Wednesday save. Keep a legacy day without branches if supported. Include actual binary file entries, previous-ticket counts and a saved note in Blotter. Use invented names and content.
- [ ] Record the actual save format and every affected part version. Run one existing whole-day path untouched. Identify differences in the target checkout that change the plan, especially save loading, review, editor mounting, shortcuts and music or other additions.

**Proof.** The agent can reload a disposable baseline day, name the active revision, reproduce the original flow and distinguish existing failures from regressions. No personal save or publishing configuration was used.

### Repository rules that matter here

On the reference branch, a part imports its own folder and `src/shared`. Use the repository’s shared contract changes separately from feature changes. Keep any new dependency in its own change. Working alone does not remove the folder boundaries.

1. Define only the shared contracts needed by the next item, with inert defaults for any consumer that will land later. Keep the build green. Follow the checkout’s separate review process for contracts, core infrastructure and each feature folder. Do not publish or push as part of a local build assignment.
2. Shared data changes through accepted events. Apply rules in `src/core/rules.ts`, handle a refused `send`, and remember that an event sent from a listener waits until current listeners finish. Use stable snapshots with `useGameState`. Derive lists after selection.
3. Private state belongs to the owning part’s `OwnData`. Expose cross-folder views through `useParts()` and narrow services through the shared interfaces. Never reach into another part’s private data from a feature. Keep Three.js and Monaco lazy, assets local, and the existing content security policy intact.
4. Use story minutes for scheduled actions, the explicit pause state for player pause, and independent UI focus for a modal. Save due times and one-time decisions. A reload must never deliver a strip, message or build twice.

## 3. Data and compatibility

### 02 · Protect existing days before adding persistent features

The reference loader in `src/app/main.tsx` calls `canOpen` before `createGame`. It then starts autosaving immediately. `src/core/save.ts` checks exact part versions. `upToDate` alone cannot rescue a save rejected earlier. On the public reference the save format is 1, Office and Story are at 2 and Developer tools is at 3. Read the local numbers before deciding any increment.

- [ ] Add a tested preparation step between loading the raw record and rejecting incompatible versions. If the checkout has migration support, extend it. Accept an already current save unchanged. For a known older shape, migrate a copy in explicit version steps, then validate it against the current contract. Apply the repository’s version rules as each change lands. Do not simply relabel old data as current.
- [ ] Let each part provide its own pure upgrade for the private shape it owns through the parts contract. Core handles shared fields and orchestration. Preserve all untouched parts and `Uint8Array` files, including Git objects and the database. Use structured cloning or equivalent typed copies. Avoid JSON round trips.
- [ ] Preserve the original before the first upgraded write. In `src/core/browser-storage.ts`, store one backup for the old day and the validated new current record in a single transaction before starting autosave. Preserve `played`. If preparation, validation or the transaction fails, retain the original, explain the failure, and offer recovery or retry. Never auto-start a fresh day over it. Unknown future formats stay untouched.
- [ ] Keep the single-tab lock, unsaved warning and explicit new-day flow. A confirmed new day clears resume data and migration backups for that day, keeps the existing ticket history and carries only cosmetic choices the player opted to remember. Prevent pending writes from restoring the previous day. Keep the normal fresh-play fallback where storage is unavailable, with an honest warning.
- [ ] Test current → current, baseline → current, each shipped intermediate → current, repeated reload, missing optional fields, an unsupported version, injected write failure and reset with a pending write. Compare both data and file bytes. Exercise the real boot path in addition to pure conversion tests.

**Proof.** Open the pre-change paused fixture in the new build. The same code, stage, files, score inputs, pending work and pause state survive two reloads. Failed migration never replaces the old day. A clean run still starts normally.

### Proposed ownership

These names describe proposed fields and interfaces. Match the target branch’s conventions. Introduce each field with the item that consumes it.

| Owner | Add or expose | Lifetime and rules |
|---|---|---|
| Shared player + Story | Compact appearance choices, with a neutral default and optional silhouette. Signature draft holds uncommitted edits. | Day. Keep `name`, `fullName` and `pronouns` authoritative. The appearance contains stable option IDs only. |
| Office | Box state, picture, pot, mug, lamp, temporary strip, pending delivery minute, mug story and preferred room angle | Day. Keep existing pose, cup, steam, coffee and break state. Camera interpolation and pointer capture stay in memory. |
| Shared work state | Optional explicit conversation subject and one pinned line per arrived mission, keyed by `MissionId` | Day. Default subject is automatic. Pinned notes never enter source control, chat, grading or the next day. |
| Developer tools | Read-only view of existing builds, requests and deployed revision. Add only missing evidence about a local run. | The real queue and repository stay authoritative. No second build log in Office. |
| People and time | Optional commitment to a specific build, its deadline, invitation state and pending replies | Day. Separate from the existing “nearly done” promise. |
| Story | Existing day facts, optional verified recap fact, Wednesday presentation and practice state | Day. Render the new plate from existing identity and the actual morning outcome. |
| Browser preferences | Explicitly remembered portrait and desk choices, with a Forget option | Local only, separate from the day. Exclude names, pronouns, notes, job IDs and game progress. A missing preference is harmless. |

Persist small plain data. Save on confirmed decisions, with the existing draft mechanism for interrupted text entry. Keep GPU objects, DOM nodes, Monaco models, text selections in motion and pointer IDs out of saves. Clamp option IDs and use a sensible default when artwork changes.

## 4. M1 · A desk that remembers

### 03 · Create a building pass inside the signature

**Start in** `src/story/panels/Signature.tsx`, `src/story/state.ts`, `src/shared/events.ts`, `src/core/rules.ts`, `src/core/game.ts` and `src/story/panels/ScoreScreen.tsx`.

- [ ] Put an optional **Building pass** tab inside the existing signature form. The original Save signature action remains immediately usable. Use the existing preferred-name fallback and full-name rules. Keep pronouns, name, portrait and clothing independent. Do not infer appearance. Keep the initial rider anonymous.
- [ ] Render one small, flat layered portrait, readable at badge and chat sizes. Start with a silhouette, two face shapes, six skin swatches, five hair silhouettes including shaved, five hair colors, five shirt colors and optional glasses. Use local vector paths, a clear shoulder shape and two or three planes of shading. Give swatches text names, keyboard selection and a selected mark. Check each face with each hair shape and glasses. Fit long and non-Latin names gracefully, keeping the full readable name accessible.
- [ ] Keep **Apply** and **Cancel** local to the form. Neither submits the signature. Save the draft with Story. Extend the accepted signature event with optional appearance data and a safe default for existing callers. Take the portrait into the recap and Deskside through a part component. A later `story/names-changed` updates live labels without rewriting historic commits or chat.
- [ ] Suspend story-time advancement while editing the pass. Add a narrowly scoped hold checked by `advance` only during `signature`. Tie it to the tab’s open state and clear on close, unmount and stage change. Preserve explicit Pause, including across reload. Re-enter the tab with a hold or restore to the normal signature with the draft intact. Avoid the global pause overlay for this feature because it blocks input. Prevent a catch-up jump on close.
- [ ] Offer an unchecked **Remember my look on this browser** control. Preview changes without mutating saved preferences. Commit only after acceptance. Let the player forget this preference. If it fails to save, keep playing with the current day’s choices.

**Proof.** Compare two identical starts, one skipping the tab, one with ten simulated real minutes inside it. With equal time on the signature itself, both reach standup at the same story minute. Verify Cancel, explicit Pause, default pronouns, custom pronouns, keyboard submission, refresh, and a later name edit. No extra screen between submitting the signature and standup.

### 04 · Give the desk a wide view and a shared set of actions

**Start in** `src/office/Office.tsx`, `player.ts`, `PlainOffice.tsx`, `layout.ts`, `monitor-box.ts`, `monitor-view.ts`, `scene/player-rig.ts`, `scene/PlayerDesk.tsx` and `scene/OfficeScene.tsx` under `src/office`.

- [ ] Preserve F9 and **Look around**. On first seated use, frame the desk. Add a **Look at desk** action to recenter from a seated room view. Use the existing room view with a seated camera preset. Keep monitor geometry untouched. Fit objects to the available aspect ratio using their bounds, including the top of the plant. Keep the monitor readable by returning to its original camera for work.
- [ ] Implement the lamp first. Define a short list of object IDs and actions in Office. Each action checks location, stage, pause, held item, current dialog and visitor before changing state. The 3D target, keyboard prompt, free-pointer click and plain-office control call the same action. Reuse existing ray picking for the duck and notebook. Restrict new picking to valid desk views. A lamp toggle never occupies the player’s hand.
- [ ] A focused object gets one verb and a restrained outline. Use **E** or click, keyboard focus in a plain list, and an explicit **Back to monitor**. Escape closes the foremost detail first. When the browser releases pointer lock, preserve its normal Escape behavior. Restore focus to the opener and let the next deliberate action recapture the pointer. Preserve W, T, N, F9, the existing H action and text editing shortcuts. A text field or input method composing text owns its keys.
- [ ] Give a visit, 5 pm choice, or stage transition precedence. Save any note draft, yield input and dismiss obsolete prompts. Never bypass the visitor rule by returning directly to the monitor. Keep the existing phone, duck, notebook and pause precedence. Cut directly between poses for reduced motion.
- [ ] In `src/developer-tools/studio/monaco.ts` and `Studio.tsx`, test what already survives the monitor unmount. Reuse the view-state cache. Preserve active file, pending changes, selections, scroll, active tool and focus owner on an ordinary round trip. Restore only after the model is ready and only on an intentional return. Invalidate stale view data after a file replacement or reset. Preserve normal crash, restart and power semantics. A visit must never secretly reopen Studio over another chosen tool.

**Proof.** At 1366 × 768, 1440 × 900, 1920 × 1080 and a tall desktop window, inspect the whole desk. The first size keeps at least 900 × 560 usable monitor pixels. Compare the original editor rectangle at every size. Toggle the lamp using each input route, then return to a multi-line selection and type. Verify the same edit. Repeat with WebGL disabled and a visit during inspection.

### 05 · Unpack the desk, print a strip and finish the nameplate story

**Start in** Office’s `scene/signs.ts`, `scene/build-floor.ts`, `scene/PlayerDesk.tsx`, `layout.ts` and `player.ts`. Integrate the closing image through Office’s part contract and Story’s standup or recap.

- [ ] After standup, place an open box under the desk. Offer **Unpack**, **Later**, and **Leave it empty** when inspected. Keep a way to reopen it. Place a plant and a picture at `RESERVED_ON_DESK`. Offer empty, postcard, dog and formal duck photograph. Allow rotating the pot, switching the picture, changing the cup design and toggling the lamp. Use fixed locations. Reuse the existing cup state so one cup never appears simultaneously in the hand, kitchen and on the desk. A decorative empty mug grants no coffee benefit.
- [ ] Give the lamp one warm, bounded patch of light using a tinted surface or emissive material. Preserve the evening lighting and the current steam lifetime. Give the mug a distinctive stripe or chip and the box one readable label. A prop should read at walking distance without adding busy detail around the editor.
- [ ] Replace only the player’s baked sign with a dynamic surface. Keep the initial “New developer / name plate on order” wording. Offer **Print a temporary strip**. Color reveals the cyan joke and offers black and white immediately. Monochrome starts one in-world job. No system print dialog.
- [ ] Model the strip as absent → in tray → mounted. Collect it at the printer or have it delivered after ten story minutes during staffed hours. A collected strip mounts on the next desk return. Track collection separately if needed. Repeated clicks, reload and simultaneous delivery cannot duplicate it. At departure resolve any outstanding job to a keepsake. A print after the team has gone home can be collected or found Wednesday. Never invent a late-night courier.
- [ ] When entering `late`, cross out “New” on a strip already mounted before the team left. Wednesday shows a permanent plate for everybody, with a saved strip tucked behind it if printed. A player who left early gets the same welcome. Render a small still using the actual selected props and portrait. The standup still waits for `pull-request/morning-over`. Keep the score independent. No new button required to continue.

**Proof.** Exercise empty desk, later unpack, color fallback, immediate collection, delivery after reload, a job at 4:59 pm, an after-hours print, early departure, staying late and an unfinished day. Wednesday must work with zero jobs, one job or no tickets completed. No repeated rewards or extra ticks while paused.

### 06 · Leave a thought and come back to a real result

**Start in** `src/computer` for Blotter, `src/people-and-time/rubber-duck.ts` for the player’s own sentences, Office for the note and slip, and Developer tools’ `tools.ts`, `state.ts`, `build-mule.ts` and `BuildMule.tsx` for evidence.

- [ ] Add **Pin next step** to the desk and Blotter. Offer the last player-authored duck sentence only on an explicit click. Preview the exact text and ticket. With multiple open tickets, show a chooser before saving. A later choice in item 08 can preselect it. Keep one editable pin per ticket and a way to unpin. A replacement is explicit. Keep closed-ticket notes readable for the day.
- [ ] Accept one line up to 400 characters, consistent with the reference duck limit. Explain out-of-range input and allow editing without silent truncation. Show a short excerpt on the desk with the complete sentence on focus. Keep a draft separate from the pin on interruption. Render as text. No guessing at its meaning. Pinning never marks a problem seen, grants a clue or changes the editor.
- [ ] Put a small folded slip by the keyboard. For M1 it needs only the most recent applicable Build Mule job and the **actual test site**. Show job number, branch or master, short revision, status and any stale result. The second line uses `state.computer.deployed`, including “No deployment yet.” Separate unrelated or unassigned builds. Never attach a coworker’s push to the player’s ticket by timing alone.
- [ ] Derive a stable, read-only work summary inside Developer tools from its existing queue. Expose it through a small shared service or part contract, with subscription and an empty test fallback. Use the existing `MuleBuild.number` and full commit IDs internally. Provide a cached snapshot only when visible facts change. Office owns the paper and controls. Computer opens the existing tool or test site through the usual navigation route. No duplicate compiler, observer-driven build or cloned queue.
- [ ] Preserve the actual compiler run when the screen goes away. On return, make the note and slip easy to inspect, with a subtle edge cue if the result changed while away. No forced camera move, new popup or text covering code. An explicit jump to Build Mule may change tools. Simply looking up never does.

**Proof.** Pin “Try an empty list” on ticket A, push a real branch, leave for coffee and return after it finishes. Its passed branch and an older deployed revision are simultaneously visible. Open the matching build log. Switch to ticket B, then return to A and verify its note. Repeat with failed and still-running jobs and a reload. The original coffee timing and break rules remain intact.

### M1 handoff

Show one uninterrupted demonstration of the first-build route from §1, then the skip route. Include a before/after monitor comparison, the wider desk at noon and after hours, Wednesday’s plate, and a plain-office capture. If the player has to click through decoration to work, or loses a selection on return, fix that before expanding the room.

## 5. M2 · A room that follows the work

### 07 · Show the right version on paper and on the wall

- [ ] Extend the M1 work summary. Read Developer tools’ Studio result, queue and request history, plus shared mission state. Use existing fingerprints for equality and actual Git IDs for revisions. Label local edits that have no commit as working copy. Include the local run’s scope, outcome and stale status, the branch build, review and installed version separately. Offer existing windows for the details.
- [ ] Preserve the team’s decorative paper. Replace three spaces with actual player cards as tickets arrive. Add a large readable detail view from the board and an equivalent keyboard and plain-office route. Every mark has a label. Show title and ticket identifier, never difficulty, future tickets, hidden tests or answers. Use the board to read, inspect and choose a topic. No drag-to-close behavior.
- [ ] Use the truth table below. Accept `mission/needs-work` only as a return to active work for an open ticket. Keep actual closed status visible if a later deployment regresses. Never silently reopen or auto-close a ticket from a display component. Use the rules in `src/core/rules.ts` and `src/developer-tools/pull-requests.ts` as authority.

| Observation | Required display |
|---|---|
| A queued or running push for A, then a newer push for B | Show which job is running and which is newer. A finishing never turns B green. Keep the stable build number and full commit. |
| Studio builds successfully, runs one test, then files change | Label build versus tests, partial versus complete, and whether files still match. A compile alone cannot say “all tests passed.” |
| Branch passes while the test site still runs an older revision | Show both. A branch pass never claims deployment. A stopped or failed build leaves the old deployment visible. |
| Open request, new head after approval or multiple requests for a ticket | Paper clip and request number. Show current head. A previous review belongs to its own head. Preserve distinct open requests. |
| Merged change awaiting the master build | Stamp “Awaiting deployment.” The merged commit may differ from the branch head. |
| Deployed, but still failing or missing a requested test | Show the existing actionable reason once revealed. Keep the ticket active. Never expose hidden checks. |
| Solved but open, closed by the player, or closed after merge | Distinguish readiness from closure. Only closed cards go to Done. Qualify the closure path only when evidence exists. |
| Old save without branch metadata or no matching run | Show the recorded facts and unknowns. No invented request, deployment, or attribution. |

**Proof.** Use two pushes, an old approval, one partial run, a conflicting request, a failed master build, successful deployment and Wednesday merge in deterministic tests. The desk, wall and authoritative windows must agree after refresh. The day can be completed without touching the wall.

### 08 · Let the player choose a subject

- [ ] Add **About this ticket** on a card and in the work UI. Show the chosen subject on the pin, duck and mentor surfaces. Fall back to `currentMission()` when there is no valid explicit choice. Only arrived open tickets can be selected. Clear on closure, reset or invalid restore. Retain a pin after closure.
- [ ] Scope the choice to player-directed questions and notes. Preserve the scheduler, ticket assignment, work attribution, branch choice, source grading, hints and current pending messages. Keep the subject of an active conversation stable. In `src/people-and-time/state.ts` and `rubber-duck.ts`, prevent the single remembered work record from supplying another ticket’s evidence. Key evidence by ticket or omit a claim when its source is ambiguous.
- [ ] Keep the problem-seen requirement. Focusing a ticket, reading a board, or explaining an unrelated bug to the duck never supplies that ticket’s clue.

**Proof.** A is under review. B is current. Pick A for a note and question, then receive a review on B. The note and answer stay with A. A’s closure restores automatic focus without switching editor files. A queued question about B remains about B.

## 6. M3 · People you want to visit

### 09 · Make an honest update useful

- [ ] In `src/people-and-time/day.ts`, `messages.ts`, `talks.ts`, `timing.ts` and the corresponding dialogue, retain the existing introduction effects, “nearly done” promise, quiet times, unanswered-question handling and post-crash protections. Add a reply only for a real build associated with the ticket Diane is asking about.
- [ ] “I’ll report back when this build finishes” binds to one build number and ticket. Save its identity, original deadline and state. As an initial tunable default, delay routine reminders until the result or 30 story minutes, whichever comes first. Never shorten an existing quiet interval. New pushes cannot extend the deadline. An unrelated result does nothing.
- [ ] Provide an explicit result reply for pass, failure or stop. Reporting failure honestly fulfills the promise. On timeout offer a truthful “still waiting” reply. On cancellation, closure, departure or lost history, release the hold without a fabricated result or new penalty. Use the normal scheduler for delivery and prevent duplicate prompts after reload. Keep urgent messages and requested clues available.
- [ ] Let the player invite Sam to stop by in a walk-up conversation regardless of introduction. Use the existing visit queue, staffed hours and conflict checks. Keep at most one pending invitation. Let Sam decline or defer naturally if busy. Do not displace Diane or extend the shift.

**Proof.** Replay a fixed day with each introduction. Compare routine reminders, requested help, a failed build, a new push while waiting, pause, a crash, a result during another visit and a reply just before departure. A truthful reply buys time without a score exploit. A declined invitation never stalls progression.

### 10 · Give the office one optional story

- [ ] Use the existing blue-mug notice in `src/office/scene/signs.ts`. Put a blue mug by the printer. Inspect the underside, find Gwen’s name, return it when she’s available or leave it on the counter. If the player does nothing, Gwen can find it herself. The player’s striped mug remains theirs.
- [ ] Persist one location and one resolution. Reflect it at the printer, on Gwen’s desk and on the notice. After the return, add “Resolved. Please stop bringing me blue mugs.” Keep it a small discovery. No counter, toast, reward, hint, required exchange or blocked coffee machine. Limit the story to moments when Gwen can actually be there.
- [ ] Use existing poses and a few prop changes for human presence. Give Sam a turn toward the screen on a visit, give Gwen a paper or returned mug, and let a departing coworker leave an empty chair. Keep chatter and movement subordinate to the player’s activity.

**Proof.** Test two blue mugs, normal return, counter return, reload midway, absence, complete neglect and a game with a keyboard alone. Exactly one office mug ends up with Gwen. Ordinary ticket outcomes and the player’s coffee effects are unchanged.

## 7. M4 · A reason to come back

### 11 · Let a returning player find a counterexample

- [ ] Offer a skippable printer exercise from the notebook on a subsequent day. Use existing prior-day history to determine eligibility. Preserve the original first encounter, normal ticket rotation and hidden difficulty. Keep this exercise separate from the three assigned jobs, C# checks, score and web search.
- [ ] Sam proposes ignoring a job when its filename matches the last one. The promise is “Print each accepted job ID once in this session, even when a retry arrives late.” Let the player submit a new ID with a chosen filename, retry an earlier ID with its original payload, and watch the actual queue and output tray. Show IDs as well as filenames. Let the player undo or clear the sequence, replay it on a revised implementation and hand Sam a failing example.
- [ ] Implement a small pure queue model and an independent reference rule. Compare ordered output after each action. Show the first mismatch, never a check for a prescribed click sequence. Accept any legitimate counterexample. Recognize the shortest witness without requiring it. Give Sam a short response and the player the option to keep the test for this day.
- [ ] In the recap include one factual observation when supported. For example, “You showed Sam two different jobs that his printer treated as one.” Otherwise use a verified ordinary work fact or omit the sentence. Do not infer testing intent, compare with old code that never ran or award bonus points.

| Input, in order | Correct output IDs | What it tests |
|---|---|---|
| 17 notes, retry 17 | 17 | Immediate duplicate, an example that looks fine |
| 17 notes, 18 notes | 17, 18 | Two distinct jobs with one filename. Sam drops the second. |
| 17 notes, 18 report, retry 17 | 17, 18 | A late retry defeats a fix that compares only the last ID. |
| 17 notes, 18 report, 19 notes | 17, 18, 19 | A set of all old filenames is also wrong. |

**Proof.** Verify each example, renamed files, empty input, replay, reset and reload. A player can explain why identity matters, then design a different sequence. A player who never opens the exercise can still earn the same score.

### 12 · Finish the art and measure the cost

- [ ] Complete the small portrait choices with optional facial hair and head covering. Test clipping and contrast on the badge, chat and Wednesday recap. Pick up the portrait palette in a sleeve or notebook detail. Use an opted-in color on a later commute if it fits the existing rider. Keep the first ride anonymous.
- [ ] Keep permanent scenery in the merged floor geometry. Draw changing writing separately with the existing canvas texture pattern. Repaint only changed labels, dispose superseded textures and avoid surfaces that flicker. No perpetual render loop at the monitor for a lamp or board. Preserve reduced graphics, demand rendering, steam behavior and lazy loading.
- [ ] Measure before and after at the same viewport, quality, browser and machine. Record initial download, frame time while looking around, draw calls, idle redraws, time to resume typing and memory after repeated inspect/return cycles. Investigate a sustained frame-time regression over 10% as a working threshold. Fix any unbounded resource growth or new idle loop.
- [ ] Update affected READMEs, `DECISIONS.md`, follow-up scope in `INTENT.md` and `CREDITS.md` for any new external asset. Keep source, license and replacement instructions with imported art. Keep release choices explicit.

**Proof.** Complete the acceptance matrix in §9. Show a desk recognizable at a glance, readable detail close up, and an unobstructed coding view. Report measured limits and what still needs a human playtest.

## 8. What Works in Simulation can borrow

Leave WoMM independently runnable. Keep the games in separate repositories. Do not create a shared package or import the chip game into this build. Document the following boundaries with the completed branch SHA and tests in the delivery notes.

| WoMM work | Portable part | What changes in the lab | Test when adopted |
|---|---|---|---|
| Desk and monitor | Rectangle calculation, camera framing, object actions, focus return and plain controls | New board, bench, probes and trace viewer | Stepping through a switch via mouse, keyboard or plain control produces exactly the same samples. |
| Portrait and props | Palette IDs, portrait layers, fixed slots, daylight and signs | New employer, cast, passes, seating and lab equipment | An empty desk and a customized one both leave the circuit readable. |
| Pin and build slip | Reading a reminder and the evidence for an immutable result | Ticket becomes project and block. Compare editable draft, submitted revision and installed board independently. | Submit A, edit B, reload, then show Jo’s evidence for A with B still intact. |
| Work board and conversations | Chosen subject, retained evidence and truthful follow-up | Probe trace and project handoff replace pull requests, deployment and Diane | Replaying an old failure identifies its exact circuit and inputs. |
| Practice | A small deterministic input sequence, independent expected result and first disagreement | A held button and new presses replace printer jobs | A second input sequence also works. Clock ticks come from simulation, never the office clock. |
| Save preparation and tests | Known upgrades, byte preservation, interruption tests and a single-writer policy | Separate storage name, lock, preferences, career model and content versions | Open both games on one origin and reset one without altering the other. |

Keep WoMM’s ticket rotation, C# tools, bank rules, score, manager behavior and one-day story local. Build the chip bench before adopting the full room. Reuse the smallest proven behavior when the second game needs it. Include a source manifest and credits with any later copy.

## 9. Verification and delivery

### Automated checks

The reference checkout requires Node 22.18 or newer, the .NET 10 SDK and Chrome. Verify the local equivalents in `package.json` and `checks/all.ts`. Use the existing runner and the isolated profile. The final full check includes slower real compilation, browser and whole-day exercises.

```sh
git status --short --branch
git rev-parse HEAD
node --version
dotnet --list-sdks
npm ci
npm run check -- types tests content
npm run check -- folders office story
npm run check -- folders computer developer-tools people-and-time
npm run check -- website whole-day
npm run check
```

Add pure tests beside the owner, integration tests with the real game rules, and browser interactions in the relevant `browser-check.ts`. The check build exposes `window.plainOffice` and the existing clock and fixture helpers. Use them for deterministic coverage. Keep debug shortcuts and invented results out of production.

| Pass | Minimum evidence |
|---|---|
| Original day | Skip the additions. Compare signature, standups, required tickets, early exit, late shift, scoring and new-day behavior against baseline. Exercise the existing mission and legacy paths. |
| Personal day | Change the portrait and name, print, pin, take coffee, receive a visit, return to the exact code and leave with work pending. Check the correct Wednesday outcome. |
| Evidence and timing | A failed run, partial pass, newer edit, different deployed version, returned change, two simultaneous subjects, delayed promise and unknown older history are labelled honestly. |
| Accessibility | Keyboard-only, visible focus, long text, 200% browser zoom on a desktop, reduced motion, no color-only state, no pointer lock, no WebGL and the lowest graphics setting. |
| Recovery | Old fixture, duplicate reload, save failure, new day, two tabs, computer crash, hidden tab, unmount during an action and 5 pm during a dialog. No duplicated events, unintentional time advance or lost source. |

### First playtest

Give the player a normal ticket and no tour. Observe whether they discover a personal choice, decide to take a break, remember their next action and can identify which code is running. After work, ask what they remember about the office. On a repeat day, ask for a different example that breaks Sam’s proposed fix. Record spontaneous actions separately from coached actions. If the desk distracts from coding, reduce persistent prompts first. If nobody notices the nameplate, improve its framing before adding dialogue.

### Report back

Provide branch and base, completed item numbers, decisions that differed from the plan, exact commands and outcomes, known issues, screenshots of the three desk states, and a short recipe for testing the branch on a fresh device. List the portable files and their tests. Use an isolated origin for review. A local browser save stays on its original device. A remote branch alone does not update the public game.
