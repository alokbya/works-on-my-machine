# Decisions to review

On 24 December 2026 the owner asked for the build to be carried through to a playable game while they were away, with every decision that had not been discussed written down here for review. `INTENT.md` is still the source of truth, and nothing here changes it.

Each decision says what was chosen, why, and how to undo it.

## How the build is run

### 1. Each step is merged into `main` without the owner reading it first

- **Chosen:** when a step's pull request is finished, its checks are run again separately from the session that wrote it. If they pass, the pull request is merged.
- **Why:** each step builds on the one before it, so waiting for a review would stop the work at step 2.
- **To undo:** every step is its own pull request, so one can be reviewed afterwards and reverted.

### 2. Merges are made on this computer, not with GitHub's merge button

- **Chosen:** the merge is made locally with GitHub's no-reply address and then pushed to `main`. GitHub still shows the pull request as merged.
- **Why:** the step 1 session found that GitHub's merge button would put the owner's personal email address in the public history.
- **To undo:** turn on "Keep my email addresses private" in the GitHub email settings. The merge button is safe to use after that.

### 3. A playable game comes before a complete one

- **Chosen:** `main` must always start and be playable. If time runs short, later work is left out and listed here instead of being merged half finished.
- **Why:** the owner wants to sit down and play on returning.
- **To undo:** nothing to undo. Anything left out is listed below.

### 4. Most of step 4 runs at the same time as step 3

- **Chosen:** `INTENT.md` finishes mission 1 (step 3) before the parallel sessions (step 4) start. Instead, seven sessions run together: mission 1 with the developer tools and the computer, story scenes, office, people and time, invented web, phone game, and React preview.
- **Why:** step 2 wrote exact interfaces and working placeholders for every folder, so these parts no longer have to wait for mission 1. This saves a large part of the waiting time.
- **Risk:** the parts first meet when they are merged, so problems between them show up later. Step 6, a full playthrough, is there to find them.
- **To undo:** nothing to undo. It changes the order of the work, not the game.

## Left for the owner

These are not being decided while the owner is away:

- **Section 13 of `INTENT.md`:** whether the three safeguards become firm rules, the code license, sound, accessibility, and a trademark check of the names.
- **Putting the game on a public website.** It runs on the owner's computer only.
- **Installing machine-wide tools** or .NET workloads.

## Choices made in each step

Each pull request has a section "Decisions for the owner" with every choice, the reason, and the file to change. The choices below are the ones a player would notice, or that are hard to change later.

### Step 2: foundation ([pull request 2](https://github.com/alokbya/works-on-my-machine/pull/2))

| Chosen | Why | To change it |
|---|---|---|
| A ticket closes only when the code on the test site passes hidden tests that the player never sees | Otherwise a wrong fix could close it. In mission 2, the original mistake passes the visible test | The rule `mission/ticket-closed` in `src/core/rules.ts` |
| The clock stops at 5 pm until the player chooses to stay or leave | Nobody should miss the choice | `STAGES` in `src/shared/story.ts` |
| A player who stays late can work until 11:59 pm, and then the clock stops | The day needs an end | `LATEST` in `src/shared/time.ts` |
| The clock stands still while the player looks at another browser tab | A real phone call should not cost story time | `src/core/clock.ts` |
| Sam's change in mission 3 is pushed the moment the mission starts | Pushed later, it could erase the player's work without a conflict. A player who pulls before editing sees no conflict | `checks/mission-format.ts` |
| Until the game is released, a change to the save format ends older saves, after asking the player | Converting saves of an unfinished game is wasted work | `canOpen` in `src/core/save.ts` |
| Four packages that `INTENT.md` does not name: `react-markdown`, `yaml`, `buffer` and `zod` | Page files, Git in the browser, and readable error messages in the checks | `package.json` |
