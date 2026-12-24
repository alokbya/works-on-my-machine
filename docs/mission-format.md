# Mission files

A mission is a folder of ordinary files, so its C# stays readable. The example in [content/missions/example](../content/missions/example) uses every field except `pageChecks`. `npm run check -- content compiler` checks all of them.

```
content/
  codebases/<name>/
    seed.sql              creates the bank's database
    code/                 the bank's code at the start of the day, with all its mistakes
    code/tests/           the tests that the player sees and may edit
  missions/<mission>/
    mission.json          ticket, hints, messages
    hidden-tests/*.cs     tests that the player never sees
    commits/<name>/       files that a coworker changes during the mission
    answers.json          correct and wrong answers with their expected results
    answers/<id>/         only the files that this answer changes
```

The three real missions are called `mission-1`, `mission-2` and `mission-3`, and share one codebase. The website never contains the example or any answers.

## mission.json

| Field | Meaning |
|---|---|
| `format` | Always `1` |
| `title` | For people who work on the game. The player does not see it |
| `codebase` | A folder in `content/codebases` |
| `ticket` | `number`, `from` (a coworker), `subject`, `body` (Markdown) |
| `problemSeenWhen` | Opening one of these pages of the bank's app or files means that the player has seen the problem (BRK-3) |
| `hints` | Exactly three, from vague to specific (BRK-2) |
| `clues` | What Marcus says when the player is stuck, in order (PPL-5) |
| `messages` | Chat messages. `when` is a number of story minutes after something happens. `clue: true` marks a useful one (PPL-4). `replies` holds three replies or none, each with its effect on the team's `opinion`. `stuck: true` asks Marcus for a clue |
| `coworkerCommits` | Changes that a coworker pushes. `folder` names the folder in `commits/` |
| `pageChecks` | Pages of the bank's app and the text they must show. For missions whose result is only visible on the page, such as mission 3 |

Text can use the player's name and pronouns: `{name}`, `{they}`, `{them}`, `{their}`, and `{is|are}` for a verb. A capital letter starts a sentence: `{They} {is|are} new.`

## When is a mission solved?

**When the build passes and the hidden tests pass.** The visible tests are not enough: in mission 2 the original mistake passes the old test.

For the hidden tests, the game takes the player's code, removes everything in `tests/`, and adds `hidden-tests/`. It uses a new database, so changing data in Rowkeeper cannot solve a ticket. A mission needs hidden tests, page checks, or both.

## answers.json

The check compiles every answer with the real C# compiler and compares the results. The bank's code for an answer is built up in this order:

```
code at the start → previous mission's answer (startsFrom) → coworkerCommits → files in answers/<id>
```

| Kind | Must |
|---|---|
| `start` | Be the code as the player finds it. Exactly one, without files |
| `step` | Be right so far but not finished, such as a correct fix with the old test |
| `correct` | Pass the build and the hidden tests. At least one |
| `wrong` | Fail, and say in `shows` which text the player sees |

`build` is what the player sees after building. `hiddenTests` is what the hidden tests say, and is left out when the code does not run. Both have an `outcome` (`passed`, `tests failed`, `did not compile` or `stopped`) and an optional list `shows`.

Missions 1 and 2 from the prototype, with every wrong answer in section 6 of INTENT.md, already pass in this format. [checks/prototype-missions.ts](../checks/prototype-missions.ts) converts them for that proof.
