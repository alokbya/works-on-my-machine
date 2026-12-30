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

- **Chosen:** `INTENT.md` finishes mission 1 (step 3) before the parallel sessions (step 4) start. Instead, seven parts are built side by side: mission 1 with the developer tools and the computer, story scenes, office, people and time, invented web, phone game, and React preview.
- **Why:** step 2 wrote exact interfaces and working placeholders for every folder, so these parts no longer have to wait for mission 1. This saves a large part of the waiting time.
- **Risk:** the parts first meet when they are merged, so problems between them show up later. Step 6, a full playthrough, is there to find them.
- **To undo:** nothing to undo. It changes the order of the work, not the game.

### 5. From step 3 on, subagents build the parts instead of separate sessions

- **Chosen:** each part is built by a subagent of the managing session, in its own copy of the repository, with its own branch and pull request.
- **Why:** the app does not start new sessions while the owner is on Remote Control and has not just sent a message. Waiting for a message would have stopped the build.
- **What it means for the owner:** these parts do not appear as sessions in the sidebar. Their pull requests hold the full record.
- **To undo:** nothing to undo. Later work can go back to separate sessions.

## Left for the owner

These are not being decided while the owner is away:

- **Section 13 of `INTENT.md`:** whether the three safeguards become firm rules, the code license, sounds other than the music, accessibility, and a trademark check of the names.
- **Installing machine-wide tools** or .NET workloads.

## What nobody has tested yet

- **Difficulty and pace.** The automated player closes all three tickets in about 20 minutes of the story, because it does not read or think. Only a person can tell whether a ticket is too hard, or a day too long. A full day until 5 pm takes 80 real minutes, set by `REAL_MS_PER_STORY_MINUTE` in `src/shared/time.ts`.
- **Browsers other than Chrome,** a Mac, a touch screen, screen readers, and a laptop with a weak graphics chip.
- **A slow connection.** The game runs on a real web host since 28 December 2026, but it was only checked over the owner's fast one.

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

### Phone game: *Pigeon Commute* ([pull request 3](https://github.com/alokbya/works-on-my-machine/pull/3))

A pigeon collects crumbs on its way to work. Each crumb is worth more than the last and makes every flap weaker, and crumbs count only after the pigeon lands on a wire.

| Chosen | Why | To change it |
|---|---|---|
| Difficulty set by calculation and an automatic pilot, not by a person playing | Nobody was there to play it. **Worth trying yourself** | The numbers at the top of `src/phone-game/flight.ts`, and `src/phone-game/city.ts` |
| The hands holding the phone have one medium brown skin tone and blue sleeves | `INTENT.md` does not describe the player | The colors at the top of `src/phone-game/Hands.tsx` |
| A flight that Diane or 5 pm interrupts is kept for later | An interruption should not cost the player their score | `save` in `src/phone-game/PigeonCommute.tsx` |
| No sound in the game itself | Section 13 leaves sound to the owner. The phone has music now: [Headphones and Hold Music](#headphones-and-hold-music) | Not built |

### People and time: chat, visits, hints and opinion ([pull request 4](https://github.com/alokbya/works-on-my-machine/pull/4))

The numbers are in `src/people-and-time/timing.ts` unless another file is named. They were tuned with simulated days, so the pace still needs a person playing.

| Chosen | Why | To change it |
|---|---|---|
| Diane asks for an update about every 70 story minutes. A low opinion or a modest introduction makes it more often, a high opinion or a confident one less often | Section 8 gives the direction, not the numbers | `timing.ts` |
| Nobody writes in the first 7 minutes after standup, unasked messages are at least 5 minutes apart, and three stretches of about 40 minutes are quiet | Annoying, but not unfair | `QUIET_AFTER_STANDUP`, `BETWEEN_INTERRUPTIONS`, `QUIET_TIMES` |
| The replies always answer the last thing that somebody wrote. Diane writes about nothing else while she waits for a reply. When somebody else writes again, their older question is over | The owner got three replies that did not fit Diane's newest message, because a note about a closed ticket had come after her question | `isInConversation` and `deliver` in `src/people-and-time/messages.ts` |
| Diane remembers "nearly done": if the ticket is still open the next time she asks, the opinion drops by 3 | A comfortable answer should have a price | `OPINION.brokenPromise` |
| Opinion: closing a ticket gives +6, and making Diane walk to the desk costs 4. The pull request lists the rest | Section 8 gives no numbers | `OPINION` |
| One trip away from the desk gives at most one hint, even with several breaks | Three coffees in a row would otherwise give every hint | `onBreakFinished` in `src/people-and-time/day.ts` |
| Hints stay readable in Deskside under "Notes to self" | There are only three per mission | `writeNote` in `src/people-and-time/messages.ts` |
| Walking up to a coworker starts a short talk, and coworkers sometimes get coffee | The office looks alive | `ERRANDS`, and `src/people-and-time/words/talks.ts` |
| A short talk ends when one of the two walks away, and nobody can talk to a coworker who is leaving. A visitor who has said goodbye goes at once | Otherwise the conversation stays on the screen after the coworker has gone | `WALKED_AWAY` and `#personAhead` in `src/office/scene/player-rig.ts` |

### React preview: the bank's web pages ([pull request 5](https://github.com/alokbya/works-on-my-machine/pull/5))

| Chosen | Why | To change it |
|---|---|---|
| TypeScript warns about values that may be `null`, which the TypeScript of 2015 could not do | The warning teaches the lesson of mission 3, and a player who types `string` or `any` can still forget the customers who were never contacted. **It is not true to 2015** | `strict` in `src/react-preview/compiler/check.ts`, and the invented web's pages that mention the warning |
| Modern JavaScript is accepted in the bank's pages, not only that of 2015 | Any correct fix should count | `target` and `lib` in the same file |
| React 19 draws the bank's pages | It is the installed version, and pages written in the 2015 style look the same | `src/react-preview/compiler/type-definitions.ts` |

**About the safeguard for React code:** the player's page runs in a frame that cannot reach the game, its save or the network. In Chrome and Edge, an endless loop in that frame does not freeze the game. Firefox and Safari were not tested.

### Story: commute, standups, 5 pm and the score ([pull request 6](https://github.com/alokbya/works-on-my-machine/pull/6))

**The score.** `INTENT.md` gives the maximum for each part. The rest was chosen, and the numbers are at the top of `src/story/score.ts`:

```
tickets   60 × closed tickets / all tickets
opinion   25 × opinion / 100
update    straightforward                         15, minus 3 per unfinished ticket
          roundabout, everything done              5
          roundabout, unfinished, opinion ≥ 60    10
          roundabout, unfinished, opinion < 60     0
After the confident introduction, each unfinished ticket costs 2 more.
```

| Chosen | Why | To change it |
|---|---|---|
| The introduction changes the opinion: confident +5, joking +3, modest +2 | STU-1 asks for an effect | `INTRODUCTION_OPINION` in `src/story/day.ts` |
| The next ticket arrives as soon as the last one is closed, or in review (see "Branches and a protected master") | No empty time. The player decides when to rest | `startNextMission` in `src/story/day.ts` |
| Diane's first sentence on Wednesday is the only hint of the hidden opinion before the update | The choice should not be a blind guess | `src/story/conversations.ts` |
| If the C# compiler is still loading, the elevator stops between floors and says why | It is honest, and the player can still go on | `src/story/commute/Commute.tsx` |
| The signature, commits, tickets, the player's own lines at standup and automatic emails show the full name. Coworkers use the preferred name, or the first name when that is blank | The owner asked for both names. Machines and forms are the ones that would use the full name | `{fullName}` and `{name}` in `src/shared/player-text.ts` |
| Both names can still change later, in Mail under Signature | A day that has already started has no preferred name yet | `Names` in `src/computer/mail/Mail.tsx` |
| The player is only seen from behind or with a helmet and scarf | The player's looks stay open. The hands in the phone game are the exception | `src/story/commute/figures.tsx` |
| The final verdicts sound like a build server, such as "Build passed, with warnings" | It fits the title | `src/story/panels/ScoreScreen.tsx` |

### Invented web: search, pages and notebook ([pull request 7](https://github.com/alokbya/works-on-my-machine/pull/7))

| Chosen | Why | To change it |
|---|---|---|
| The search does not know which pages are good, so a wrong page often stands above a right one | WEB-1 wants the player to judge | `src/invented-web/search.ts` |
| In each mission, one question has an accepted wrong answer with more votes than the right one below it | It teaches the player to read on. The notebook says so on the page "Who to believe" | The `votes` in `src/invented-web/pages/` |
| Some pages use the bank's own variable names | Pasted code then compiles and fails later, which is a different lesson from code that does not compile | The code blocks in the same folder |
| The notebook uses a handwriting font that is already on the player's computer | No font file had to be added. It looks different on another system | `src/invented-web/notebook/Notebook.module.css` |
| The notebook is a flat page over the office, not a book in the 3D scene | The text has to be readable | `src/invented-web/notebook/Notebook.tsx` |

### Mission 1, the computer and the developer tools ([pull request 8](https://github.com/alokbya/works-on-my-machine/pull/8))

| Chosen | Why | To change it |
|---|---|---|
| Gwen's failing test is in the code from the start, so Build Mule is red when the day begins | The player has something to run, and a careful tester works this way | `history` in `src/developer-tools/set-up.ts` |
| Tests in the code editor use the player's own database, and Build Mule uses a fresh copy | It is the joke in the game's title, and changing data cannot close a ticket | `build` in `src/developer-tools/tools.ts` |
| A build in Build Mule takes about ten real seconds | Long enough to feel like a build, short enough to wait for | `WAITS` and `TAKES` in `src/developer-tools/build-mule.ts` |
| Mission 1 counts as solved only when the C# is fixed. Hiding the crash in the web page is not enough | The crash is in the C# code | `content/missions/mission-1/hidden-tests/` |
| The code editor saves every change by itself | Losing code to a reload is not fun | `edit` in `src/developer-tools/tools.ts` |
| Git refuses to pull while changes are not committed | One simple rule that is always the same | `pull` in `src/developer-tools/repository.ts` |
| Rowkeeper keeps your query while you look at other tables. A table only fills the query box when the box is empty or still has a table's own query | You can look something up while you write a query, and beginners still see an example | `open` in `src/developer-tools/Rowkeeper.tsx` |
| Rowkeeper can restore the morning's database | A player can delete every row | `restoreDatabase` in `src/developer-tools/tools.ts` |
| Emails are only background. No ticket needs them | Help comes from the chat, the web and coworkers | `src/computer/mail/messages.ts` |
| Starting the game from its source needs the .NET 10 SDK, which is already on the owner's computer | The compiler is 19 MB, too large for Git | A ready-made copy could become a separate download |
| The in-game browser also runs the code in the editor, at `localhost:5000`. It refuses code with a mistake in the TypeScript. A ticket still closes only for what is on the test site | The owner asked how to look at a TypeScript change before pushing it. No test in the bank's code covers the pages | `src/computer/browser/BankSite.tsx`, `LOCAL_SITE` in `src/shared/state.ts` |

### Missions 2 and 3 ([pull request 10](https://github.com/alokbya/works-on-my-machine/pull/10))

| Chosen | Why | To change it |
|---|---|---|
| Mission 2 counts as solved wherever the total is repaired: in the calculation, the page or the SQL | The page shows the right total in each case | `content/missions/mission-2/hidden-tests` |
| Mission 2 also tests other customers and months | Writing the ticket's number into the code must not close the ticket | The same folder |
| Mission 3 has no C# test. The game opens the customer list and compares its text | The player may do the work in SQL, C# or React | `pageChecks` in `content/missions/mission-3/mission.json` |
| Mission 3 asks for exactly `2015-10-28`, and `Never` for customers without a date | The game needs one exact text, and the web pages show this one | The ticket and `pageChecks`, in the same file |
| Mission 3 says that the end of the table is fine | Sam's new column is there too, so the merge conflict happens almost always. A player who pulls first may never see it, and can still finish | The ticket, and `commits/branch-column` in the same folder |
| Code that fills the memory restarts the C# compiler, even when .NET reports an ordinary error | Otherwise the next, correct build failed too | `#send` in `src/developer-tools/csharp/client.ts` |

**Known limit:** the check for mission 3 compares only text. A player who puts the right dates under a wrong heading can close the ticket.

### The 3D office ([pull request 9](https://github.com/alokbya/works-on-my-machine/pull/9))

| Chosen | Why | To change it |
|---|---|---|
| F9 looks up from the monitor | Letters and Escape belong to the code editor | The key handler in `src/office/Office.tsx` |
| E uses things, and T talks to people | Coworkers also stand at the coffee machine, where one key for both hid the machine | `#prompts` in `src/office/scene/player-rig.ts` |
| The mouse aims as soon as you can walk: after a standup, a pause, the phone or the notebook, and with the first press of W, A, S or D. A talk with a coworker frees the mouse, so that you can click an answer | You asked for the mouse to aim and W A S D to move. Before, you had to click in the office first, and the help on the screen named the arrow keys, which still work | `catchMouse` in `src/office/controls.ts` and in `src/office/scene/player-rig.ts` |
| A visitor turns your view and frees the mouse, but you may still walk away | A visit has to interrupt your work, and the answers need clicks | `#greetVisitor` in the same file |
| Coffee takes two presses, about five seconds apart | It is a break, so it should take a moment | `BREWING_MINUTES` in `src/office/player.ts` |
| You can walk through coworkers | Nobody can get stuck behind someone | `#move` in `src/office/scene/player-rig.ts` |
| Sunset at 4:40 pm, dark by about 4:50 | It is November, and the windows should be dark before 5 pm | `src/office/daylight.ts` |
| Two empty spots on the desk | They are for the plant and the photo. The rubber duck has its own place now | `RESERVED_ON_DESK` in `src/office/layout.ts` |
| Plain buttons replace the 3D office on a browser without WebGL 2, or while the office takes more than 6 seconds to load | Every break stays reachable | `src/office/Office.tsx` |
| The picture quality goes down by itself on a slow computer | The rest of the game has to stay usable | `QUALITIES` in `src/office/scene/OfficeScene.tsx` |
| In a low window, the monitor covers almost the whole view and the desk gets less room | The owner found a low screen hard to read | `COMFORTABLE_HEIGHT` in `src/office/monitor-box.ts` |

**Models:** the furniture is by Kenney and the people are by Quaternius, both free to use (CC0). Quaternius' own downloads were over their limit, so the files come from a copy on GitHub. The license file in that copy names only the men's pack. For the women's pack, the license rests on [Quaternius' own page](https://quaternius.com/packs/ultimatemodularwomen.html). Check that page before you publish the game on a website.

### The rubber duck

You asked for the duck. These details are my choices.

| Chosen | Why | To change it |
|---|---|---|
| You type three sentences: what should happen, what happens instead, and what you know for sure | Putting the problem into your own words is what helps. A list of ready-made sentences would do the thinking for you | `questions` in `src/people-and-time/words/duck.ts` |
| The duck never answers | It is a rubber duck. The game does not understand what you write, and does not pretend to. Your sentences stay in your browser | `src/people-and-time/rubber-duck.ts` |
| At the end you may notice a step that you skipped: the database, a search, a push, a log that you have not read. Each comes once per ticket | It is always true, because the game knows what you have done. It says nothing about the solution, so breaks and Marcus stay the only clues | `noticed` in `src/people-and-time/words/duck.ts`, and `possibleNotices` in `rubber-duck.ts` |
| The duck costs story time, but changes no score | Talking to it should never feel like a mistake | `rubber-duck.ts` in the same folder |
| The duck stands beside the monitor, so you see it while you work. A click on it, the button above it, or T after looking around starts the talk | It should be as close as the notebook. In a narrow window only a part of it is visible, so there is a button too | `DUCK` in `src/office/layout.ts` |
| Diane has two special first lines when she interrupts you and the duck, and Sam hears you once a day | It is an open office | `duringDuck` in `src/people-and-time/words/visits.ts`, and `reactions` in `chatter.ts` |

### Code completion and merge conflicts ([pull request 12](https://github.com/alokbya/works-on-my-machine/pull/12))

| Chosen | Why | To change it |
|---|---|---|
| The screen for merge conflicts opens by itself. Editing Git's marks by hand still works | A player who has never seen a conflict would not look for the screen | `git` in `src/developer-tools/tools.ts` |
| The code editor asks for a test run before the commit of a merge, but does not require it | A real editor would not stop anybody either | `src/developer-tools/studio/merge-progress.ts` |
| Only Enter and Tab take a suggestion | A player who ignores the list never gets a wrong name by accident | `acceptSuggestionOnCommitCharacter` in `src/developer-tools/studio/monaco.ts` |
| The suggestions leave out what 2015 did not have | The game takes place in 2015 | `ExistedIn2015` in `src/developer-tools/compiler/host/CodeCompletion.cs` |
| Real suggestions while typing exist for C# only. In the `.tsx` files, the editor suggests words from the same file | TypeScript runs in a different part of the game, which does not offer suggestions yet | `src/react-preview` |
| The results below the code take a quarter of the height instead of a third, and code is larger on a large screen | The owner found code hard to read | `src/developer-tools/studio/Studio.module.css`, and `LARGE_TEXT` in `monaco.ts` in the same folder |
| A day saved in an older version does not open. The game asks before it deletes that day | The saved data has a new shape | `stateVersion` in `src/developer-tools/index.tsx` |

### The bank's code as a real solution

The owner asked for this after playing: a `Program.cs`, a server that works, and code as realistic as possible.

| Chosen | Why | To change it |
|---|---|---|
| The bank's code is a solution with four C# projects, a project for the pages, SQL scripts, configuration and a README. About 50 files, most of them short | Enough to have to look for things, and small enough for a day with three tickets | `content/codebases/bank/code` |
| `Program.cs` starts a real server object, `Startup.cs` lists the addresses, and controllers answer them. Only the network connection is simulated: the game runs the program once for each page | A browser cannot listen on a port, and player code must run in the player's own browser (firm rule 1) | `WebServer` in `src/developer-tools/compiler/bank-support/Server.cs` |
| The bank's web framework is invented, and looks like the ones of 2015 | Microsoft's own framework of that time does not run in a browser, and firm rule 4 avoids product names | The same folder |
| `localhost:5000` shows below the page what the server printed | `Console.WriteLine` in the server had no place to go before | `ServerWindow` in `src/computer/browser/BankSite.tsx` |
| Studio has Back and Forward, for the files and places where the player has been. The buttons on the side of a mouse do the same | The owner asked for a way back to the previous file. Without this, the button on the mouse would leave the game | `src/developer-tools/studio/visits.ts` |
| The mouse over a name shows its type, in C# and in TypeScript. If the bank's code or its framework has a comment about the name, the comment is there too | The owner asked for the types. The player cannot open the framework's code, so its comments are the only place that explains it | `src/developer-tools/compiler/host/CodeDescription.cs`, and `describeName` in `src/react-preview/compiler/check.ts` |
| .NET's own names, such as `DateTime`, show their type but no explanation | The files with those comments have more than 8 MB, almost half of what the compiler has now. The C# handbook in the game's browser has pages about many of these names | `Compiler.csproj` in `src/developer-tools/compiler/host` |
| Studio has folders, a search in all files, and F12 or Ctrl with a click to go to a definition | With this many files, nobody can find anything without them | `src/developer-tools/studio/FileTree.tsx` and `SearchPanel.tsx` |
| Studio finds all references, implementations, and base classes or interfaces, with the names and keys of the editor that C# programmers know. Several results are in a list below the code, and a single implementation or interface opens at once | The owner asked for it. The bank's code has an interface for every repository, and "Go to definition" ends there | `src/developer-tools/compiler/host/CodeSearch.cs` and `studio/code-search.ts` |
| References of a method include those of the interface that it implements. The list starts with the uses, and the definitions come last | Almost every call goes through the interface. The list has room for two or three lines on a low screen | `CodeSearch.cs` |
| Studio's menu of a right click moves until all of it is on the game's monitor | It was cut off near the right edge, so its entries could not be read | `keepVisible` in `src/developer-tools/studio/monaco.ts` |
| Studio starts with the four projects visible and closed. Opening a file from an error message or the search opens its folders | The whole solution fits on the screen | `FIRST_OPEN_FOLDERS` in `FileTree.tsx` |
| The Git history begins in February 2015 and has nine commits by Marcus, Sam and Gwen | A real repository has a past | `src/developer-tools/set-up.ts` |
| The three mistakes and their fixes are the same as before. Only the files around them are new | The tickets, hints and web pages are already tested | `content/missions` |
| A day that began before this change keeps its old files, and can still be finished | Swapping the code under a player's changes would break them | `bank-support/OldRoutes.cs`, and `fitToLayout` in `src/developer-tools/repository.ts` |

## Rash, the terminal

| Chosen | Why | To change it |
|---|---|---|
| Rash keeps its text, its folder and the earlier commands when its window closes and when the page reloads. `clear` and Ctrl+L empty it, and so does a new day | The window can only be closed, not put away, so closing it should not lose anything | `TerminalState` in `src/developer-tools/state.ts` |
| Tab completes commands, files, folders and Git's words. When there are several, it writes what they have in common, and the next Tab lists them | As in Bash. It only knows names that exist, so it is not the kind of help that firm rule 2 excludes | `src/developer-tools/terminal/complete.ts` |
| Small and capital letters are the same for Tab. After `git add`, `checkout`, `diff` and `reset` it offers only changed files, as long as one fits | The bank's file names have many capital letters, and other files have nothing to add | The same file |
| On an empty line, and with Shift, Tab leaves the terminal | Without this, a player without a mouse could not get out | `Terminal.tsx` in the same folder |
| It keeps the newest 100,000 characters and 500 commands | The game saves the whole day after every change | `src/developer-tools/terminal/scrollback.ts` |
| Everything below `/home/dev` stays after a reload, and so does what Files and Blotter did there. Variables and files elsewhere, such as in `/tmp`, are gone | A reload is like starting the computer again | `src/developer-tools/terminal/shell.ts` |

## Commands from Marcus

The owner's idea: Marcus never makes a mistake in a command. He pastes what he ran for his own work, does not adapt it, and says something like "just use the rebuild target".

| Chosen | Why | To change it |
|---|---|---|
| "Is there a command for that?" is in Marcus's chat while a ticket is open, and at his desk. The command always arrives in the chat, with a Copy button | A command that is only spoken cannot be copied | `src/people-and-time/commands.ts` |
| Which command he sends depends on the last thing that happened to the code, such as a build that failed or a commit. Each ticket also has one of its own | A command should fit what the player is doing. The ticket's own command only helps to look, and never says what is wrong | `src/people-and-time/words/commands.ts`, and `commands` in `mission.json` |
| He sends each command once for each ticket. Before the player has seen the problem, he sends none | There is nothing to look for yet | `nextCommand` in `commands.ts` |
| Asking costs nothing: no opinion, no clue, no score | Asking a colleague for a command is normal | `ASK_FOR_COMMAND` in `src/people-and-time/talks.ts` |
| None of his commands throws away work. A check in Chrome runs every one of them, unchanged | The player should be able to paste without fear, and he is a senior engineer | `playCommands` in `checks/missions.ts` |
| The build command is called `mule`, and takes a project or the solution, `/t:` for targets and `/p:` for properties | It works like the real tool of 2015, but firm rule 4 excludes product names | `src/developer-tools/terminal/mule-command.ts` |
| `Build` skips projects that have not changed, and their warnings with them. `Rebuild` compiles everything and shows every warning | Otherwise there would be no reason to use the rebuild target. One harmless old warning in the bank's code makes the difference visible | `projects.ts` in `src/developer-tools`, and `AssemblyInfo.cs` in `CustomerLookup.Data` |
| "Passed" counts as a step forward only if the code was changed. Otherwise Marcus and the duck act as if nothing had happened | A build of code that nobody touched says nothing, and Marcus would tell the player to read their changes | `unchanged` in `code/built`, in `src/shared/events.ts` |
| A day that began before the bank's code was a solution gets the same commands, and some name projects that this day does not have | Such a day is only finished, never started again | |
| Only a build of the whole solution shows up in Studio | Studio shows one result, and half a build would replace it | `mule-command.ts` |

## Marcus reads the change

The owner's idea: the game finds solutions that work but are not ideal, and Marcus accepts the change and still gives feedback. It has no AI, so it can only see what a compiler can see.

| Chosen | Why | To change it |
|---|---|---|
| Marcus says what he sees and why it bothers him, and never that code is bad | The game knows who calls a method. It does not know whether there was a good reason | `src/people-and-time/words/review.ts` and `requested-changes.ts` |
| No grade and no points. The answer to a question never changes the opinion. Only a false reason does, after he asked for a change (see "Marcus asks for a change") | A wrong question should not cost anything | `replies` in `words/review.ts`, where `opinion` is 0, and `OPINION.falseReason` in `timing.ts` |
| He asks about at most two things, the most important ones first | Ten remarks are not read | `AT_MOST` in `src/people-and-time/review.ts`, and the order of `REVIEW_KINDS` in `src/shared/computer.ts` |
| He writes in the pull request, while Build Mule still builds the branch (PC-11). On a day without pull requests, he writes in the chat about four story minutes after the fix is on the test site | The player should not have to wait for him | `READS_REQUEST` and `READS_CHANGE` in `timing.ts` |
| "What would you do instead?" is one of the three replies | A question alone does not help somebody who has not seen the problem before | `instead` in `words/review.ts` |
| When the player later pushes a version without what he asked about, he says thank you, once | Otherwise "I'll change it" would lead to nothing | `onReviewed` in `review.ts` |
| Only the player's own lines count, since the ticket arrived | Old code and Sam's commits are not the player's fault | `ownLines` in `src/developer-tools/review.ts` |

What he can ask about, from the most to the least important. The last column says whether he wants a change first, or approves and only asks:

| Kind | When | Wants a change |
|---|---|---|
| `test changed` | The failing test that came with the ticket checks something else now. One more check in it is fine | yes |
| `test removed` | There are fewer tests than before | yes |
| `swallowed` | A `catch` that is empty, or that hides a mistake in the code | yes |
| `fixed value` | A customer, a branch, an ID or a month from the ticket is written into the code | yes |
| `passes anyway` | The player wrote or changed a test, but every test also passes with the old code | yes |
| `only tests` | A new method that only tests call, also if its interface has it | |
| `copied` | A new method that is another one with a few words changed | |
| `no test` | The C# changed and no test did. Not for a ticket that came with a test | yes |
| `note` | A new file that is no code: `.txt`, `.log`, or without an ending. The owner liked the idea that somebody notices | yes |
| `not run` | No test reaches one of the player's new lines in the C# | |
| `any` | The type `any` or `@ts-ignore` in TypeScript | |
| `unused` | A new method that nobody calls | |
| `debug output` | `Console.WriteLine` or `console.log` | yes |
| `commented out` | Code in a comment | |

Every correct answer in `content/` is read in a check, and none of them may bring up anything but `no test`, with two exceptions: one really has an `any`, and one really changes a line that its tests do not reach. Code that is hard to read, or a solution that is too clever, goes unnoticed.

One old text had to go: Marcus used to say that he read the last change when the third ticket was closed.

### What the tests are worth

The owner asked for code coverage as a way to judge tests. Coverage alone only shows that a line ran, and not that a test checks anything, so there are two questions: `passes anyway` and `not run`.

| Chosen | Why | To change it |
|---|---|---|
| The tests also run with the C# from before the change, with what coworkers pushed since. At least one has to fail there | That is what a test for a fix is for. Before this, even an empty test kept Marcus quiet | `runTests` in `src/developer-tools/review.ts` |
| It does not have to be the player's own test. One that came with the ticket counts too | The question is whether anybody would notice if the fix got lost | The same function |
| Marcus says nothing when the new tests do not compile with the old code, when that code never ends, or when the ticket is also solved without the C# change | In these cases the game cannot tell, or the test has nothing to do with the fix | The same function |
| He also says nothing about a missing test while the test that came with the ticket still fails, or while the player's own test fails with the new code, too | The test is there and complains. He must be right when he asks for a change, and before he calls a reason false | The same function |
| Coverage comes from the C# compiler that the game already has | The usual tool is part of the normal .NET build, which does not run in a browser. This way there is nothing new to download | `src/developer-tools/compiler/host/Coverage.cs` |
| A line counts as run if any part of it ran. A property that only passes a value on is left out | The question has to be true, and nobody writes a test for such a property | `LinesNotRun` in the same file |
| No percentage anywhere | It would be a grade, and people work for the number | `words/review.ts` |
| A useless test that got a new name, or was deleted, does not count as an answer | Marcus would say thank you for nothing | `isStillThere` in `src/people-and-time/review.ts` |

The bank's tests are all C#. So nothing measures a change in a React page.

## Blotter, the notepad

| Chosen | Why | To change it |
|---|---|---|
| It is called Blotter, after the paper on a desk where a bank writes things down first | It needed an invented name (firm rule 4) | `TOOLS` in `src/computer/state.ts` |
| Up to eight sheets. A sheet is called like its first line | Notes and half a query do not belong on the same paper | `src/computer/blotter/sheets.ts` |
| Every sheet stays with the day, also without being saved. A new day begins with an empty sheet | Forgetting to save costs nothing. Saving is for finding a note in Files and Rash | `blotter` in `ComputerState` |
| A sheet that belongs to a file shows a dot while the file is different. When another program changes the file, the sheet follows, or asks if the player has changed the sheet, too | Nothing that the player wrote is replaced without a question | `followDisk` and `changedElsewhere` in `sheets.ts` |
| Save suggests the folder Documents and a name from the first words, and adds `.txt` to a name without an ending | One key less for the usual case | `FilePicker.tsx` in `src/computer/files/`, `suggestName` in `sheets.ts` |
| When all eight sheets are in use, a file takes the place of one that is saved | Otherwise the player would have to tidy up first | `openFile` in `sheets.ts` |
| Throwing away a sheet asks first, but only if there is something on it that is not in a file | It cannot be undone | `Blotter.tsx` in the same folder |
| Tab indents by four spaces, and Shift+Tab leaves the paper | Code should fit into Studio without repairs, and a player without a mouse has to get out | The same file |

## Six tickets, three for each day

The owner asked for more tickets, picked by chance, with a difficulty that rises during the day and stays hidden. This section does not say what the new tickets are about, because the owner wants to solve them.

| Chosen | Why | To change it |
|---|---|---|
| Six tickets: two easy, two medium, two hard. The first three became one of each. A seventh came later (below) | Two days without a repeat. More tickets are better written after the owner has judged how hard these are | A new folder in `content/missions`, described in `docs/mission-format.md` |
| The difficulty is a number from 1 to 3 in each `mission.json`. A check in Chrome looks for it in the Tickets window | Moving a ticket to another level changes one number | `difficulty` in `mission.json` |
| The game remembers in the browser how often the player had each ticket, and picks from those they had least. Chance decides the rest | Otherwise the second day could be the first one again | `chooseMissions` in `src/core/todays-missions.ts` |
| A ticket counts only once it has arrived | A player who leaves after the first ticket has not seen the other two | `withToday` in the same file |
| The bank's code is healthy, and each ticket adds its own mistake as whole files | A day must not contain mistakes that belong to a ticket the player does not have | `problem/` in each folder in `content/missions` |
| The bank's app has three more pages, for the branches, one month and certificates. They are there every day | The app looks the same whichever tickets the day has. A page without a ticket simply works | `content/codebases/bank/code` |
| Build Mule is red in the morning on every day, because of the easy ticket | The first ticket always starts from a failing test, as before | `failingTest` in the easy tickets' `mission.json` |
| A day that began before this change keeps its three tickets, its files and its code, and can still be finished | The owner was in the middle of a day | `upToDate` in `src/core/save.ts` |

Nobody has judged the difficulty yet. The levels are an estimate from how many ideas a ticket needs, and whether an error message points at the mistake.

## The seventh ticket, and packages with versions

The owner asked for a ticket in which the player updates a package, tests fail because of that, and the player writes one more test. This section does not say what the package does, what changes in it, or what the test is about, because the owner wants to solve the ticket.

```
the player updates the package ──► the compiler uses the other version ──► old tests fail
        ──► documentation and suggestions ──► fix ──► a new test ──► the ticket closes
```

| Chosen | Why | To change it |
|---|---|---|
| The package is real code in two versions, and both come with the game's C# compiler | The tests then fail because of what the package does, and suggestions and descriptions come from the version in use | `src/developer-tools/compiler/packages`, described in `docs/compiler.md` |
| Three ways to change a version: a Packages tab in Studio, the command `pack` in Rash, and the two project files by hand | The owner wanted one way in Studio and one in Rash. Editing the files was the third way in 2015, and a mistake there gets an error that says how to repair it | `studio/PackagePanel.tsx` and `terminal/pack-command.ts` in `src/developer-tools` |
| The place that packages come from is invented and called Packhouse | No real names in the game. The players' browser needs no network for it | `src/developer-tools/packages.ts` |
| An update changes nothing but the version in the project's files. A step back works in the same way | Finding out what it means for the code is the ticket | `withVersion` in the same file |
| Whether the player has written the wanted test is found out by trying: the game changes the code a little and runs the player's tests, which must notice | Any test that proves it counts, whatever it looks like. Reading the test would refuse good ones | `limitTest` in `docs/mission-format.md` |
| When only that test is missing, the refused "Close ticket" says so | The player would otherwise look for a mistake in code that is right | `refused` in the ticket's `mission.json` |
| The bank's app has one more page, and it is there every day | The same reason as for the other pages: the app does not give away which tickets a day has | `content/codebases/bank/code` |
| `INTENT.md` does not say how difficult the ticket is | Nobody has judged it yet, and the owner wants to find out | `difficulty` in its `mission.json` |

A day that began before this change keeps its tickets and its code. It has no packages, and `pack list` says so.

**Download:** everything together adds 85 KB to the game's files, or 18 KB as a browser downloads them with Brotli. Before, that was about 9.9 MB. Without Brotli, with gzip, it is 28 KB more.

## The coffee boost

The owner asked what a boost from a cup of coffee could be, and agreed to a slower clock (BRK-4). Time is what a break costs, so a coffee gives time back.

| Chosen | Why | To change it |
|---|---|---|
| The clock runs at 75% of its speed, for 30 story minutes after the first cup and 15 after the second | That gives back about 10 and 5 story minutes. Nobody has played with these numbers yet | `COFFEE_PACE` and `COFFEE_HELPS` in `src/shared/time.ts` |
| A second cup adds its minutes to what is left of the first one | A player should not have to work out when to drink it | `drinkCoffee` in `src/core/rules.ts` |
| From the third cup on, the character only thinks about the bathroom. The next hint comes there, also on the same trip | Coffee all day would otherwise be the best plan. No hint is lost | `onBreakFinished` in `src/people-and-time/day.ts` |
| Everyone talks and walks as fast as before, and Build Mule and the coffee machine take as long as before | These are measured on the story's clock, so a slower clock would make the player wait longer | `clockPace` in `src/shared/state.ts` |
| Steam over the cup is the only sign. It moves beside the monitor too, at 10 pictures per second, but stands still on a slow computer | The owner wanted no meter on the screen. A slow computer needs its time for the code editor | `src/office/scene/steam.ts`, and `STEAM` in `OfficeScene.tsx` |
| The boost ends with the day, and the cups are counted from zero the next day | It belongs to one Tuesday | `story/left-office` in `src/core/rules.ts` |

## One solution for each ticket

The owner asked for a record of one good solution for each ticket: readable, short, efficient and tested. Players do not get to see it, at least for now. This section does not say what is in it.

| Chosen | Why | To change it |
|---|---|---|
| Each solution is a real answer, `answers/solution` in the mission's folder, and [docs/solutions.md](docs/solutions.md) explains it | Text alone would go out of date without anybody noticing. The checks compile an answer, run it and let Marcus read it | The files in that folder |
| It stands next to `fix`, and does not replace it | Pages of the invented web lead to `fix`, and most of those bring no new test | `ANSWER_IDS` in `src/shared/missions.ts` |
| Its tests must fail for the original code and for every wrong answer that the game knows | A test that cannot fail proves nothing. This found a gap in one solution on the first day | `checks/compiler/check.ts` |
| A check looks for the solutions in the finished website | One wrong pattern in the build would give them to every player | `checks/browser.ts` |
| The explanations are folded up, one for each mission | The owner is still playing | `docs/solutions.md` |

The repository is public, so somebody who looks there can read the solutions, as they could always read the other answers.

## Fenestra, the desktop

The owner asked for a start menu, a task bar with open windows that can be minimized, and an invented name for the system.

| Chosen | Why | To change it |
|---|---|---|
| The icon is an arched window with a field behind it, and the menu has two columns without tiles | Firm rule 4 and PC-4: it may not look like a real product | `FenestraIcon` in `src/computer/icons.tsx`, `src/computer/fenestra/` |
| The task bar shows only open windows, in the order in which they were opened. A click on the one in front minimizes it | That is how task bars work | `src/computer/windows.ts` |
| Mail and Deskside are always next to the clock, with a count | The task bar no longer has them while they are closed, and a missed message brings Diane to the desk | `TaskBar.tsx` |
| The icons on the desktop stay | They are the second way to open an application | `Screen.tsx` |
| News, horoscope and stocks are the same every day, because it is always the same Tuesday. Only the prices move, while the market is open | The owner wants to build these websites later | `src/computer/fenestra/today.ts` |
| The bank's network blocks every website that the game does not have, and says so. News, horoscope and stocks have a category of their own, and the rest is "Everything else". The whole invented web stays open, also its newspaper | The owner finds a block sillier and more believable than an address that nobody answers. Pages that help with a ticket must never be blocked | `src/shared/blocked-sites.ts`, `Blocked` in `src/invented-web/WebPage.tsx` |

### Files

The owner wanted a file explorer, and notes that can be saved anywhere and found again in Files and Rash.

```
Files ───┐
Blotter ─┼─► one disk ─┬─► customer-lookup: the bank's code, for Studio, Git and Build Mule
Rash ────┘             └─► everything else below /home/dev
```

| Chosen | Why | To change it |
|---|---|---|
| Developer tools keeps all files, and offers them to the others as the service `disk` | The bank's code was already there, and a second copy would sooner or later be a different one | `src/developer-tools/disk.ts`, `src/shared/disk.ts` |
| `.txt`, `.log` and everything outside of the bank's code opens in Blotter, and the rest of the bank's code in Studio | Studio only knows the bank's code | `programFor` in `src/shared/disk.ts` |
| `customer-lookup` cannot be renamed or deleted in Files. What is in it can be | Without it there is no game, but a deleted file can come back from Git | `createDisk` in `src/developer-tools/disk.ts` |
| Deleting asks first, and there is no trash can | A trash can is a second place to look after | `src/computer/files/Files.tsx` |
| Compiled programs in `bin/` are in Files, too, but nothing opens them | They are in Rash, and Files should not show less | `contentsOf` in `src/developer-tools/disk.ts` |
| The folder Desktop is also on the desktop | That is what the name says | `DesktopFiles` in `src/computer/Screen.tsx` |
| The disk is full at one million letters or 500 files, without the bank's code | The game saves the whole day after every change | `DISK_SIZE` in `src/developer-tools/disk.ts` |

### Sleep, restart, shutdown

```
on ──► Sleep ─────► asleep ──► click or key ─────────────────────► on
on ──► Shut down ─► off ─────► power button ─► starts, 4 minutes ► on
on ──► Restart ──────────────────────────────► starts, 4 minutes ► on
```

| Chosen | Why | To change it |
|---|---|---|
| The start takes four story minutes, as after a crash, and the same sign above the desk shows how far it is | One start is enough to learn | `RESTART_LASTS` in `src/shared/time.ts` |
| Two clicks lead to each of the three, and none of them asks | A click by accident would cost forty real seconds. Nothing gets lost, so a question has no use | `PowerOptions` in `src/computer/fenestra/StartMenu.tsx` |
| Any key wakes the computer. Only its button turns it on | As with a real one | `DarkScreen` in `src/computer/PowerScreens.tsx` |
| Notices that arrive meanwhile show up when the computer is back | Nothing is missed | `src/computer/start.ts` |
| Silence because of a dark computer is not excused, unlike a crash. When Diane comes, she asks about the dark monitor, and no answer costs anything | It was the player's own choice, and she had to walk | `hasCrashed` in `src/shared/state.ts`, `words/power.ts` in `src/people-and-time/` |
| A planned crash waits until the computer is on again | A blue screen on a computer that is off would be too much | `canCrash` in `src/shared/state.ts` |
| Rash forgets its variables. A build that is running in Studio or Rash still finishes, and its result is there afterwards | Work must not get lost | `shellFor` in `src/developer-tools/terminal/shell.ts` |
| The light on the monitor is green, amber while asleep, and dark when it is off | It shows from the chair which of the two it is | `PlayerDesk.tsx` in `src/office/scene/` |

### Right-click menus

The owner right-clicked a test to run it alone, and nothing in the game answered (PC-10).

```
right-click ──► the innermost place that has a menu fills it ──► Fenestra adds text entries and "Browser's own menu", and draws it
Shift + right-click ───────────────────────────────────────────► the browser's own menu
```

| Chosen | Why | To change it |
|---|---|---|
| One menu for all applications. Each fills it through `useContextMenu` in `src/shared` | Folders may not import each other, and every menu should behave the same | `src/shared/context-menu.ts`, `src/computer/fenestra/ContextMenu.tsx` |
| The code editor keeps its own menu, with the new entries in it | Two menus in one window would be confusing, and the old one knows the code | `offerMenu` in `src/developer-tools/studio/monaco.ts` |
| The compiler really runs only the chosen test. It does not run all of them and hide the rest | An endless loop in another test would otherwise stop this one, too | `RunTests` in `src/developer-tools/compiler/host/CompilerHost.cs` |
| After such a run, the result is amber instead of green, says how many tests did not run, and has a button for all tests | One green test looks a lot like all of them | `OnlySome` in `ResultPanel.tsx`, `Outcome` in `Studio.tsx` |
| One test that passes changes nothing for Git's next step, a merge, Marcus's commands and the duck. One that fails counts as a failure. The same goes for Rash when it runs with a filter or builds only one project | Only a complete run says that everything works | `partial` in `code/built`, `passedCode` in `src/developer-tools/state.ts` |
| Studio finds the test under the mouse in the text of the file, without the compiler | The menu opens at once, also while the code does not compile | `src/developer-tools/studio/tests-in-code.ts` |
| Deleting and undoing ask inside the menu. The keyboard starts on the answer that changes nothing, and a double click is no answer | Nobody has a copy | `ask` in `src/shared/context-menu.ts` |
| "Browser's own menu" lets one right-click through, for ten seconds | A web page may not open that menu itself | `letBrowserNext` in `ContextMenu.tsx` |
| Paste asks the browser for the clipboard. If the browser refuses, a sentence names Ctrl+V | Chrome asks the player once, and other browsers have rules of their own | `src/computer/fenestra/text-items.ts` |
| "Open in Rash" types a visible `cd` | The player can see how to do it without the menu | `goTo` in `src/developer-tools/terminal/Terminal.tsx` |
| No entry for debugging | The owner decided against it for now | |

What it does not do:

- While the computer sleeps, is off, or shows the blue screen, a right-click opens the browser's own menu. There is nothing to choose on these screens.
- In a text field on a page of the bank's app, the menu has no Cut and Paste, because that page is in a closed frame. The keys work there.

For later, set aside by the owner: more applications on the player's own phone, which does not need the bank's network. The first one is the music player below.

## Headphones and Hold Music

The owner asked for a soundtrack on 28 December 2026: headphones that belong to the player's phone, and a music player that runs on the phone and on the monitor at the same time (OFF-9). It should not distract from the work.

```
headphones on the desk ──► on the player's head ──► the music goes along through the office
                                   ▲
        phone, window on the monitor, button next to the clock: one player, always the same song
```

| Chosen | Why | To change it |
|---|---|---|
| 18 songs, 73 minutes, all by Kevin MacLeod and from 2017 or earlier | The owner listened to a first list with four other musicians and bands, found one song very intense, and prefers his sound for this game. No song may be written with AI | `src/music/songs.ts`, and [how to add a song](src/music/README.md#add-a-song) |
| The songs come from the musician's own website, which allows this use under CC BY | They cost nothing, and the license only asks for the name | [CREDITS.md](CREDITS.md) |
| The songs are files of the website, 54 MB together | No other company sees who listens, and none can take a song away. The project's rule against requests to other sites stays | `src/music/songs/` |
| Play puts the headphones on. The player can also put them on with H or a click | One step less. Without the headphones there is no sound, so the two always belong together | `play` in `src/music/player.ts` |
| Headphones go on and off only at the desk, and stay there overnight | Their stand is there | `src/core/rules.ts` |
| The music waits during a pause, a standup, and while someone talks to the player in person. Then it goes on by itself | A person is more important. The chat does not stop it | `canHear` in `src/music/player.ts` |
| It also waits while the player looks at another browser tab | The game's clock does the same | `isHeard` in `src/music/player.ts` |
| A blue screen does not stop it, and neither does turning the computer off | The sound comes from the phone | |
| After a reload it is paused, at the same place in the song | A browser allows no sound before the first click | The end of `createPlayer` in `src/music/player.ts` |
| Each day begins with another song. After that, the order is always the same | Most days are shorter than the list | `newMusicState` |
| All songs are about equally loud | One is 8 dB louder than another, which is unpleasant in real headphones | `loudness` in `songs.ts`, `QUIETEST` for all of them |
| The phone comes out anywhere with P, not only in the restroom stall. A visitor at the desk makes the player put it away | Otherwise the music could only be changed at the desk. *Pigeon Commute* still costs time, and only the stall counts as a break | `player/picked-up` in `src/core/rules.ts` |
| The phone has a start screen, and remembers what was open | There are two applications now | `src/phone-game/Phone.tsx` |
| Music has no effect on hints, the clock, the opinion or the score, and nobody mentions it | The owner wants it inconspicuous | |

**Traffic:** a song loads only when it is about to play. A player who listens the whole time downloads about 45 MB per hour, four times as much as the game itself. The website's free plan allows 100 GB a month, or about 2,000 such hours.

## Branches and a protected master

The owner is used to branches, because the main branch of most teams takes no pushes. The game now works like that, too (PC-11).

```
new branch ─► commit ─► push the branch ─► a pull request opens ─┬─► Build Mule tests the branch ─┐
                          ▲                 │                    ├─► Marcus reads the change ─────┼─► merge
                          │                 │                    └─► no conflicts with master ────┘     │
                          │                 └─► the next ticket arrives                                 │
                          └── update from master ◄── a coworker was faster                              ▼
                                  the ticket closes, if the problem is gone ◄── Build Mule deploys master
```

| Chosen | Why | To change it |
|---|---|---|
| A day that began before this change keeps the old way: a push goes to `master`, and there are no branches. The new way starts with the next day | Nobody should lose half a day to a new rule. In the story, IT protects `master` overnight | `refs` and `requests` in `newDeveloperState()`, and `requests` in `newPeopleState()`. Without them, a day is an old one |
| The branch is called `master` | It is 2015 | `MASTER` in `src/developer-tools/branches.ts` |
| Everybody is stopped by the rule, coworkers too. Sam's changes arrive as pull requests that are already merged | One rule for all is easier to believe | `pushByCoworker` in `src/developer-tools/repository.ts` |
| A merge needs a passed build of the branch, one approval by another developer, and no conflicts. The player presses the button | A broken `master` would stop everybody. Marcus always approves in the end (firm rule 3), so he never decides whether a fix counts | `whatIsMissing` and `APPROVALS_NEEDED` in `src/developer-tools/pull-requests.ts` |
| The push opens the pull request. Its title is the message of the first commit | The owner's wish, and one form less to fill in | `openWith` in the same file |
| The ticket of a pull request is the one whose number is in the branch's name, or in a commit message, or else the one that the player works on | The player never has to link anything, and can still say it | `ticketFor` in the same file |
| A merged pull request closes its ticket when the test site is right. Otherwise the ticket stays open, and whoever reported it says so in the chat | The hidden checks decide, as always (firm rule 3) | `closeTickets` in the same file, `onNeedsWork` in `src/people-and-time/day.ts` |
| The next ticket arrives when the pull request for the last one opens. When a build fails, the older ticket comes first again. **The owner has not confirmed this** | Otherwise the player waits for the review with nothing to do | `NEXT_WHILE_IN_REVIEW` in `src/story/day.ts`: with `false`, the next ticket waits until the last one is closed |
| After 5 pm nobody approves. On Wednesday Marcus reads and merges what is open, before the standup, the oldest first. He leaves a failed build and a conflict alone. His ticket counts | The owner's wish. Going home with an open pull request is no loss, so nobody has to stay late for a review | `morning` in `src/developer-tools/pull-requests.ts`, `marcusMorning` in `src/story/conversations.ts` |
| The standup waits for his builds, which takes a few seconds, and for a minute at most | A compiler that did not load must not stop the day | `MORNING_ENDS_MS` in `src/developer-tools/pull-requests.ts` |
| `hitch` in Rash does everything that the website does | The owner's wish: everything works on the command line, too. Git itself has no pull requests, so the bank has a command of its own, named after its website | `src/developer-tools/terminal/hitch-command.ts` |
| Marcus reads while Build Mule builds, and needs about as long | Two waits, one after the other, would make every ticket longer for nothing | `READS_REQUEST` in `src/people-and-time/timing.ts` |
| His questions are in the pull request, before the merge, and no longer in the chat after the deployment | That is where a person would ask, and the player can still change something | `src/people-and-time/pull-requests.ts` |
| A new push keeps his approval | A second wait would punish those who listen to him | `start` in `src/developer-tools/pull-requests.ts` |
| Build Mule tests branches without deploying them, and `master` once more after the merge | The merge can bring in what a coworker did, and nobody has tested that together | `src/developer-tools/build-mule.ts` |
| A new branch in Studio begins at the newest `master`. Commits that are on the player's own `master` by mistake come along | It is the most common mistake, and Git can do it without a loss | `startBranch` in `src/developer-tools/repository.ts` |
| Studio suggests the number of the ticket as the name | The name has no use in the game, so nobody should have to think of one | `suggest` in `src/developer-tools/studio/BranchBar.tsx` |
| A coworker's change to an existing file waits for the player's first commit | A branch begins at the newest `master`, so an earlier change would never lead to the conflict of mission 3 | `isTooEarly` in `src/developer-tools/tools.ts` |
| The page for pull requests is an invented product called Hitching Post, on the bank's network | Firm rule 4 | `src/developer-tools/requests/` |
| Rash answers like Git 2.7, without `git switch` and `git restore` | They came in 2019 | `src/developer-tools/terminal/git-branches.ts`, `git-words.ts` |
| Rash cannot rebase, and says so | A merge does the same job here, and a half-finished rebase is hard to explain | `git-command.ts` |

From the commit to the closed ticket, a ticket takes 2.2 story minutes, which is about 22 real seconds. On a day from before branches it is 1.1 story minutes. The difference is the second build, the one of `master`. The player does not have to wait for it, because the next ticket is there right after the push, 0.1 story minutes after the commit.

The player also reviews what the others write: [The player reviews the others](#the-player-reviews-the-others).

How the words of Rash were checked: a real Git 2.45 played the same 111 commands, with the same exit codes and the same commit IDs. Where Git 2.7 worded something differently, the words follow its source, because it did not run here.

### The page of a pull request

The owner played with the page and found it disorganized: the reviewers were only names, and the commits stood right above the change. It has two columns now, and the player's own pull requests and those of coworkers share the same page.

```
title, state, branch, author
checks, buttons, comments  │  Reviewers: who approved, who asked for a change
                           │  Ticket
the changed files, over the whole width
the commits
```

| Chosen | Why | To change it |
|---|---|---|
| "Reviewers" has one line for each person, and says in words what they did | The color alone would not be enough, and the answer to "who approved it?" was further down in the comments | `src/developer-tools/requests/reviewers.ts` |
| After one approval, the others are "Not needed". On a coworker's pull request, the player's own line says "If you like" | One approval is enough, so nobody should look late | The same file |
| The changed files use the whole width, below both columns | Code needs the room most. Beside a column, it would get less than before in a window of the usual size | `RequestPage.tsx` in the same folder |
| The commits come last | They repeat the title most of the time. Whoever wants them finds them after the change | `Changes.tsx` in the same folder |
| When the page is less than 720 pixels wide, the reviewers and the ticket stand above the checks, side by side | The page measures itself and not the screen, because the player can make the Browser window small on a large screen | `@container` in `PullRequests.module.css` |
| It keeps the colors and the shapes of Hitching Post | Firm rule 4: it must not look like a real website | The same file |

## Marcus asks for a change

The owner's idea: a reviewer sometimes wants something changed before the merge, and the player can say no. A pull request without such a thing goes the short way, as before.

```
Marcus reads ─┬─► nothing, or something small ────────────────────────────► approves (with a question or two) ─► merge
              │                                                                  ▲
              └─► asks for one change ─┬─► the player pushes to the branch ──► looks again
                                       └─► the player picks a reason ────────► answers it
```

| Chosen | Why | To change it |
|---|---|---|
| He wants a change for eight of the fourteen things that he can see: those where a mistake can come back or stays hidden, and those that nobody wants to push, such as a forgotten note. The table in "Marcus reads the change" marks them | They are what a senior engineer would stop. The other six are often a matter of taste | `requestedChanges` in `src/people-and-time/words/requested-changes.ts`: a kind without an entry is only a question |
| At most one change for each pull request | The owner's rule. After the answer he approves, whatever the player pushed. If the thing is still there, he says so and approves anyway | `lookAgain` and `hearReason` in `src/people-and-time/pull-requests.ts` |
| The same kind of thing only once a day. After that it is a question with the approval | Somebody who never writes tests would otherwise be stopped three times for the same reason | `findChange` in the same file |
| One exception: a missing test on a ticket that asks for a test (PC-13) | The ticket would not close anyway, and this way the player hears it before the merge | The same function |
| There are three reasons to choose from. One of them is a claim that the game can check, such as that a test covers something. The other two are fair | A list in which only honest people pay would be no choice. The two fair ones are also what people really say | `reasons` in `words/requested-changes.ts` |
| A false claim costs 2 points of opinion, and Marcus says how he knows | The owner's wish. It is a third of what a closed ticket brings, so it stings and does not hurt | `OPINION.falseReason` in `src/people-and-time/timing.ts`, `isUntrue` in `pull-requests.ts` |
| For a forgotten note, there is no false reason | The game cannot know what somebody needs a note for | The entry `note` in the same list |
| When the game cannot tell whether a claim is true, he believes it | A wrong accusation is worse than a lie that nobody notices | `isUntrue` in the same file |
| A push takes the reasons away, and he looks again | It is one answer or the other. Two would need an order | `withoutRequest` in `src/developer-tools/pull-requests.ts` |
| Studio shows his text and the reasons, too, next to the button for the merge | Nobody should need the website for one click | `src/developer-tools/studio/RequestBox.tsx` |

What happens to a request that has no answer when the day ends was open. I decided:

| Chosen | Why | To change it |
|---|---|---|
| After 4:30 pm he asks for no change anymore, and only asks questions | A request at 4:55 pm would leave no time to answer | `LAST_REQUESTED_CHANGE` in `src/people-and-time/timing.ts` |
| After 5 pm the player can still push or pick a reason, but nobody answers. A false reason costs nothing then | Everybody has gone home, and nobody reads it before Wednesday | `onRequestReplied` in `src/people-and-time/pull-requests.ts` |
| On Wednesday he approves and merges the pull request in any case, if the build passed and nothing conflicts. He writes that five o'clock was his timing, and not the ticket's problem | No ticket gets lost because he asked something late. Firm rule 3 is about the fix, and the fix is there | `morningWords` in `src/developer-tools/pull-requests.ts` |

## A ticket that is closed before the merge

The owner's idea: the player can close a ticket when the work is done, and forget the merge, as people do.

```
"Close ticket" ─► closed on the list ─┬─► merge ─► the test site is right ────► it counts
 (its pull request is open)           │        └─► the test site is wrong ───► open again, the reporter says why
                                      ├─► the pull request is closed ─────────► open again, Marcus says why
                                      └─► nobody merges ─► somebody asks, once ─► Wednesday: Marcus merges it if he can.
                                                                                  If not, it is open again
```

| Chosen | Why | To change it |
|---|---|---|
| Such a ticket says "Closed" everywhere, and also says that the fix is not on the test site yet | It is the truth in both places | `describeStatus` in `src/shared/missions.ts`, `CLOSED_EARLY` in `src/shared/tickets.ts` |
| In the saved day it stays open, with a mark (`closedEarly`). The score, the thanks and the opinion wait for the merged code | Closing alone must not bring any points. A version of the game that does not know the mark sees an open ticket | `mission/closed-early` in `src/core/rules.ts` |
| Diane or Marcus asks after six story minutes, once for each ticket. The question needs no reply, and does not come after 5 pm or when the merge was faster | It is a reminder, and not a test | `ASKS_ABOUT_MERGE` in `src/people-and-time/timing.ts`, `notMerged` in `words/pull-requests.ts` |
| Opening again costs no opinion | The unfinished ticket costs enough | `onNeedsWork` in `src/people-and-time/day.ts` |
| The next ticket also arrives after closing. With every ticket closed, the player can go home before 5 pm, also when some are not merged | Closed is closed for the player. Marcus merges on Wednesday, so this is a shortcut only for code that is right | `canLeaveOffice` and `currentMission` in `src/shared/state.ts` |
| If the build of the branch fails, the ticket stays closed until somebody merges or gives up | The pull request is still there, and the player can push to it | `mission/needs-work` with `"build"` in `src/core/rules.ts` |
| `hitch ticket` shows the tickets, and `hitch ticket close` closes one, also a ticket without a pull request | The owner's wish: everything works in Rash, too | `src/developer-tools/terminal/hitch-command.ts` |

## The player reviews the others

The owner's idea: in a real team, a developer also reads what the others write. The player can do that, and does not have to (PC-14, PPL-8).

```
a coworker asks in the chat ─┬─► the player sends one review ─► the author answers ─┐
                             └─► the player does nothing ─► 2.5 hours later ────────┴─► Marcus says what he noticed ─┐
                                                                                                                      │
             merged ◄── approved ◄── corrected ◄── something was wrong ───────────────────────────────────────────────┤
             merged ◄── approved ◄── nothing was wrong ───────────────────────────────────────────────────────────────┘
```

The owner decided these:

| Chosen | Why | To change it |
|---|---|---|
| All developers are reviewers of every pull request, and one approval is enough | So nobody ever waits for the player | `otherReviewers` in `src/shared/coworker-requests.ts` |
| Reviewing is optional, and approving a mistake costs nothing | The review is there to learn from, and the tickets are the game | Only `take` in `src/people-and-time/coworker-requests.ts` changes the opinion |
| A review that finds a real mistake raises the team's opinion | The owner's wish: a small bonus | `OPINION.foundMistake` in `src/people-and-time/timing.ts` |
| The player marks a line and picks a concern from a list of six | The game cannot read sentences without AI | `CONCERNS` in `src/shared/coworker-requests.ts` |
| The code is from two other programs of the bank | The player's own program would give hints about the tickets, or get in their way | `content/coworker-requests` |
| Four pull requests, all of the same difficulty | A start. Harder ones, or better answers by more senior engineers, are only more folders | [docs/coworker-request-format.md](docs/coworker-request-format.md) |

I decided these:

| Chosen | Why | To change it |
|---|---|---|
| One review for each pull request, with up to three remarks. They wait below their lines until the player sends them all at once | With an answer after every remark, trying all six concerns on every line would be a strategy | `MOST_REMARKS` in `src/shared/coworker-requests.ts`, `canReview` in the same file |
| A remark is right when its line and its concern fit. Several lines and several concerns count, such as the cause, its effect, and the test that should have found it | Any correct answer counts (firm rule 3) | `mistake.counts` in each `request.json` |
| The bonus is 2 points of opinion, which is half a point of the final score. It comes with the author's correction, once for each pull request, and nobody mentions it | It is a third of what a closed ticket brings, so the tickets stay the game. One review with three remarks leaves little room for guessing | `OPINION.foundMistake`, and `take` in `src/people-and-time/coworker-requests.ts` |
| A remark that is not the mistake gets a true and friendly answer, and no "wrong" | Nobody should regret a question | `answers` in each `request.json` |
| Marcus always says what he noticed, also when there was nothing. If the player was faster, he agrees | The owner's wish: afterwards the player sees what an experienced person saw | `stepsOf` in `src/people-and-time/coworker-requests.ts` |
| Marcus and Sam ask around 10 am and 2 pm, one each, and in an order that chance decides | One in the morning and one in the afternoon. It must not be clear from the time whose it is | `ASKS_FOR_REVIEW` in `src/people-and-time/timing.ts` |
| They wait while a question from Diane is open, and during the times of the day when nobody chats without a reason | Two things that want something at once are too many, and the player also needs time to work in peace | `sendPlanned` in `src/people-and-time/day.ts`, `QUIET_TIMES` in `src/people-and-time/timing.ts` |
| Without the player, the others begin after 150 story minutes, or 25 real ones. They wait while the player has the page open | Long enough for a break between two tickets. Nobody should lose a review that is half done | `COWORKER_REQUEST` in `src/people-and-time/timing.ts`, `isReading` in `src/shared/coworker-requests.ts` |
| After a review, everything is over in less than 14 story minutes, which is about two real ones | The player can stay and watch, or go on and come back | The same numbers |
| At 5 pm the others finish what is open, all at once | Tomorrow has only the standup, and nobody should look at something half done | `finishCoworkerRequests` in `src/people-and-time/coworker-requests.ts` |
| The code of each pull request really runs in a check, with and without its mistake | A text that claims something untrue about the code would teach the wrong thing | `checks/compiler/coworker-requests.ts` |
| `hitch` in Rash can do all of it: `hitch diff 60`, `hitch comment 60 Count.cs:12 1`, `hitch review 60`, `hitch approve 60` | Everything works in Rash, too | `src/developer-tools/terminal/hitch-command.ts` |
| Their numbers start at 50 | The player's own start at 1, and Rash must not mix them up | `number` in `src/shared/formats/coworker-request-schema.ts` |
| A day from before this change has none. They begin with the next day | A day keeps the rules that it began with | `coworkerRequests` in `newGameState()`. Without it, a day is an old one |

## The blue screen

The owner asked for blue screens that are rare enough to be forgotten: one day in ten. A crash costs time and never work (PC-6).

| Chosen | Why | To change it |
|---|---|---|
| Chance decides at the start of a day whether the computer crashes, and at which minute between 10:30 am and 4:24 pm | A reload cannot avoid the crash or bring a second one. A day that began before this change has none | `src/core/todays-crash.ts`, and the numbers in `src/shared/time.ts` |
| The planned crash waits until the player looks at the monitor, nobody visits, and neither Studio, Rash nor Build Mule is building. If that never happens before 4:24 pm, there is no crash | Someone who comes back to an empty desktop would think that the game lost something. So crashes are slightly rarer than one day in ten | `canCrash` in `src/shared/state.ts`, `crashOrRestart` in `src/computer/start.ts` |
| The screen is blue for two story minutes, and the restart takes four | Together that is one real minute: enough for a coffee, too short to be annoying | `BLUE_SCREEN_LASTS` and `RESTART_LASTS` in `src/shared/time.ts` |
| Only the monitor changes. The office and its clock carry on | Nobody should think that the game itself broke | `src/computer/PowerScreens.tsx` |
| The 3D monitor shows the blue screen and the restart too, and the sign "Your desk" says how far the computer is. The sign also appears in the restroom stall and under the phone | The cubicle walls hide the monitor from the kitchen and the windows | `src/shared/computer-sign.ts`, `#pointToDesk` in `src/office/scene/player-rig.ts` |
| Messages that arrive during the crash show their notices when the computer is back | Nothing is missed | `src/computer/start.ts` |
| A message from Diane that is open during the crash gets the reply "My computer crashed. It's back now.". If she comes to the desk because of it, the opinion stays as it is | The silence was not the player's fault | `offerExcuse` in `src/people-and-time/messages.ts`, `words/crash.ts` |
| Gwen or Sam writes about it a few minutes later, and whoever the player walks up to during the restart mentions it | It is something that happened in the office, and not only on a screen | `words/crash.ts` |

## The public website

The owner asked on 28 December 2026 for the game on the web, to play it on another device, and then at their own domain in place of the blog there. [README.md](README.md) says how to upload a new version.

```
push to main ──► all checks pass on GitHub ──► build ──► Netlify project works-on-my-machine-game ──► players
                                                         Netlify project of the blog, unchanged
```

| Chosen | Why | To change it |
|---|---|---|
| A second Netlify project, next to the blog's | The domain can move between the two projects, and back. Nothing of the blog is deleted | Domain management in each project on Netlify |
| The finished `dist/` is uploaded. Netlify builds nothing | Its computers do not have the .NET 10 SDK, which the C# compiler needs | `upload` in `package.json` |
| Browsers keep files with a hash in their name for one day, and ask about all others at each visit | A day is enough for a player who comes back. A year would be risky: a browser also remembers that a file was not there | `public/_headers` |
| .NET does not ask the host about each of its files at every start | It would ask about more than 40 files each time, although their names change with their content | `disableNoCacheFetch` in `src/developer-tools/csharp/worker.ts` |
| GitHub uploads each version of `main` that passes all checks | The owner asked for it on 28 December 2026. The website follows `main`, and a version with a failed check does not get there | The job `website` in `.github/workflows/checks.yml` |
| The Netlify token is in a GitHub environment that only `main` can use | The repository is public, and the token opens the whole Netlify account. No pull request and no other branch gets it. Only the upload step sees it | The environment `website` in the repository's settings |
| A separate check visits the published website | Some mistakes only exist on a real host. It is not part of `npm run check`, which must not depend on a website | `checks/published.ts` |
| Each device has its own day | The day is saved in the browser, and there are no accounts (section 12 of `INTENT.md`). The `netlify.app` address and the owner's domain also count as two different websites | Needs a server, so it is not planned |

- **Moving the domain:** Netlify allows three changes of the domain per hour on this plan, and one move is two changes: away from one project, and to the other. After the third one, it refuses even the way back for an hour, and the domain leads nowhere. A request with the new domain and "force HTTPS" together was refused. The domain alone went through, and forcing HTTPS worked after that.
- **Traffic:** a first visit downloads about 10 MB without music, and a reload almost nothing. The free plan of this account allows 100 GB a month, which is about 10,000 first visits. At the limit, Netlify pauses every project of the account, the blog too. It does not charge anything by itself.
- **Netlify's badge:** Netlify adds a small "Hosted on Netlify" badge to the pages of new projects on the free plan. The game's security policy does not let it run, so nobody sees it. That policy was there before, and section 11 of `INTENT.md` wants no real brand on the screen. Netlify's agreement does not mention the badge.
- **Found on the way:** over the internet, the start page of the game's browser arrives a moment late. Its search box then took the cursor out of the address bar while the player was typing. It no longer does that.

## A desk of your own

- Keep the existing monitor rectangle and mounted applications during a close look at the desk. The drawing and the walkable room read the same facts. Only looking up with F9 unmounts the monitor. Studio restores the view and typing focus for the same file.
- Keep one saved desk record under the game clock. Office renders it, Story and Deskside read it, and the core checks each action. One transactional upgrade installs format 2 and retains the previous day under `before-desk`. Starting a new day clears both records. Only the optional appearance lives in local storage.
- Keep builds and requests in Developer tools. The paper and board subscribe to a read-only snapshot. A chosen subject affects notes and questions. Assignments, scoring, Git operations and pending questions retain their own identity.
- Let a player report a particular build result to Diane, including a failure. Defer routine reminders for up to 30 story minutes. Sam’s walk-up invitation uses the existing visit queue. Both still yield to the end of the day.
- Leave the printer experiment outside the assigned tickets. Its positive example and counterexample come from executing the player’s own sequence. See [delivery notes](docs/office-delivery.md) for reuse and verification.
