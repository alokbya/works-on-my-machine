# Mission files

A mission is a folder of ordinary files, so its C# stays readable. The example in [content/missions/example](../content/missions/example) uses every field except `pageChecks`, which mission 3 uses. `npm run check -- content compiler` checks all of them.

```
content/
  codebases/<name>/
    seed.sql              creates the bank's database
    code/                 the bank's solution without any mistake
    code/tests/           the test projects that the player sees and may edit
  missions/<mission>/
    mission.json          ticket, difficulty, hints, messages
    problem/              the files that hold this mission's mistake at the start of the day
    hidden-tests/*.cs     tests that the player never sees
    commits/<name>/       files that a coworker changes during the mission
    answers.json          correct and wrong answers with their expected results
    answers/<id>/         only the files that this answer changes
```

The seven real missions are called `mission-1` to `mission-7`, and share one codebase. The website never contains the example or any answers.

## mission.json

| Field | Meaning |
|---|---|
| `format` | Always `1` |
| `title` | For people who work on the game. The player does not see it |
| `codebase` | A folder in `content/codebases` |
| `difficulty` | `1` (easy), `2` or `3` (hard). The player never sees it |
| `failingTest` | Only for easy missions: `author`, `message` and `file` of the last commit of the evening before. It adds the test that makes Build Mule red in the morning |
| `ticket` | `number`, `from` (a coworker), `subject`, `body` (Markdown) |
| `problemSeenWhen` | Opening one of these pages of the bank's app or files means that the player has seen the problem (BRK-3) |
| `hints` | Exactly three, from vague to specific (BRK-2) |
| `clues` | What Marcus says when the player is stuck, in order (PPL-5) |
| `commands` | Optional. What Marcus pastes from his own terminal, in order (PPL-6): `command` is one line that works in Rash as it is, `change` says what has to change without writing it, and `explained` says which part that is. It should help to look, never to fix, and never throw away work. `npm run check -- missions` runs all of them |
| `messages` | Chat messages. `when` is a number of story minutes after something happens. `clue: true` marks a useful one (PPL-4). `replies` holds three replies or none, each with its effect on the team's `opinion`. `stuck: true` asks Marcus for a clue |
| `coworkerCommits` | Changes that a coworker pushes. `folder` names the folder in `commits/` |
| `pageChecks` | Pages of the bank's app and the text they must show. For missions whose result is only visible on the page, such as mission 3 |
| `limitTest` | Optional. For a ticket that also asks for a test of a new limit. `limit` is the number, `step` is the smallest distance that must make a test fail, and `refused` is what the ticket says when everything is right except for that test |

Text can use the player's name and pronouns: `{name}` for what coworkers say, `{fullName}` for what a form or a machine writes, `{they}`, `{them}`, `{their}`, and `{is|are}` for a verb. A capital letter starts a sentence: `{They} {is|are} new.`

## Which missions a day has

A new day gets one mission of each difficulty, from easy to hard ([src/core/todays-missions.ts](../src/core/todays-missions.ts)). Its code is the healthy codebase with the `problem/` folders of these three missions on top. A mission that only adds something, such as mission 3, has no `problem/`.

**Two missions of different difficulty never change the same file**, in a problem, an answer or a coworker's commit. Otherwise one would undo the other. `npm run check -- content` compares all of them, and `npm run check -- compiler` compiles every possible day.

In the check build, `window.todaysMissions = ["mission-4", "mission-5", "mission-6"]` before the game loads decides which missions the day has, and `"by chance"` lets the game choose. Left out, it is the first three. In the same way, `window.todaysCrash = 600` lets the computer crash at 10:00 am (PC-6). Left out, it does not crash there.

## The bank's solution

[content/codebases/bank/code](../content/codebases/bank/code) looks like the repository of a small company in 2015, and its own [README.md](../content/codebases/bank/code/README.md) explains it to the player. The game reads it like this:

- **A folder with a `.csproj` file is a project.** All `.cs` files below it belong to it, so a new file needs no change in the `.csproj` file. The game reads the project's name, its references to other projects, and whether it is a program.
- **`Main` in the program starts the server.** There is no network in the browser, so the game runs `Main` once for each page and hands the request to the server that `Main` starts. [docs/compiler.md](compiler.md) says how.
- **`App.config`** is what `ConfigurationManager` reads. The game's database is always the same one, whatever the connection string says.
- **`.cs` files outside of every project** form a project of their own that knows all others. The hidden tests get there, and so does all code of a codebase without `.csproj` files, such as the example.
- **`packages.config`** names the packages of a project and their versions, and the `.csproj` file names the folder that each one comes from. The compiler takes that version, and says so if the two files disagree. Which packages exist is in [src/developer-tools/packages.ts](../src/developer-tools/packages.ts).
- `.sln`, `database/` and `README.md` are only there to be read.

The checks find the bank's files through `BANK` in [checks/bank-files.ts](../checks/bank-files.ts).

## The bank's React pages

A page of the bank's app is one TSX file. `View("CustomerList", model)` in a controller draws `CustomerList.tsx` in the folder that `UsePages` names in `Startup.cs`, with the model as its data.

- Its default export is the component. Each field of the data is one prop: `<CustomerList {...data} />`.
- It may import `react`, and other files of the bank with a relative path.
- It is checked as strict TypeScript.
- A link is an ordinary `<a href="/customers/2">`. The test site opens it.

These addresses are agreed:

| Address | Page |
|---|---|
| `/customers` | The list |
| `/customers/2` | One customer |
| `/customers/2/statements/2015-10` | A statement |
| `/branches` | All branches |
| `/months/2015-10` | All customers in one month |
| `/certificates` | All certificates |
| `/wires/1000` | The fee for a wire of that many dollars. Cents work too |

## Commits by coworkers

A coworker's commit replaces whole files. Two rules keep it from deleting the player's work, and the check enforces both:

- A commit that changes an existing file must have `"when": { "after": "mission/started", "minutes": 0 }`. The commit is then always older than the player's work on `master`. Since PC-11, a branch begins at the newest `master`, so such a commit waits until the player has committed something for that mission. The pull request then shows the conflict, and the player meets it while bringing the branch up to date. The mission may start while the pull request for the one before is still open. That is the conflict that mission 3 needs. On a day from before PC-11, it is due at once, and Git refuses the player's push until the player pulls. A commit with only new files may come later.
- It may not change a file that another mission of the same day changes, because that file may already hold the player's fix.

A coworker's commit gets onto `master` the same way as the player's: through a pull request of its own, which is already merged. Messages have to be true on both kinds of days. The same is true for closing: a ticket closes by itself after a pull request, or the player has closed it before the merge, and on an older day it closes only with a button. So no message should tell the player to close it. In mission 3, Sam can say that they work on the same page, but not that they have pushed something already.

## When is a mission solved?

**When the build, the hidden tests and the page checks pass.** The visible tests are not enough: in mission 2 the original mistake passes the old test.

For the hidden tests, the game takes the player's code, removes everything in `tests/`, and adds `hidden-tests/`. It uses a new database, so changing data in Rowkeeper cannot solve a ticket. A mission needs hidden tests, page checks, or both.

### When the ticket asks for a test

With `limitTest`, the player's own tests must also know the new limit. Nobody reads them for that, because a test can look like anything. Instead, the game moves the limit by one `step` and runs the player's tests, once up and once down:

```
the limit in the code moves ──► a test fails, both times ──► there is a test
        │ no
        ▼
the numbers in the tests move ► a test fails, both times ──► there is a test
        │ no
        ▼
the ticket stays open and shows `refused`
```

- The compiler finds the limit, so `65`, `60 + 5` and a constant with a name all count. So does the last number before it, and the same number in the smallest unit, such as cents.
- The second way is for code that writes its limit in another form, such as a text, and for tests that use the code's own constant.
- `site/deployed` lists such a ticket under `untested`, and not under `solved`.

The code is in `src/developer-tools/limit-test.ts` and `compiler/host/MovedLimit.cs`.

## answers.json

The check compiles every answer with the real C# compiler and compares the results. The bank's code for an answer is built up in this order:

```
healthy code → problem/ → coworkerCommits → files in answers/<id>
```

| Kind | Must |
|---|---|
| `start` | Be the code as the player finds it. Exactly one, without files |
| `step` | Be right so far but not finished, such as a correct fix with the old test |
| `correct` | Pass the build, the hidden tests and the page checks, and `limitTest` if there is one. At least one |
| `untested` | Be correct, without the test that `limitTest` wants. At least one if the mission has `limitTest`, otherwise none |
| `wrong` | Fail, and say in `shows` which text the player sees |

The pages of the invented web refer to these answers. So the real missions must use the ids in `ANSWER_IDS` in [src/shared/missions.ts](../src/shared/missions.ts), such as `pasted-na`. They may have more answers.

Each real mission also has the answer `solution`: what a senior engineer would push, with its tests. [solutions.md](solutions.md) explains all of them. `fix` is often shorter, because it is what the invented web's pages lead to. The check also runs the tests of `solution` against the start and every `wrong` answer, and they must not pass.

`build` is what the player sees after building. `hiddenTests` is what the hidden tests and the page checks say, and is left out when the code does not run. A failed page check reads like a failed test, for example `The page /customers does not show "Never"`. Both have an `outcome` (`passed`, `tests failed`, `did not compile` or `stopped`) and an optional list `shows`.

Page checks only compare text. They cannot see that a value stands under the wrong heading.

`npm run check -- missions` plays missions 2 to 7 in Chrome, from the open ticket to the closed one. `src/computer/browser-check.ts` plays mission 1.
