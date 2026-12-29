# Files of coworkers' pull requests

The player can review pull requests of coworkers on Hitching Post (PC-14 and PPL-8 in [INTENT.md](../INTENT.md)). Each one is a folder of ordinary files, like a mission. **Opening these folders gives away which ones contain a mistake.**

```
content/coworker-requests/<program>-<number>/
  request.json       the title, the description, and everything that people say about it
  before/            the files as they were, only those that change
  change/            the same files, as the author changed them, and new ones
  correction/        only if something is wrong: the files that the author changes after the review
  answers/           the proof that all of this is true. The website never contains it
    program/         the rest of the program, so that the code compiles
    proof/*.cs       tests that fail for a mistake and pass without it
    proof.json       or pages, with texts that have to be on them in this order
    seed.sql         the database, if the code needs one
```

`npm run check -- content compiler` checks all of them. The compiler check runs the code of both versions, with the tests that the pull request brings and with the proof. So no text can claim something about the code that is not true.

## request.json

| Field | Meaning |
|---|---|
| `format` | Always `1` |
| `repository` | The program: `nightly-job` is Marcus's, `loan-application` is Sam's |
| `number` | From 50 to 999, and different from all others. The player's own pull requests start at 1, so Rash can tell them apart |
| `author` | A developer from `DEVELOPERS` in `src/shared/people.ts` |
| `branch`, `title`, `text` | What the page shows. `text` says why the change is there, as its author sees it |
| `answers` | What the author says to a remark that is not the mistake, one for each concern. It has to be true for every line, because the player can say it about any line |
| `mistake` | Only if something is wrong. See below |
| `fine` | Only if nothing is wrong: what Marcus says about it. A pull request has either `mistake` or `fine` |

The concerns are in `CONCERNS` in [src/shared/coworker-requests.ts](../src/shared/coworker-requests.ts): a wrong result, a crash, something that happens twice, an error that nobody hears about, slow code, and data that the wrong people can see.

### mistake

| Field | Meaning |
|---|---|
| `counts` | Everything that is right. Each entry has `concerns`, a `file`, and the lines `from` one piece of code `to` another. A remark counts when its line and its concern are both in the same entry |
| `place` | The line where Marcus writes about the mistake. It has to be a line that changes, and in the first entry of `counts` |
| `found` | What the author says when the player has found it |
| `noticed` | What Marcus says when the player has not |
| `agrees` | Only for authors other than Marcus: what he adds when the player has found it |
| `correction` | The message of the commit that corrects it |

A line is named by a piece of code that only this line contains, and not by its number. So it still fits after a change further up.

**Be generous with `counts`.** A person who sees the mistake can point at the line that causes it, at the place where its effect shows, or at the test that should have found it. All of that is right, and often under more than one concern. The check wants at least four places, and complains if a third of all possible remarks would be right.

## What makes a good one

- Small: one or two files, plus a test. The player reads it in two minutes, during the work on a ticket.
- The mistake is one that a careful person makes. The description is honest, and its author believes it.
- One without a mistake looks just as suspicious at first. Otherwise the player learns to see the difference from the outside.
- A comment has up to 420 characters. More than that, nobody reads.
- All have the same difficulty for now. A harder one needs no new field, only harder code.

## Which ones a day has

A new day gets one pull request for each program, the ones that the player has seen least often, in an order that chance decides ([src/core/todays-missions.ts](../src/core/todays-missions.ts)). A new folder joins in by itself. A third program would need a third time in `ASKS_FOR_REVIEW` in `src/people-and-time/timing.ts`, because only two authors ask per day.

In the check build, `window.todaysCoworkerRequests = ["nightly-job-118"]` before the game loads decides which ones the day has. Left out, there are none, so that they do not get in the way of the other checks.
