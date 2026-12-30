# Intent: *Works on My Machine*

A browser game about one day as a junior developer at a bank in 2015, before AI could write your code.

- **Status:** draft for review, 23 December 2026
- **Home:** <https://github.com/alokbya/works-on-my-machine>
- **Readers:** the project owner, and every Claude session that builds a part of the game

**How to read the "From" column.** Requirements below are marked **Owner** when the project owner asked for them or chose them, and **Default** when they are a suggestion the owner has seen or can still change. A session may propose changing a Default. Only the owner changes an Owner requirement.

---

## 1. Why this game exists

The player should feel what programming was like without LLMs: reading an error message, searching for it, judging which stranger on the internet to believe, and adapting that person's code until it works.

The game succeeds if a programmer finishes the day thinking "I actually fixed those bugs myself."

**The player:** any programmer. Someone who knows another language but not C# can finish.

**The tone:** dry and realistic. The humor comes from recognition, not caricature. The manager asks for a "quick update" two minutes after the last one. A forum answer says "never mind, fixed it" without saying how.

---

## 2. Firm rules

These rules hold in every session and every pull request.

| # | Rule | From |
|---|---|---|
| 1 | **Player code runs only in that player's own browser.** No server ever compiles or runs code that a player wrote. | Owner |
| 2 | **There is no AI in the game.** No assistant, no AI code completion, no AI answers in search results. Ordinary code completion is allowed, because developers had it in 2015. | Owner |
| 3 | **The player writes real C#, and it must compile.** The real C# compiler checks it. Any correct fix is accepted: tests check what the code does, never what it looks like. | Owner |
| 4 | **No real company branding.** Every product, site and company in the story is invented. "C#", "SQL", "React", "TypeScript" and "Git" may be named as technologies. "Git" never appears in the game's title. | Owner for Microsoft; every other brand is a Default |
| 5 | **All in-game writing is original.** Nothing is copied from real Q&A sites, blogs or documentation. | Default |

---

## 3. The day

The story takes place on Tuesday 17 November 2015 and the morning of Wednesday 18 November 2015. React and TypeScript were both public by then, and November sunsets come before 5 pm, so the windows go dark as the workday ends.

The main character has finished training and already knows the team. Today is their first day writing code.

```
bike ride → lock bike → elevator → desk: create email signature → standup: introduction
→ an easy ticket → a medium ticket → a hard ticket → 5 pm: stay late or leave
→ next morning's standup: update → final score
```

| ID | Requirement | From |
|---|---|---|
| DAY-1 | The bike ride, locking the bike, entering the building and the elevator are short scenes, not playable. They can be skipped once the game has loaded. | Owner |
| DAY-2 | The C# compiler downloads in the background during those scenes. | Default |
| DAY-3 | Before the first standup, the player creates an email signature, which asks for their full name, a preferred name, and pronouns. The signature shows the full name. Coworkers use the preferred name, or the first name when it is left blank. | Owner |
| DAY-4 | Pronouns offer common sets plus a custom entry. If left blank, the game uses they/them. Coworkers use the preferred name and pronouns correctly in chat and at standup, including verb agreement ("he is", "they are"). | Default |
| DAY-5 | After the signature, the player goes straight to standup. No other activity is available until standup ends. | Owner |
| DAY-6 | The clock runs from 9 am to 5 pm. One game hour lasts about 10 real minutes, so a full day is about 80 minutes. Tune this after playtesting. | Default |
| DAY-7 | The player can pause at any time. Progress saves in the browser. | Default |
| DAY-8 | At 5 pm the player can stay late and finish, or leave with tickets open. There is no game over. Marcus reads pull requests that are still open on Wednesday, before the standup (PC-11). | Owner |
| DAY-9 | Staying late changes the office: dark windows, dimmed lights, coworkers gone. | Default |
| DAY-10 | If all three tickets are closed before 5 pm, the player can leave early. | Default |
| DAY-11 | A new day has three tickets out of seven: one easy, one medium and one hard, in that order. Chance picks them, and tickets that the player has not had yet come first. | Owner; how many tickets each difficulty has and the order of repeats are Defaults |
| DAY-12 | The game never shows the player how difficult a ticket is, or that tickets have a difficulty. | Owner |

---

## 4. The office

First-person 3D, with simple, blocky shapes and stylized people.

| ID | Requirement | From |
|---|---|---|
| OFF-1 | At the desk, the single monitor fills most of the view, with the desk, keyboard and mouse visible around its edges. | Owner |
| OFF-2 | The monitor's contents are a flat web page over the 3D scene, not tilted in 3D. Text stays sharp and the code editor behaves normally. | Default |
| OFF-3 | The desk has reserved spots for later decorations: a plant and a photo. The items themselves are not in this version. | Owner |
| OFF-4 | One floor is walkable: the player's cubicle, coworkers' cubicles, a standup area, a coffee machine, a bathroom, and a loop past the windows. | Owner |
| OFF-5 | The player can get coffee, walk the loop and look out of the windows. | Owner |
| OFF-6 | The phone is always in the player's pocket. On it, the player can play *Pigeon Commute*, an original one-button flying game, sitting in a bathroom stall or anywhere else. It copies no names, art or sounds from existing games. | Owner |
| OFF-7 | A training notebook on the desk explains each tool in a page or two, written as the character's own notes. It replaces a tutorial. | Owner |
| OFF-8 | A rubber duck stands on the desk, and the player can explain the current problem to it in their own words. The duck never answers. At the end, the character may notice a step of the work that they skipped, such as looking at the data. It is never a clue about the solution. | Owner; what the character notices is a Default |
| OFF-9 | The player has headphones and a music player, *Hold Music*, with about an hour of bossa nova, lounge and calm jazz. It runs on the phone and on the monitor, always with the same song, and the headphones take the music along through the office. The songs are free, and all are by Kevin MacLeod, whose name the game shows. None was written with AI. The music is easy to overlook: it starts only when the player presses play, and changes nothing else in the game. | Owner |

---

## 5. The computer

| Tool | Name in the game | What it really is |
|---|---|---|
| Desktop | Fenestra | Windows, a task bar and a start menu |
| Code editor | Lanternworks Studio | Monaco (a browser code editor) with the real C# compiler: folders, search in all files, back and forward, completion, go to definition, implementation and interface, all references, the type of the name under the mouse, live errors, build, run tests |
| Database viewer | Rowkeeper | Real SQLite running in the browser: browse tables, run queries |
| Version control | Git, inside Lanternworks Studio and Rash | A real Git repository in the browser: see changes, branches, commit, push, pull, resolve conflicts |
| Pull requests | Hitching Post, in the Browser window, and the command `hitch` in Rash | One page for each pull request: the build, what the reviewers say, the button for the merge, a list of the reviewers with what each one has done, its ticket, the change, and the commits after that. The pull requests of the other developers are there, too, and the player can review them |
| Build and deployment | Build Mule | Runs the real compile and the real tests after each push, and deploys `master` to the test site |
| Web browser | Browser window | The search engine, the invented web, the bank's test site, and the bank's app on the player's own machine, which runs the code in the editor |
| Search engine | Lookabout | Keyword search over the invented web |
| Q&A site | Heap Underflow | Invented questions and answers |
| Chat | Deskside | Messages from the manager and coworkers |
| Notepad | Blotter | Plain sheets for notes, commands and code that is not ready yet. They can be saved as files |
| File explorer | Files | The folders and files on the computer: the bank's code, and what the player saved |
| Music player | Hold Music | About an hour of real songs, also on the player's phone |
| Email and tickets | Mail, Tickets | The email signature, the three tickets, small background messages |

| ID | Requirement | From |
|---|---|---|
| PC-1 | Each mission needs every tool: tickets, test site, database viewer, web search, code editor, Git and Build Mule. | Owner |
| PC-2 | Compiler and test messages are the real ones, so searching for an error code works. | Owner |
| PC-3 | The bank's code contains C#, SQL, and React with TypeScript. C# is limited to version 6, the current version in 2015. It is laid out like a real solution: projects in folders, a `Program.cs` that starts the server, tests, configuration and a history. | Owner; the version limit is a Default |
| PC-4 | Tool designs are original. They may feel like 2015 desktop software but do not imitate a specific product's layout, icons or colors. | Owner for Microsoft; every other product is a Default |
| PC-5 | A plain notepad for notes, and for commands and code that the player wants to rearrange before using them. It has no colors, no suggestions and finds no mistakes. | Owner; the design is a Default |
| PC-6 | On one day in ten, the computer stops with a blue screen and starts again, once. That costs about six story minutes and the open windows, but never any work. It does not happen in the first hour, in the last half hour, during a standup or a visit, or while code is building. Away from the desk, the player can see the blue screen, the restart, and when the computer is ready. "My computer crashed" is an honest answer to Diane and costs nothing. | Owner; the wording and the design are a Default |
| PC-7 | The computer runs an invented system called Fenestra. Its start menu shows the applications from A to Z, the date and the time, a news story, a horoscope and stock prices. The last three lead to websites that the bank blocks, like every other website that the game does not have. Every open window has a button in the task bar, and can be minimized or closed. Unread messages are counted next to the clock. | Owner; the wording and the design are a Default |
| PC-8 | The computer has one set of folders and files, and Files, Blotter, Lanternworks Studio, Git and Rash all use it. The player can save a note from Blotter in any folder, also in the bank's code, where Git finds it as a new file. Files opens code in Studio and notes in Blotter, and can make, rename and delete. Everything stays until the day is over. | Owner; the wording and the design are a Default |
| PC-9 | From the start menu, the player can put the computer to sleep, restart it, or shut it down. Sleep keeps the windows. Restart and shutdown close them, but never lose any work. The player can sit at a dark desk, and turn the computer on there. Meanwhile the clock and Build Mule go on and messages wait, so Diane may come in person. | Owner; the wording and the design are a Default |
| PC-10 | A right-click opens a menu that fits the place under the mouse, everywhere on the computer. In Studio, a right-click on a test runs only that test, or all tests of its class. The result then says how many tests did not run, and nobody in the game takes it for a complete run. The real browser's own menu stays in reach: an entry lets the next right-click through, and Shift with a right-click always does. The menu also works with the keyboard alone, without arrow keys. | Owner; the wording and the design are a Default |
| PC-11 | The server protects `master`, and refuses a push to it with a message that says what to do instead. The player makes a branch and pushes it. The first push opens a pull request that is linked to the ticket, and every further push updates it. It can be merged when Build Mule has passed the branch, one developer other than its author has approved it, and nothing conflicts with `master`. Only `master` goes to the test site. When the merged code solves the ticket there, the ticket closes by itself. The player can also close a ticket by hand while its pull request is still open. It then counts only after the merge, and only if the merged code solves it. If nobody merges, Diane or Marcus asks about it once, a few story minutes later. If the merged code does not solve the ticket, or its pull request is not merged by Wednesday morning, the ticket opens again, and somebody says why. A ticket without a pull request can be closed by hand only when the problem is gone from the test site. After 5 pm nobody approves. On Wednesday, before the standup, Marcus approves and merges what is still open, unless the build failed or there is a conflict, and says so at the standup. That is also true when he asked for a change (PPL-7) and has no answer yet. A ticket that closes that way counts like any other. The next ticket arrives as soon as there is a pull request for the last one, so that nobody has to wait for a review. Everything about branches can be done with the buttons of Studio and with the commands of Rash. A day that began before this rule keeps the old way. | Owner; the wording, the design, the moment of the next ticket and Wednesday morning after a question without an answer are Defaults |
| PC-14 | The player can review the pull requests of the other developers. They are for two other programs of the bank: the nightly job, which is Marcus's, and the loan application, which is Sam's. All developers are assigned to every pull request, and one approval is enough, so nobody needs the player's review. On the page, the player marks a line and picks a concern from a short list, up to three times, or approves, or both. The same works in Rash. There is one review for each pull request, and the player can take a remark back until it is sent. Some pull requests contain a real mistake, and some do not. A remark is right when its line and its concern fit the mistake, and more than one line and more than one concern can be right. There are one or two of these pull requests per day, all of the same difficulty for now. A day that began before this rule has none. | Owner; the wording, the design, the list of concerns, the number of remarks and the single review are Defaults |

---

## 6. The missions

There are seven missions, and each day has three of them (DAY-11). All tickets concern one internal web app that bank staff use to look up customers. The bank is **Third Prairie Savings Bank**.

```
read ticket → see the problem in the app → check the database → search the web
→ new branch → edit code → build and test → commit → push the branch
→ a pull request opens: Build Mule tests it, Marcus reads it → merge into master
→ Build Mule deploys to test site → the ticket closes, if the problem is gone
```

| Difficulty | Missions |
|---|---|
| Easy | 1 and 4 |
| Medium | 2 and 5 |
| Hard | 3 and 6 |

Mission 7 is missing from the table on purpose, because the owner wants to find out how hard it is.

Missions 1 to 3 are described below. Missions 4 to 7 were added later, and the owner wants to solve them while playing. So this document does not say what they are about. Everything about them is in `content/missions`, and opening that folder gives away the answers. The same is true for the pull requests that the player can review (PC-14): `content/coworker-requests` gives away which ones contain a mistake, and this document does not.

The owner asked for one thing in mission 7: the player updates a package that the bank's code uses, existing tests fail because of that, and the ticket also needs a new test from the player. Two requirements come with it:

| ID | Requirement | From |
|---|---|---|
| PC-12 | The player can change the version of a package in Lanternworks Studio, with a command in Rash, or by hand in the project's files. The code then really compiles and runs with that version, and suggestions, descriptions and the documentation in the browser fit it. The package, its author and the place it comes from are invented. | Owner; the ways to do it are a Default |
| PC-13 | If a ticket asks for a new test, it closes only when the player's own tests check what the ticket names. Any test that does so counts, whatever it looks like. When only the test is missing, the ticket says so. | Owner; how the game finds out is a Default |

Any easy, medium and hard mission can meet on one day. So two missions of different difficulty never change the same file, and each one's mistake is only in the code on a day that has its ticket.

Each fix is about five lines or fewer. The C# examples for missions 1 and 2 were compiled and run while writing this document, and they behave as described.

### Mission 1: the customer page crashes

- **Ticket:** the customer page crashes for some customers. Accounts that are still open should show "Open" instead of a closing date.
- **Cause:** the code assumes every account has a closing date.

```csharp
return account.ClosedOn.Value.ToString("MMM d, yyyy");
```

- **Real error:** `InvalidOperationException: Nullable object must have a value.`
- **Tool that causes trouble:** the database viewer. The player works out that every crashing customer has an account with an empty closing date.
- **One correct fix:** `return account.ClosedOn?.ToString("MMM d, yyyy") ?? "Open";`

| Page the player may find | What happens if they use it |
|---|---|
| Copy-and-paste answer that shows `"N/A"` | It compiles, but the test fails because the ticket asks for "Open" |
| Highest-voted answer: use `GetValueOrDefault()` | The crash stops, but the page shows "Jan 1, 0001" |

**Break hints, from vague to specific:**
1. "It only crashes for *some* customers. What do they have in common?"
2. "Why would someone who never left the bank have a closing date?"
3. "Wait. What if that date is null?"

### Mission 2: the statement is missing transactions

- **Ticket:** a customer's October statement total is $1,114.50, but the branch calculated $1,052.26.
- **Cause:** the filter stops at midnight at the *start* of the last day, so that day's transactions are left out.

```csharp
transactions.Where(t => t.PostedAt >= monthStart && t.PostedAt <= monthEnd)
```

- **Tool that causes trouble:** Build Mule. An old automated test expects $1,114.50, so the build fails after a correct fix until the player updates that test. The ticket gives the correct total, so the player can be sure the test is wrong.
- **One correct fix:** `t.PostedAt >= monthStart && t.PostedAt < monthEnd.AddDays(1)`

| Page the player may find | What happens if they use it |
|---|---|
| Copy-and-paste answer from an online shop: `orders.Where(o => o.OrderDate >= start && o.OrderDate < end.AddDays(1))` | It does not compile until the names are changed |
| Highest-voted answer: add 23 hours and 59 minutes | The total is $1,072.25, because one transaction posted at 11:59:42 pm |
| Outdated blog post: `<= monthEnd.AddDays(1)` | The total is $552.26, because a transaction at midnight on 1 November is counted |

**Break hints:**
1. "Which transactions are missing? Is there a pattern?"
2. "They're all from the 31st."
3. "What time is it, exactly, when a date has no time?"

### Mission 3: add a "last contacted" column

- **Ticket:** branch staff want to see when each customer was last contacted, in the customer list.
- **Work:** the date is already in the database. The player adds it to the C# code that returns customers, and to the React/TypeScript table.
- **Tool that causes trouble:** Git. While the player works, Sam adds a "Branch" column to the same file, and it is on `master` first. The player brings their own branch up to date, gets a merge conflict, and keeps both columns.
- **Copy-and-paste solution:** a blog post adds a table column in plain JavaScript. The TypeScript compiler complains until the player adds the missing type.
- **Trap:** some customers were never contacted, so the lesson from mission 1 applies again.

**Break hints:**
1. "Does the bank already store this somewhere?"
2. "The date has to travel from the database to C# to the page. Where does it stop?"
3. "Sam and I both added a column. Neither of us is wrong."

---

## 7. The invented web

| ID | Requirement | From |
|---|---|---|
| WEB-1 | Search results are a realistic mix: helpful, outdated, subtly wrong, and one perfect question closed as a duplicate. | Owner |
| WEB-2 | Every mission has at least two pages that lead to a correct fix. | Default |
| WEB-3 | Every mission has at least one solution the player can copy and paste, but it needs a small edit to work. Each mission needs a different kind of edit. | Owner |
| WEB-4 | Documentation pages cover all the C# each fix needs, for a programmer who has never used C#. | Default |
| WEB-5 | Searching for an exact compiler or test error, or its code, finds something relevant. | Default |
| WEB-6 | There are about 80 pages: about 8 per mission, 12 about Git, SQL, packages and the build server, and the rest unrelated pages that make the web feel real. | Default |

---

## 8. People, interruptions and opinion

| Person | Role |
|---|---|
| **Diane Kowalski** (she/her) | Manager. Friendly, busy, always wants a quick update. |
| **Marcus Obi** (he/him) | Senior developer. Gives the clues when the player is stuck. |
| **Gwen Larkin** (she/her) | Tester. Talkative, and sometimes useful by accident. |
| **Sam Whitfield** (they/them) | Developer. Their change causes the merge conflict in mission 3. |

### Interruptions

| ID | Requirement | From |
|---|---|---|
| PPL-1 | Diane sends chat messages that interrupt the player, about twice per mission. The player picks one of three short replies. | Owner; the frequency and reply format are Defaults |
| PPL-2 | If the player does not reply within about 15 game minutes, Diane comes to the desk. The player has to look away from the monitor and talk, which takes longer than replying. | Owner |
| PPL-3 | If the desk is empty when Diane arrives, she is waiting when the player returns. | Default |
| PPL-4 | A few messages contain a real clue, so ignoring every message is a bad strategy. | Default |
| PPL-5 | "I'm stuck" is one of the replies. Marcus then sends a clue. | Default |
| PPL-6 | The player can ask Marcus for a command. He pastes one from his own terminal: it works as it is, but it does his job, not the player's. He says what has to change, and the player changes it. When asked again, he explains which part. Some problems have no command, and then he says so. | Owner; when he has which command is a Default |
| PPL-7 | Marcus reads the change in the pull request, before the merge. If he finds nothing, he says that and approves. If he finds something small, he approves and asks about at most two things, such as a method that only a test calls or a new line that no test runs. If he finds something that a senior engineer would want to have changed, such as a new test that also passes without the fix or an exception that nobody hears about, he asks for that change before he approves. He says what bothers him and why, but not what to write. He asks for at most one change in each pull request. The player pushes a change to the same branch, or picks a reason why the code stays as it is. After either one, Marcus approves, so every correct fix can be merged (firm rule 3). A reason never changes the points for a ticket. A reason that the game knows to be false costs a little of the team's opinion. A fair reason, and one that the game cannot check, cost nothing. Nothing else that he finds changes the score or the opinion. He asks for no change shortly before 5 pm, and approves nothing after 5 pm. | Owner; what he looks for, the reasons, the price of a false one and the last moment for a request are Defaults |
| PPL-8 | A coworker who wants a review of a pull request (PC-14) asks for it in the chat, with a link. Nobody asks twice, and nobody mentions a review that never came. After the player's review, the author answers every remark, and then the player sees what Marcus noticed. If something was wrong, the author corrects it, and another developer approves the correction. Then the author merges. All of that takes a few story minutes, so the player can stay and watch. A player who has left the page gets one short message when it is done. Without the player, the others do the same a few hours later, and at 5 pm at the latest. A review that finds a real mistake raises the team's opinion a little. Nothing else about it changes the opinion or the score, also when the player approves a mistake. | Owner; the times, the message at the end and the size of the bonus are Defaults |

### Breaks

| ID | Requirement | From |
|---|---|---|
| BRK-1 | A break (coffee, the window loop, or the bathroom) can give the character an idea about the current ticket. | Owner |
| BRK-2 | A break gives at most one hint, in order from vague to specific. There are three per mission. | Default |
| BRK-3 | No hint appears until the player has seen the problem in the app or the code. | Default |
| BRK-4 | A coffee also gives a boost: the clock runs a quarter slower for 30 story minutes. The second cup of the day helps for 15, and later cups not at all. After those, the character needs the bathroom, and the next hint comes there. The cup steams for as long as the coffee helps, and no meter shows it. | Owner; the numbers are a Default |

### The team's opinion

The game keeps one hidden score, from 0 to 100, for the whole team's opinion of the player. It starts at 50. A low score means Diane checks in more often, and a high score means less often.

**The introduction at the first standup sets the starting tone:**

| Introduction | Upside | Downside |
|---|---|---|
| Confident ("Give me the hard ones") | Fewer check-ins | Unfinished tickets cost more at the end |
| Modest ("I'll probably have questions") | One free clue from Marcus | More check-ins |
| Joking ("I finally have access to break things") | Coworkers chat, sometimes usefully | More interruptions |

**The update at the final standup ends the game:**

| Update | Result |
|---|---|
| Straightforward | Full credit for finished work, and a small loss for unfinished work |
| Roundabout, with a high opinion score | The vagueness gets by |
| Roundabout, with a low opinion score | Diane asks one follow-up question and the story falls apart |
| Roundabout, with every ticket done | The player throws away credit they had earned |

| ID | Requirement | From |
|---|---|---|
| STU-1 | The game opens with a standup where the player chooses an introduction. The introduction affects what the team thinks of them. | Owner |
| STU-2 | The game ends at the next morning's standup, where the player gives a straightforward or a roundabout update. | Owner |
| STU-3 | The final standup produces the final score: closed tickets up to 60 points, team opinion up to 25, the update up to 15. | Owner; the points are Defaults |

---

## 9. How it is built

The game is a plain website: static files, no accounts, no server code. It needs a computer with a keyboard, not a phone.

```mermaid
flowchart LR
  Desktop["Computer screen"] --> Repo["Git repository in the browser<br/>branches and pull requests"]
  Repo --> CS["C#35; compiler and tests<br/>background worker"]
  Repo --> TS["TypeScript and React preview<br/>sandboxed frame"]
  DB[(SQLite)] --> CS
  CS --> Mule["Build Mule result"]
  TS --> Mule
  Mule --> Site["Bank's test site"]
  Office["3D office"] <--> Story["Clock, people, hints, opinion"]
  Story <--> Desktop
```

| Need | Use | License |
|---|---|---|
| App, 3D scene | React 19, Three.js, React Three Fiber, drei | MIT |
| Walking and walls | React Three Rapier | MIT |
| Furniture | Kenney Furniture Kit | CC0 (public domain) |
| People | Quaternius Ultimate Modular Men and Women. No sitting animation is reported, so seated people are posed by hand. | CC0 |
| Code editor | Monaco | MIT |
| C# compiler | Roslyn on the .NET browser runtime | MIT |
| TypeScript compiler | TypeScript 6.0. Version 7 ships as native programs instead of JavaScript, so it is not a drop-in choice for the browser. | Apache 2.0 |
| Database | SQLite's official browser build | Apache 2.0 |
| Git | isomorphic-git | MIT |

Cubicle walls, the water cooler and the coffee machine are built from simple shapes, because no free pack with all three was found.

### Proposed safeguards for player code

These come from a side chat about security. The owner has not confirmed them as firm rules.

- C# runs in a background worker that is stopped after a few seconds, so an infinite loop cannot freeze the game.
- React and TypeScript code runs in a sandboxed frame, so it cannot reach the game's own page.
- If sharing is ever added, one player's code never runs automatically in another player's browser.

### Known risks

| Risk | What is known | How it gets settled |
|---|---|---|
| Compiler download size | An existing package (WasmSharp) is about 8.7 MB compressed. The host's compression may make ours larger. | Measured in step 1 |
| Compiler startup time | Not measured | Measured in step 1 |
| Which compiler package to use | WasmSharp is ready-made but has a very small user base. The alternative is our own small wrapper around Roslyn, using .NET Lab (MIT) as a reference. | Decided in step 1 |
| How the player's C# reads SQLite | Not designed | Decided in step 1 |
| The 80-minute day | A guess | Playtested in step 6 |

---

## 10. How the work is split across sessions

Steps 1 to 3 run one after another, because every later step depends on them. Step 4 is where sessions run at the same time.

```
1 prototype → 2 foundation → 3 mission 1, start to finish → 4 parallel sessions
→ 5 missions 2 and 3, both standups → 6 playtest and tune
```

| Step | Work | Done when |
|---|---|---|
| **1. Prototype** | A bare page that compiles C#, runs a test, reads a SQLite table from C#, and stops an infinite loop. | Download size and startup time are written down. The C# package and the SQLite approach are chosen. Target: the compiler is ready before the first standup ends, and later builds take under 3 seconds. |
| **2. Foundation** | Repository, shared types, clock, events between parts, saving, file formats for missions and web pages, automated checks. | An empty game loads, saves and passes its checks. Every folder in step 4 has an owner and a written interface. |
| **3. Mission 1, start to finish** | Mission 1 with every tool in its simplest form, in an office made of plain boxes. | A person can take the ticket from open to closed. |
| **4. Parallel sessions** | See the next table. | Each session's own checks pass, and mission 1 still works. |
| **5. Complete the day** | Missions 2 and 3, both standups, 5 pm choice, final score. | The whole day is playable. |
| **6. Playtest and tune** | Pace, hint wording, check-in frequency, difficulty. | Section 11 is met. |

**Step 4 sessions.** Each session owns one folder and changes nothing outside it.

| Session | Owns |
|---|---|
| Developer tools | Lanternworks Studio, Rowkeeper, Git, pull requests, Build Mule |
| React preview | TypeScript compiling and the sandboxed frame that mission 3 needs |
| Office | 3D floor, walking, desk view, people, windows and time of day |
| People and time | Deskside chat, Diane's visits, hints, opinion score |
| Invented web | Lookabout, Heap Underflow, blogs, documentation, training notebook |
| Phone game | *Pigeon Commute* |

**Rules for every session:**

1. Read this document first. If a requirement cannot be met, stop and say so instead of working around it.
2. Each session ends in one pull request that lists the requirement IDs it covers.
3. Shared types change only in a separate pull request, never inside a feature.
4. Every mission has automated checks in both directions: each correct fix passes, and each wrong answer listed in section 6 fails.
5. Every outside asset is listed in `CREDITS.md` with its source and license.
6. All in-game writing follows the tone in section 1.

---

## 11. The first version is finished when

- A programmer who has never used C# finishes the three missions of a day using only the notebook, the invented web and the hints.
- A correct fix that this document did not predict is accepted.
- Every wrong answer in section 6, and in the files of missions 4 to 7, fails in the way described.
- An infinite loop in the player's code does not freeze the game.
- The browser sends no player code over the network.
- Ignoring Diane brings her to the desk, and leaving at 5 pm with open tickets reaches the final standup.
- Reloading the page returns the player to where they were.
- Any combination of an easy, a medium and a hard ticket can be played to the end.
- No real brand appears anywhere on screen.

---

## 12. Not in this version

Phones and tablets, accounts, sharing or multiplayer, more than one day, separate opinions for each coworker, desk decorations, promotions or money, and any server.

---

## 13. Still open

None of these block step 1.

1. **Safeguards:** should the three proposed safeguards in section 9 become firm rules?
2. **Code license:** a public repository without a license lets people read the code but not reuse it.
3. **Sound:** the music is decided (OFF-9). Everything else is not discussed yet. Suggested default: quiet office sounds and keyboard clicks, with a mute button.
4. **Accessibility:** not discussed yet. Suggested default: adjustable text size, reduced camera motion, and no information shown by color alone.
5. **Names:** a quick web search found no matching products for the invented names. That is not a trademark check.

## Follow-up scope for A desk of your own

The owner asked to try a more personal player and an interactive office while keeping the cartoon style. This branch uses the two reserved spots in OFF-3 for optional props. The earlier table records the scope of the first version. A new player can still just sign, go to standup, work and leave. Taking a portrait, changing decorations, printing a name, helping Gwen or testing Sam’s idea never enters the score. The [plan](docs/office-follow-up.md) records design choices for this experiment.
